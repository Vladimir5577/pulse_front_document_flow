import { getFortificationSpec } from './fortifications';
import { DeterministicRandom } from './prng';
import type { DestructibleTerrain, TerrainIslandAnchor } from './terrain';
import {
  BASTION_CELL_SIZE,
  type BotDifficulty,
  type CastleBlock,
  type DamageElement,
  type FortificationId,
  type FortressState,
  type KingEntity,
  type MatchSetupConfig,
  type TeamSide,
  type TurretMount,
  type WorldRuleId,
} from './types';

export interface WorldPoint {
  x: number;
  y: number;
}

export interface WorldRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BlockGridCoords {
  gx: number;
  gy: number;
}

export interface KingPhysicsOutcome {
  fellInWater: boolean;
  impactDamage: number;
  evacuated: boolean;
}

interface HeraldryPalette {
  bannerColor: string;
  trimColor: string;
}

interface BlueprintMaterials {
  outerWall: FortificationId;
  innerWall: FortificationId;
  frontShield: FortificationId;
  roofCap: FortificationId;
  supportArch: FortificationId;
  throneVault: FortificationId;
  battlementWall: FortificationId;
}

const TWO_CITADELS_GRID_COLS = 13;
const TWO_CITADELS_GRID_ROWS = 10;
const FOUR_BASTIONS_GRID_COLS = 11;
const FOUR_BASTIONS_GRID_ROWS = 9;
const DEFAULT_TWO_CITADELS_KING_HP = 220;
const DEFAULT_FOUR_BASTIONS_KING_HP = 165;
const RUNE_SHIELD_RECHARGE_ROUNDS = 3;
const DEFAULT_REPAIR_RATIO = 0.5;
const MAX_CANTILEVER_COST = 1.05;
const LOAD_BEARING_HORIZONTAL_COST = 0.34;
const STANDARD_HORIZONTAL_COST = 1;
const CANTILEVER_CLIMB_PENALTY = 0.5;
const LINTEL_SUPPORT_COST = 0.25;
const KING_SUPPORT_OFFSET_Y = BASTION_CELL_SIZE;
const KING_HALF_WIDTH_PX = 6;
const KING_GRAVITY_PX_S2 = 640;
const KING_MAX_FALL_SPEED_PX_S = 780;
const KING_SAFE_LANDING_SPEED_PX_S = 240;
const KING_EVACUATION_HP_RATIO = 0.4;
const TURRET_MOUNT_HEIGHT_OFFSET_PX = 6;

const TEAM_HERALDRY: Record<TeamSide, readonly HeraldryPalette[]> = {
  0: [
    { bannerColor: '#2563eb', trimColor: '#facc15' },
    { bannerColor: '#0284c7', trimColor: '#7dd3fc' },
  ],
  1: [
    { bannerColor: '#dc2626', trimColor: '#fbbf24' },
    { bannerColor: '#9333ea', trimColor: '#e879f9' },
  ],
};

function clampInteger(value: number, minValue: number, maxValue: number): number {
  return Math.max(minValue, Math.min(maxValue, Math.round(value)));
}

function getThroneColumn(gridCols: number): number {
  return Math.floor(gridCols / 2);
}

function getEvacuationColumn(gridCols: number, facingDir: 1 | -1): number {
  const throneCol = getThroneColumn(gridCols);
  return facingDir === 1
    ? Math.max(2, throneCol - 2)
    : Math.min(gridCols - 3, throneCol + 2);
}

function isReservedThroneAlcove(gridCols: number, gridRows: number, gx: number, gy: number): boolean {
  const throneCol = getThroneColumn(gridCols);
  return gx === throneCol && (gy === gridRows - 1 || gy === gridRows - 2);
}

function cellKey(gridCols: number, gx: number, gy: number): number {
  return gy * gridCols + gx;
}

function createCastleBlock(
  id: number,
  fortressId: number,
  gx: number,
  gy: number,
  fortificationId: FortificationId,
): CastleBlock {
  const spec = getFortificationSpec(fortificationId);
  return {
    id,
    fortressId,
    gx,
    gy,
    fortificationId,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    burnRounds: 0,
    freezeRounds: 0,
    acidRounds: 0,
    empRounds: 0,
    runeShieldReady: spec.shieldChargesPerCycle > 0,
    runeRechargeLeft: 0,
    interceptsLeft: spec.interceptChargesPerRound,
    isCollapsedFalling: false,
    fallOffsetY: 0,
    fallVelocityY: 0,
  };
}

function resolveFacingDirection(
  anchor: TerrainIslandAnchor,
  allAnchors: readonly TerrainIslandAnchor[],
): 1 | -1 {
  let nearestEnemyAnchor: TerrainIslandAnchor | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (const candidate of allAnchors) {
    if (candidate.team === anchor.team) {
      continue;
    }
    const distance = Math.abs(candidate.centerX - anchor.centerX);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestEnemyAnchor = candidate;
    }
  }

  if (nearestEnemyAnchor === null) {
    return anchor.team === 0 ? 1 : -1;
  }

  return nearestEnemyAnchor.centerX >= anchor.centerX ? 1 : -1;
}

function resolveBlueprintTierForTeam(config: MatchSetupConfig, team: TeamSide): number {
  if (config.campaignSpec) {
    if (team === 1) {
      return clampInteger(config.campaignSpec.enemyBlueprintTier, 1, 10);
    }
    const playerTier = Math.ceil(config.campaignSpec.level / 10);
    return clampInteger(Math.min(playerTier, config.campaignSpec.enemyBlueprintTier), 1, 10);
  }

  if (config.mode === 'pvp_1v1' || config.mode === 'pvp_2v2' || config.mode === 'hotseat_1v1') {
    return 4;
  }

  const tierByDifficulty: Record<BotDifficulty, number> = {
    squire: 2,
    cannoneer: 4,
    engineer: 6,
    king: 8,
  };
  return tierByDifficulty[config.botDifficulty];
}

function resolveEffectiveUnlockLevel(config: MatchSetupConfig, blueprintTier: number): number {
  if (config.campaignSpec) {
    return Math.max(config.campaignSpec.level, blueprintTier * 10);
  }
  return blueprintTier * 10;
}

function pickAvailableFortification(
  preferredOrder: readonly FortificationId[],
  effectiveUnlockLevel: number,
  allowedSet: ReadonlySet<FortificationId> | null,
): FortificationId {
  for (const fortificationId of preferredOrder) {
    const spec = getFortificationSpec(fortificationId);
    const meetsLevel = spec.unlockLevel <= effectiveUnlockLevel;
    const isAllowed = allowedSet === null || allowedSet.has(fortificationId);
    if (meetsLevel && isAllowed) {
      return fortificationId;
    }
  }
  return 'wood_wall';
}

function resolveBlueprintMaterials(
  blueprintTier: number,
  effectiveUnlockLevel: number,
  allowedSet: ReadonlySet<FortificationId> | null,
): BlueprintMaterials {
  const outerWall = pickAvailableFortification(
    blueprintTier >= 7
      ? ['granite_monolith', 'iron_plate', 'stone_wall', 'wood_wall']
      : blueprintTier >= 4
        ? ['iron_plate', 'stone_wall', 'wood_wall']
        : blueprintTier >= 2
          ? ['stone_wall', 'wood_wall']
          : ['wood_wall'],
    effectiveUnlockLevel,
    allowedSet,
  );

  const innerWall = pickAvailableFortification(
    blueprintTier >= 8
      ? ['granite_monolith', 'stone_wall', 'wood_wall']
      : blueprintTier >= 2
        ? ['stone_wall', 'wood_wall']
        : ['wood_wall'],
    effectiveUnlockLevel,
    allowedSet,
  );

  const frontShield = pickAvailableFortification(
    blueprintTier >= 8
      ? ['granite_monolith', 'iron_plate', 'stone_wall', 'wood_wall']
      : blueprintTier >= 3
        ? ['iron_plate', 'stone_wall', 'wood_wall']
        : blueprintTier >= 2
          ? ['stone_wall', 'wood_wall']
          : ['wood_wall'],
    effectiveUnlockLevel,
    allowedSet,
  );

  const roofCap = pickAvailableFortification(
    blueprintTier >= 7
      ? ['rune_barrier', 'ricochet_roof', 'iron_plate', 'stone_wall', 'wood_wall']
      : blueprintTier >= 3
        ? ['ricochet_roof', 'iron_plate', 'stone_wall', 'wood_wall']
        : ['stone_wall', 'wood_wall'],
    effectiveUnlockLevel,
    allowedSet,
  );

  const supportArch = pickAvailableFortification(
    blueprintTier >= 6
      ? ['granite_monolith', 'buttress_arch', 'stone_wall', 'wood_wall']
      : blueprintTier >= 3
        ? ['buttress_arch', 'stone_wall', 'wood_wall']
        : ['stone_wall', 'wood_wall'],
    effectiveUnlockLevel,
    allowedSet,
  );

  const throneVault = pickAvailableFortification(
    blueprintTier >= 10
      ? ['royal_bunker_core', 'granite_monolith', 'iron_plate', 'stone_wall', 'wood_wall']
      : blueprintTier >= 6
        ? ['granite_monolith', 'iron_plate', 'stone_wall', 'wood_wall']
        : blueprintTier >= 4
          ? ['iron_plate', 'stone_wall', 'wood_wall']
          : ['stone_wall', 'wood_wall'],
    effectiveUnlockLevel,
    allowedSet,
  );

  const battlementWall = pickAvailableFortification(
    blueprintTier >= 5
      ? ['iron_plate', 'stone_wall', 'wood_wall']
      : blueprintTier >= 2
        ? ['stone_wall', 'wood_wall']
        : ['wood_wall'],
    effectiveUnlockLevel,
    allowedSet,
  );

  return {
    outerWall,
    innerWall,
    frontShield,
    roofCap,
    supportArch,
    throneVault,
    battlementWall,
  };
}

function canUseSpecialtyFortification(
  fortificationId: FortificationId,
  effectiveUnlockLevel: number,
  allowedSet: ReadonlySet<FortificationId> | null,
): boolean {
  const spec = getFortificationSpec(fortificationId);
  if (spec.unlockLevel > effectiveUnlockLevel) {
    return false;
  }
  return allowedSet === null || allowedSet.has(fortificationId);
}

function buildFortressBlueprintGrid(
  gridCols: number,
  gridRows: number,
  facingDir: 1 | -1,
  blueprintTier: number,
  effectiveUnlockLevel: number,
  worldRules: readonly WorldRuleId[],
  hasDualTurrets: boolean,
  allowedSet: ReadonlySet<FortificationId> | null,
  rng: DeterministicRandom,
): Map<number, FortificationId> {
  const layout = new Map<number, FortificationId>();
  const throneCol = getThroneColumn(gridCols);
  const materials = resolveBlueprintMaterials(blueprintTier, effectiveUnlockLevel, allowedSet);
  const hasTwinTowers = worldRules.includes('twin_tower_citadel');
  const hasRoyalEvacuation = worldRules.includes('royal_evacuation');
  const evacCol = getEvacuationColumn(gridCols, facingDir);

  const setCell = (gx: number, gy: number, fortificationId: FortificationId): void => {
    if (gx < 0 || gx >= gridCols || gy < 0 || gy >= gridRows) {
      return;
    }
    if (isReservedThroneAlcove(gridCols, gridRows, gx, gy)) {
      return;
    }
    if (hasRoyalEvacuation && gx === evacCol && (gy === gridRows - 1 || gy === gridRows - 2)) {
      return;
    }
    layout.set(cellKey(gridCols, gx, gy), fortificationId);
  };

  const keepHalfWidth = blueprintTier === 1
    ? 3
    : blueprintTier === 2
      ? 4
      : Math.floor(gridCols / 2) - 1;
  const leftWallCol = Math.max(1, throneCol - keepHalfWidth);
  const rightWallCol = Math.min(gridCols - 2, throneCol + keepHalfWidth);
  const frontWallCol = facingDir === 1 ? rightWallCol : leftWallCol;
  const rearWallCol = facingDir === 1 ? leftWallCol : rightWallCol;
  const coreHeightRows = clampInteger(4 + Math.floor(blueprintTier / 2), 4, gridRows - 3);
  const roofRow = Math.max(2, gridRows - coreHeightRows);

  for (let gx = leftWallCol; gx <= rightWallCol; gx += 1) {
    const isEdgeWall = gx === leftWallCol || gx === rightWallCol;
    const isThroneSide = Math.abs(gx - throneCol) === 1;
    const isArchColumn = Math.abs(gx - throneCol) === 2;
    const baseMaterial = isThroneSide
      ? materials.throneVault
      : isArchColumn
        ? materials.supportArch
        : isEdgeWall
          ? gx === frontWallCol
            ? materials.frontShield
            : materials.outerWall
          : materials.innerWall;

    setCell(gx, gridRows - 1, baseMaterial);
    setCell(gx, gridRows - 2, isThroneSide ? materials.throneVault : isEdgeWall ? baseMaterial : materials.innerWall);
  }

  for (let gx = leftWallCol; gx <= rightWallCol; gx += 1) {
    const isThroneRoof = Math.abs(gx - throneCol) <= 1;
    const isFrontEdge = gx === frontWallCol;
    setCell(
      gx,
      gridRows - 3,
      isThroneRoof ? materials.throneVault : isFrontEdge ? materials.frontShield : materials.innerWall,
    );
  }

  const hasLoadBearingArch = getFortificationSpec(materials.supportArch).isLoadBearing;

  for (let gy = roofRow + 1; gy <= gridRows - 4; gy += 1) {
    for (let gx = leftWallCol; gx <= rightWallCol; gx += 1) {
      const isOuterColumn = gx === leftWallCol || gx === rightWallCol;
      const isInnerPillar = Math.abs(gx - throneCol) === 1 || Math.abs(gx - throneCol) === 2;
      if (isOuterColumn) {
        setCell(gx, gy, gx === frontWallCol ? materials.frontShield : materials.outerWall);
      } else if (isInnerPillar || blueprintTier >= 5 || gy === gridRows - 4 || !hasLoadBearingArch) {
        setCell(gx, gy, Math.abs(gx - throneCol) <= 1 ? materials.throneVault : materials.innerWall);
      }
    }
  }

  for (let gx = leftWallCol; gx <= rightWallCol; gx += 1) {
    const isInnerRoof = Math.abs(gx - throneCol) <= 2;
    const isOpenSpanAboveGallery = !layout.has(cellKey(gridCols, gx, roofRow + 1));
    const roofBlock = isOpenSpanAboveGallery
      ? materials.supportArch
      : isInnerRoof
        ? materials.roofCap
        : materials.battlementWall;
    setCell(gx, roofRow, roofBlock);
  }

  const spireRow = Math.max(1, roofRow - 1);
  for (let gx = leftWallCol; gx <= rightWallCol; gx += 2) {
    setCell(gx, spireRow, gx === throneCol ? materials.roofCap : materials.battlementWall);
  }

  if (blueprintTier >= 3 || hasDualTurrets) {
    const outerBastionCol = facingDir === 1 ? gridCols - 1 : 0;
    const bastionTopRow = gridRows - 3;
    for (let gy = bastionTopRow; gy <= gridRows - 1; gy += 1) {
      setCell(outerBastionCol, gy, gy === bastionTopRow ? materials.battlementWall : materials.frontShield);
    }
  }

  if (hasDualTurrets) {
    const towerCol = facingDir === 1 ? Math.max(1, throneCol - 2) : Math.min(gridCols - 2, throneCol + 2);
    const towerTopRow = Math.max(1, roofRow - 2);
    for (let gy = towerTopRow; gy <= roofRow; gy += 1) {
      setCell(towerCol, gy, gy === towerTopRow ? materials.battlementWall : materials.outerWall);
    }
  }

  if (hasTwinTowers) {
    const leftTowerCols = [1, 2];
    const rightTowerCols = [gridCols - 3, gridCols - 2];
    const towerTopRow = Math.max(1, roofRow - 2);

    for (const gx of [...leftTowerCols, ...rightTowerCols]) {
      for (let gy = towerTopRow; gy <= gridRows - 1; gy += 1) {
        const isTowerCap = gy === towerTopRow;
        const isFrontTower = facingDir === 1 ? gx >= gridCols - 3 : gx <= 2;
        setCell(
          gx,
          gy,
          isTowerCap
            ? materials.roofCap
            : isFrontTower
              ? materials.frontShield
              : materials.outerWall,
        );
      }
    }

    const bridgeRow = Math.min(gridRows - 3, towerTopRow + 2);
    for (let gx = 3; gx <= gridCols - 4; gx += 1) {
      setCell(gx, bridgeRow, Math.abs(gx - throneCol) <= 1 ? materials.supportArch : materials.battlementWall);
    }
  }

  if (blueprintTier >= 4 && canUseSpecialtyFortification('treasury_vault', effectiveUnlockLevel, allowedSet)) {
    const vaultCol = facingDir === 1 ? Math.max(leftWallCol + 1, throneCol - 2) : Math.min(rightWallCol - 1, throneCol + 2);
    if (vaultCol !== evacCol || !hasRoyalEvacuation) {
      setCell(vaultCol, gridRows - 1, 'treasury_vault');
    }
  }

  if (
    (blueprintTier >= 5 || worldRules.includes('acid_rain'))
    && canUseSpecialtyFortification('alchemy_cauldron', effectiveUnlockLevel, allowedSet)
  ) {
    setCell(rearWallCol + facingDir, roofRow, 'alchemy_cauldron');
  }

  if (blueprintTier >= 5 && canUseSpecialtyFortification('interceptor_ballista', effectiveUnlockLevel, allowedSet)) {
    setCell(frontWallCol - facingDir, spireRow, 'interceptor_ballista');
  }

  if (
    (blueprintTier >= 6 || worldRules.includes('fog_of_war') || worldRules.includes('night_siege'))
    && canUseSpecialtyFortification('watchtower_spire', effectiveUnlockLevel, allowedSet)
  ) {
    setCell(rearWallCol, Math.max(0, spireRow), 'watchtower_spire');
  }

  if (blueprintTier >= 6 && canUseSpecialtyFortification('windmill_deflector', effectiveUnlockLevel, allowedSet)) {
    const windmillCol = facingDir === 1 ? Math.min(rightWallCol, throneCol + 2) : Math.max(leftWallCol, throneCol - 2);
    setCell(windmillCol, spireRow, 'windmill_deflector');
  }

  if (blueprintTier >= 7 && canUseSpecialtyFortification('lightning_rod', effectiveUnlockLevel, allowedSet)) {
    setCell(throneCol, spireRow, 'lightning_rod');
  }

  if (blueprintTier >= 7 && canUseSpecialtyFortification('ammo_forge', effectiveUnlockLevel, allowedSet)) {
    const forgeCol = facingDir === 1 ? Math.max(leftWallCol + 1, throneCol - 2) : Math.min(rightWallCol - 1, throneCol + 2);
    setCell(forgeCol, gridRows - 2, 'ammo_forge');
  }

  if (blueprintTier >= 8 && canUseSpecialtyFortification('rune_barrier', effectiveUnlockLevel, allowedSet)) {
    setCell(throneCol, roofRow, 'rune_barrier');
  }

  if (blueprintTier >= 8 && canUseSpecialtyFortification('decoy_throne', effectiveUnlockLevel, allowedSet)) {
    const decoyCol = facingDir === 1 ? Math.min(rightWallCol - 1, throneCol + 2) : Math.max(leftWallCol + 1, throneCol - 2);
    setCell(decoyCol, gridRows - 2, 'decoy_throne');
  }

  if (blueprintTier >= 8 && canUseSpecialtyFortification('trapdoor_hatch', effectiveUnlockLevel, allowedSet)) {
    setCell(frontWallCol, roofRow, 'trapdoor_hatch');
  }

  if (blueprintTier >= 9 && canUseSpecialtyFortification('artillery_bastion', effectiveUnlockLevel, allowedSet)) {
    const bastionCol = facingDir === 1 ? Math.max(leftWallCol, throneCol - 3) : Math.min(rightWallCol, throneCol + 3);
    setCell(bastionCol, roofRow, 'artillery_bastion');
  }

  if (blueprintTier >= 9 && canUseSpecialtyFortification('repair_scaffold', effectiveUnlockLevel, allowedSet)) {
    const scaffoldCol = facingDir === 1 ? Math.max(leftWallCol + 1, throneCol - 1) : Math.min(rightWallCol - 1, throneCol + 1);
    setCell(scaffoldCol, gridRows - 4, 'repair_scaffold');
  }

  if (blueprintTier >= 9 && canUseSpecialtyFortification('fire_brazier', effectiveUnlockLevel, allowedSet)) {
    setCell(frontWallCol, spireRow, 'fire_brazier');
  }

  if (blueprintTier >= 10 && canUseSpecialtyFortification('royal_bunker_core', effectiveUnlockLevel, allowedSet)) {
    setCell(throneCol - 1, gridRows - 1, 'royal_bunker_core');
    setCell(throneCol + 1, gridRows - 1, 'royal_bunker_core');
    setCell(throneCol, gridRows - 3, 'royal_bunker_core');
  }

  if (blueprintTier >= 2 && rng.nextFloat() < 0.5 && spireRow > 0) {
    const ornamentCol = facingDir === 1 ? rearWallCol + 1 : rearWallCol - 1;
    if (layout.has(cellKey(gridCols, ornamentCol, roofRow)) && !layout.has(cellKey(gridCols, ornamentCol, spireRow))) {
      setCell(ornamentCol, spireRow, materials.battlementWall);
    }
  }

  pruneDisconnectedBlueprintCells(layout, gridCols, gridRows);
  return layout;
}

function pruneDisconnectedBlueprintCells(
  layout: Map<number, FortificationId>,
  gridCols: number,
  gridRows: number,
): void {
  const visited = new Set<number>();
  const queue: Array<BlockGridCoords> = [];

  for (let gx = 0; gx < gridCols; gx += 1) {
    const bottomKey = cellKey(gridCols, gx, gridRows - 1);
    if (layout.has(bottomKey)) {
      visited.add(bottomKey);
      queue.push({ gx, gy: gridRows - 1 });
    }
  }

  let headIndex = 0;
  while (headIndex < queue.length) {
    const current = queue[headIndex];
    headIndex += 1;

    const neighbors: readonly BlockGridCoords[] = [
      { gx: current.gx, gy: current.gy - 1 },
      { gx: current.gx - 1, gy: current.gy },
      { gx: current.gx + 1, gy: current.gy },
      { gx: current.gx, gy: current.gy + 1 },
    ];

    for (const neighbor of neighbors) {
      if (neighbor.gx < 0 || neighbor.gx >= gridCols || neighbor.gy < 0 || neighbor.gy >= gridRows) {
        continue;
      }
      const neighborKey = cellKey(gridCols, neighbor.gx, neighbor.gy);
      if (!layout.has(neighborKey) || visited.has(neighborKey)) {
        continue;
      }
      visited.add(neighborKey);
      queue.push(neighbor);
    }
  }

  for (const key of Array.from(layout.keys())) {
    if (!visited.has(key)) {
      layout.delete(key);
    }
  }
}

function findHighestBlockRowInColumn(fortress: FortressState, gx: number): number | null {
  let highestRow: number | null = null;
  for (const block of fortress.blocks) {
    if (block.hp <= 0 || block.gx !== gx) {
      continue;
    }
    if (highestRow === null || block.gy < highestRow) {
      highestRow = block.gy;
    }
  }
  return highestRow;
}

function findBestMountPosition(
  fortress: FortressState,
  candidateCols: readonly number[],
  fallbackRow: number,
): WorldPoint {
  for (const gx of candidateCols) {
    if (gx < 0 || gx >= fortress.gridCols) {
      continue;
    }
    const topRow = findHighestBlockRowInColumn(fortress, gx);
    if (topRow !== null) {
      const rect = blockWorldRect(fortress, gx, topRow);
      return {
        x: rect.x + rect.width * 0.5,
        y: rect.y - TURRET_MOUNT_HEIGHT_OFFSET_PX,
      };
    }
  }

  const fallbackCol = clampInteger(candidateCols[0] ?? 0, 0, fortress.gridCols - 1);
  const rect = blockWorldRect(fortress, fallbackCol, fallbackRow);
  return {
    x: rect.x + rect.width * 0.5,
    y: rect.y - TURRET_MOUNT_HEIGHT_OFFSET_PX,
  };
}

function buildPrimaryTurrets(
  fortress: FortressState,
  topology: MatchSetupConfig['topology'],
  facingDir: 1 | -1,
): TurretMount[] {
  const throneCol = getThroneColumn(fortress.gridCols);

  if (topology === 'two_citadels' && fortress.ownerSlots.length >= 2) {
    const upperCandidates = facingDir === 1
      ? [throneCol - 2, throneCol - 1, throneCol + 1, 2]
      : [throneCol + 2, throneCol + 1, throneCol - 1, fortress.gridCols - 3];
    const lowerCandidates = facingDir === 1
      ? [fortress.gridCols - 1, fortress.gridCols - 2, fortress.gridCols - 3]
      : [0, 1, 2];

    const upperPos = findBestMountPosition(fortress, upperCandidates, 3);
    const lowerPos = findBestMountPosition(fortress, lowerCandidates, fortress.gridRows - 3);

    return [
      {
        id: `turret-${fortress.id}-upper`,
        fortressId: fortress.id,
        ownerSlot: fortress.ownerSlots[0],
        x: upperPos.x,
        y: upperPos.y,
        facingDir,
        isAuxiliary: false,
      },
      {
        id: `turret-${fortress.id}-lower`,
        fortressId: fortress.id,
        ownerSlot: fortress.ownerSlots[1],
        x: lowerPos.x,
        y: lowerPos.y,
        facingDir,
        isAuxiliary: false,
      },
    ];
  }

  const outerCandidates = facingDir === 1
    ? [fortress.gridCols - 2, fortress.gridCols - 1, fortress.gridCols - 3, throneCol + 2]
    : [1, 0, 2, throneCol - 2];
  const mainPos = findBestMountPosition(fortress, outerCandidates, fortress.gridRows - 4);

  return [
    {
      id: `turret-${fortress.id}-main`,
      fortressId: fortress.id,
      ownerSlot: fortress.ownerSlots[0] ?? 0,
      x: mainPos.x,
      y: mainPos.y,
      facingDir,
      isAuxiliary: false,
    },
  ];
}

function assignOwnerSlotsByAnchor(
  anchors: readonly TerrainIslandAnchor[],
  config: MatchSetupConfig,
): Map<number, number[]> {
  const assignments = new Map<number, number[]>();
  const playersByTeam: Record<TeamSide, number[]> = { 0: [], 1: [] };

  const sortedPlayers = [...config.players].sort((a, b) => a.slotIndex - b.slotIndex);
  for (const player of sortedPlayers) {
    playersByTeam[player.team].push(player.slotIndex);
  }

  for (const team of [0, 1] as const) {
    const teamAnchors = anchors.filter((anchor) => anchor.team === team);
    const teamSlots = playersByTeam[team];

    if (teamAnchors.length === 1) {
      assignments.set(teamAnchors[0].id, teamSlots.length > 0 ? [...teamSlots] : [teamAnchors[0].id]);
      continue;
    }

    for (let index = 0; index < teamAnchors.length; index += 1) {
      const anchor = teamAnchors[index];
      if (teamSlots.length >= teamAnchors.length) {
        assignments.set(anchor.id, [teamSlots[index]]);
      } else if (teamSlots.length > 0) {
        assignments.set(anchor.id, [teamSlots[index % teamSlots.length]]);
      } else {
        assignments.set(anchor.id, [anchor.id]);
      }
    }
  }

  return assignments;
}

function resolveFortressName(
  anchor: TerrainIslandAnchor,
  teamAnchorIndex: number,
  ownerSlots: readonly number[],
  config: MatchSetupConfig,
): string {
  if (ownerSlots.length === 1) {
    const owner = config.players.find((player) => player.slotIndex === ownerSlots[0]);
    if (owner && owner.label.trim().length > 0) {
      return owner.label;
    }
  }

  if (config.topology === 'two_citadels') {
    return anchor.team === 0 ? 'Цитадель Союзников' : 'Цитадель Противника';
  }

  if (anchor.team === 0) {
    return teamAnchorIndex === 0 ? 'Северный Бастион' : 'Передовой Форт';
  }
  return teamAnchorIndex === 0 ? 'Авангард Врага' : 'Тыловая Цитадель';
}

export function createFortressesForMatch(
  anchors: TerrainIslandAnchor[],
  config: MatchSetupConfig,
  rng: DeterministicRandom,
): FortressState[] {
  const isFourBastions = config.topology === 'four_bastions';
  const gridCols = isFourBastions ? FOUR_BASTIONS_GRID_COLS : TWO_CITADELS_GRID_COLS;
  const gridRows = isFourBastions ? FOUR_BASTIONS_GRID_ROWS : TWO_CITADELS_GRID_ROWS;
  const cellSize = BASTION_CELL_SIZE;
  const ownerSlotMap = assignOwnerSlotsByAnchor(anchors, config);
  const teamCounter: Record<TeamSide, number> = { 0: 0, 1: 0 };
  const allowedPlayerSet = config.unlockedFortifications && config.unlockedFortifications.length > 0
    ? new Set<FortificationId>(config.unlockedFortifications)
    : null;

  let nextBlockId = 1;
  const fortresses: FortressState[] = [];

  for (const anchor of anchors) {
    const teamAnchorIndex = teamCounter[anchor.team];
    teamCounter[anchor.team] += 1;

    const ownerSlots = ownerSlotMap.get(anchor.id) ?? [anchor.id];
    const facingDir = resolveFacingDirection(anchor, anchors);
    const originX = Math.round(anchor.centerX - (gridCols * cellSize) / 2);
    const originY = Math.round(anchor.plateauY - gridRows * cellSize);
    const paletteList = TEAM_HERALDRY[anchor.team];
    const palette = paletteList[teamAnchorIndex % paletteList.length];

    const kingMaxHp = config.campaignSpec
      ? anchor.team === 0
        ? config.campaignSpec.playerKingHp
        : config.campaignSpec.enemyKingHp
      : isFourBastions
        ? DEFAULT_FOUR_BASTIONS_KING_HP
        : DEFAULT_TWO_CITADELS_KING_HP;

    const throneCol = getThroneColumn(gridCols);
    const throneRoomTopY = originY + (gridRows - 2) * cellSize;
    const kingX = originX + (throneCol + 0.5) * cellSize;
    const kingY = throneRoomTopY + cellSize;

    const evacCol = getEvacuationColumn(gridCols, facingDir);
    const evacuationSpotX = originX + (evacCol + 0.5) * cellSize;
    const evacuationSpotY = throneRoomTopY + cellSize;

    const king: KingEntity = {
      fortressId: anchor.id,
      team: anchor.team,
      x: kingX,
      y: kingY,
      vx: 0,
      vy: 0,
      hp: kingMaxHp,
      maxHp: kingMaxHp,
      aegisShield: 0,
      aegisRoundsLeft: 0,
      hasEvacuated: false,
      mood: 'calm',
      moodTimerSec: 0,
      isAlive: true,
    };

    const blueprintTier = resolveBlueprintTierForTeam(config, anchor.team);
    const effectiveUnlockLevel = resolveEffectiveUnlockLevel(config, blueprintTier);
    const allowedSet = anchor.team === 0 ? allowedPlayerSet : null;
    const hasDualTurrets = config.topology === 'two_citadels' && ownerSlots.length >= 2;

    const blueprintGrid = buildFortressBlueprintGrid(
      gridCols,
      gridRows,
      facingDir,
      blueprintTier,
      effectiveUnlockLevel,
      config.worldRules,
      hasDualTurrets,
      allowedSet,
      rng,
    );

    const blocks: CastleBlock[] = [];
    for (let gy = 0; gy < gridRows; gy += 1) {
      for (let gx = 0; gx < gridCols; gx += 1) {
        const fortificationId = blueprintGrid.get(cellKey(gridCols, gx, gy));
        if (!fortificationId) {
          continue;
        }
        blocks.push(createCastleBlock(nextBlockId, anchor.id, gx, gy, fortificationId));
        nextBlockId += 1;
      }
    }

    const fortress: FortressState = {
      id: anchor.id,
      team: anchor.team,
      ownerSlots,
      name: resolveFortressName(anchor, teamAnchorIndex, ownerSlots, config),
      originX,
      originY,
      gridCols,
      gridRows,
      cellSize,
      bannerColor: palette.bannerColor,
      trimColor: palette.trimColor,
      king,
      turrets: [],
      blocks,
      smokeRounds: 0,
      fogRevealedCells: [],
      evacuationSpotX,
      evacuationSpotY,
    };

    fortress.turrets = buildPrimaryTurrets(fortress, config.topology, facingDir);
    syncAuxiliaryTurrets(fortress);
    fortresses.push(fortress);
  }

  return fortresses;
}

export function syncAuxiliaryTurrets(fortress: FortressState): void {
  const baseTurrets = fortress.turrets.filter((turret) => !turret.isAuxiliary);
  const defaultFacingDir: 1 | -1 = baseTurrets[0]?.facingDir ?? (fortress.team === 0 ? 1 : -1);
  const defaultOwnerSlot = fortress.ownerSlots[0] ?? 0;

  const auxiliaryTurrets: TurretMount[] = [];
  for (const block of fortress.blocks) {
    if (block.hp <= 0) {
      continue;
    }
    const spec = getFortificationSpec(block.fortificationId);
    if (!spec.addsTurretSlot) {
      continue;
    }
    const center = blockWorldCenter(fortress, block.gx, block.gy);
    auxiliaryTurrets.push({
      id: `turret-${fortress.id}-aux-${block.id}`,
      fortressId: fortress.id,
      ownerSlot: defaultOwnerSlot,
      x: center.x,
      y: center.y - fortress.cellSize * 0.5 - TURRET_MOUNT_HEIGHT_OFFSET_PX,
      facingDir: defaultFacingDir,
      isAuxiliary: true,
    });
  }

  fortress.turrets = [...baseTurrets, ...auxiliaryTurrets];
}

export function blockWorldCenter(fortress: FortressState, gx: number, gy: number): WorldPoint {
  return {
    x: fortress.originX + (gx + 0.5) * fortress.cellSize,
    y: fortress.originY + (gy + 0.5) * fortress.cellSize,
  };
}

export function blockWorldRect(fortress: FortressState, gx: number, gy: number): WorldRect {
  return {
    x: fortress.originX + gx * fortress.cellSize,
    y: fortress.originY + gy * fortress.cellSize,
    width: fortress.cellSize,
    height: fortress.cellSize,
  };
}

export function worldToBlockGrid(
  fortress: FortressState,
  x: number,
  y: number,
): BlockGridCoords | null {
  const gx = Math.floor((x - fortress.originX) / fortress.cellSize);
  const gy = Math.floor((y - fortress.originY) / fortress.cellSize);
  if (gx < 0 || gx >= fortress.gridCols || gy < 0 || gy >= fortress.gridRows) {
    return null;
  }
  return { gx, gy };
}

function overlapsActiveKingChamber(fortress: FortressState, gx: number, gy: number): boolean {
  if (isReservedThroneAlcove(fortress.gridCols, fortress.gridRows, gx, gy)) {
    return true;
  }
  if (!fortress.king.isAlive) {
    return false;
  }

  const upperKingCell = worldToBlockGrid(fortress, fortress.king.x, fortress.king.y - fortress.cellSize * 0.5);
  const lowerKingCell = worldToBlockGrid(fortress, fortress.king.x, fortress.king.y + fortress.cellSize * 0.45);
  if (upperKingCell !== null && upperKingCell.gx === gx && upperKingCell.gy === gy) {
    return true;
  }
  return lowerKingCell !== null && lowerKingCell.gx === gx && lowerKingCell.gy === gy;
}

export function canPlaceFortification(
  fortress: FortressState,
  gx: number,
  gy: number,
): boolean {
  if (gx < 0 || gx >= fortress.gridCols || gy < 0 || gy >= fortress.gridRows) {
    return false;
  }
  if (overlapsActiveKingChamber(fortress, gx, gy)) {
    return false;
  }

  let hasAdjacentBlock = false;
  for (const block of fortress.blocks) {
    if (block.hp <= 0) {
      continue;
    }
    if (block.gx === gx && block.gy === gy) {
      return false;
    }
    const manhattanDistance = Math.abs(block.gx - gx) + Math.abs(block.gy - gy);
    if (manhattanDistance === 1) {
      hasAdjacentBlock = true;
    }
  }

  return gy === fortress.gridRows - 1 || hasAdjacentBlock;
}

export function placeFortificationBlock(
  fortress: FortressState,
  gx: number,
  gy: number,
  fortificationId: FortificationId,
  nextBlockId: number,
): CastleBlock | null {
  if (!canPlaceFortification(fortress, gx, gy)) {
    return null;
  }

  const block = createCastleBlock(nextBlockId, fortress.id, gx, gy, fortificationId);
  fortress.blocks.push(block);

  if (getFortificationSpec(fortificationId).addsTurretSlot) {
    syncAuxiliaryTurrets(fortress);
  }

  return block;
}

export function repairFortificationBlock(
  fortress: FortressState,
  gx: number,
  gy: number,
  ratio = DEFAULT_REPAIR_RATIO,
): boolean {
  const targetBlock = fortress.blocks.find(
    (block) => block.hp > 0 && block.gx === gx && block.gy === gy,
  );
  if (!targetBlock || targetBlock.hp >= targetBlock.maxHp || ratio <= 0) {
    return false;
  }

  const healAmount = Math.max(1, Math.round(targetBlock.maxHp * ratio));
  targetBlock.hp = Math.min(targetBlock.maxHp, targetBlock.hp + healAmount);
  return true;
}

function getElementResistance(
  fortificationId: FortificationId,
  element: DamageElement,
): number {
  const spec = getFortificationSpec(fortificationId);
  switch (element) {
    case 'blast':
      return spec.blastResistance;
    case 'fire':
      return spec.fireResistance;
    case 'pierce':
      return spec.pierceResistance;
    case 'acid':
      return spec.acidResistance;
    case 'physical':
      return spec.pierceResistance * 0.5;
    case 'seismic':
      return spec.blastResistance * 0.5;
    case 'ice':
      return spec.blastResistance * 0.35;
    case 'electric':
      return spec.isMetallic ? -0.25 : spec.blastResistance * 0.35;
    case 'holy':
      return spec.blastResistance * 0.25;
    case 'heal':
      return 1;
  }
}

export function applyDamageToBlock(
  block: CastleBlock,
  rawDamage: number,
  element: DamageElement,
  hasArmorPierce: boolean,
  isFrostBrittleRule: boolean,
): number {
  if (block.hp <= 0 || rawDamage <= 0 || element === 'heal') {
    return 0;
  }

  if (block.runeShieldReady) {
    block.runeShieldReady = false;
    block.runeRechargeLeft = RUNE_SHIELD_RECHARGE_ROUNDS;
    return 0;
  }

  let resistance = getElementResistance(block.fortificationId, element);
  if (hasArmorPierce && resistance > 0) {
    resistance *= 0.25;
  }

  let scaledDamage = rawDamage * (1 - resistance);

  if (block.freezeRounds > 0) {
    scaledDamage *= 2;
  } else if (isFrostBrittleRule) {
    const spec = getFortificationSpec(block.fortificationId);
    const isImpactElement = element === 'blast'
      || element === 'physical'
      || element === 'pierce'
      || element === 'seismic';
    if (!spec.isMetallic && isImpactElement) {
      scaledDamage *= 1.35;
    }
  }

  const finalDamage = Math.max(1, Math.round(scaledDamage));
  const appliedDamage = Math.min(block.hp, finalDamage);
  block.hp -= appliedDamage;
  return appliedDamage;
}

function hasTerrainSupportUnderCell(
  fortress: FortressState,
  gx: number,
  gy: number,
  terrain: DestructibleTerrain,
): boolean {
  const rect = blockWorldRect(fortress, gx, gy);
  const footY = rect.y + rect.height;
  const sampleXs = [
    rect.x + 3,
    rect.x + rect.width * 0.5,
    rect.x + rect.width - 3,
  ];

  for (const sampleX of sampleXs) {
    if (terrain.isSolid(sampleX, footY) || terrain.isSolid(sampleX, footY + 1)) {
      return true;
    }
  }
  return false;
}

function computeStructuralSupportCosts(
  fortress: FortressState,
  aliveBlocksByKey: ReadonlyMap<number, CastleBlock>,
  terrain: DestructibleTerrain,
): Map<number, number> {
  const supportCostByKey = new Map<number, number>();
  const queue: number[] = [];

  for (const [key, block] of aliveBlocksByKey) {
    if (hasTerrainSupportUnderCell(fortress, block.gx, block.gy, terrain)) {
      supportCostByKey.set(key, 0);
      queue.push(key);
    }
  }

  let headIndex = 0;
  while (headIndex < queue.length) {
    const currentKey = queue[headIndex];
    headIndex += 1;

    const currentCost = supportCostByKey.get(currentKey);
    const currentBlock = aliveBlocksByKey.get(currentKey);
    if (currentCost === undefined || !currentBlock) {
      continue;
    }

    const currentIsLoadBearing = getFortificationSpec(currentBlock.fortificationId).isLoadBearing;

    if (currentBlock.gy > 0) {
      const aboveKey = cellKey(fortress.gridCols, currentBlock.gx, currentBlock.gy - 1);
      if (aliveBlocksByKey.has(aboveKey)) {
        const climbCost = currentIsLoadBearing || currentCost <= 0.5
          ? currentCost
          : currentCost + CANTILEVER_CLIMB_PENALTY;
        if (climbCost <= MAX_CANTILEVER_COST) {
          const existingCost = supportCostByKey.get(aboveKey);
          if (existingCost === undefined || climbCost + 0.001 < existingCost) {
            supportCostByKey.set(aboveKey, climbCost);
            queue.push(aboveKey);
          }
        }
      }
    }

    for (const deltaX of [-1, 1] as const) {
      const sideGx = currentBlock.gx + deltaX;
      if (sideGx < 0 || sideGx >= fortress.gridCols) {
        continue;
      }
      const sideKey = cellKey(fortress.gridCols, sideGx, currentBlock.gy);
      const sideBlock = aliveBlocksByKey.get(sideKey);
      if (!sideBlock) {
        continue;
      }

      const sideIsLoadBearing = getFortificationSpec(sideBlock.fortificationId).isLoadBearing;
      const stepCost = currentIsLoadBearing || sideIsLoadBearing
        ? LOAD_BEARING_HORIZONTAL_COST
        : STANDARD_HORIZONTAL_COST;
      let nextCost = currentCost + stepCost;

      const oppositeGx = sideGx + deltaX;
      if (oppositeGx >= 0 && oppositeGx < fortress.gridCols) {
        const oppositeCost = supportCostByKey.get(
          cellKey(fortress.gridCols, oppositeGx, currentBlock.gy),
        );
        if (currentCost <= 0.5 && oppositeCost !== undefined && oppositeCost <= 0.5) {
          nextCost = Math.min(nextCost, LINTEL_SUPPORT_COST);
        }
      }

      if (nextCost <= MAX_CANTILEVER_COST) {
        const existingCost = supportCostByKey.get(sideKey);
        if (existingCost === undefined || nextCost + 0.001 < existingCost) {
          supportCostByKey.set(sideKey, nextCost);
          queue.push(sideKey);
        }
      }
    }
  }

  return supportCostByKey;
}

export function resolveStructuralCollapse(
  fortress: FortressState,
  terrain: DestructibleTerrain,
): CastleBlock[] {
  const aliveBlocksByKey = new Map<number, CastleBlock>();
  for (const block of fortress.blocks) {
    if (block.hp > 0) {
      aliveBlocksByKey.set(cellKey(fortress.gridCols, block.gx, block.gy), block);
    }
  }

  const supportCosts = computeStructuralSupportCosts(fortress, aliveBlocksByKey, terrain);
  const unsupportedBlocks: CastleBlock[] = [];
  for (const [key, block] of aliveBlocksByKey) {
    if (!supportCosts.has(key)) {
      unsupportedBlocks.push(block);
    }
  }

  if (unsupportedBlocks.length === 0) {
    return [];
  }

  unsupportedBlocks.sort((a, b) => b.gy - a.gy || a.gx - b.gx);
  for (const block of unsupportedBlocks) {
    aliveBlocksByKey.delete(cellKey(fortress.gridCols, block.gx, block.gy));
  }

  let hasTurretBlockChanged = false;

  for (const block of unsupportedBlocks) {
    if (getFortificationSpec(block.fortificationId).addsTurretSlot) {
      hasTurretBlockChanged = true;
    }

    let landingGy = block.gy;
    let fellOutOfGrid = false;

    while (landingGy < fortress.gridRows - 1) {
      const belowGy = landingGy + 1;
      const belowKey = cellKey(fortress.gridCols, block.gx, belowGy);
      if (aliveBlocksByKey.has(belowKey)) {
        break;
      }
      if (hasTerrainSupportUnderCell(fortress, block.gx, landingGy, terrain)) {
        break;
      }
      landingGy = belowGy;
    }

    if (
      landingGy === fortress.gridRows - 1
      && !hasTerrainSupportUnderCell(fortress, block.gx, landingGy, terrain)
    ) {
      const center = blockWorldCenter(fortress, block.gx, landingGy);
      const bottomY = center.y + fortress.cellSize * 0.5;
      const groundSurfaceY = terrain.findSurfaceY(center.x, bottomY);
      const dropGapPx = groundSurfaceY - bottomY;

      if (groundSurfaceY >= terrain.waterLevelY || dropGapPx > fortress.cellSize * 2) {
        block.hp = 0;
        block.isCollapsedFalling = true;
        block.fallOffsetY = Math.max(fortress.cellSize, dropGapPx);
        fellOutOfGrid = true;
      } else {
        const settleDamage = Math.max(18, Math.round(dropGapPx * 1.4));
        block.hp = Math.max(0, block.hp - settleDamage);
        block.isCollapsedFalling = false;
        block.fallOffsetY = 0;
        block.fallVelocityY = 0;
      }
    }

    if (!fellOutOfGrid) {
      const droppedCells = landingGy - block.gy;
      block.gy = landingGy;
      const collapseDamage = droppedCells > 0
        ? Math.round(droppedCells * 24 + Math.max(0, droppedCells - 1) * 14)
        : 20;
      block.hp = Math.max(0, block.hp - collapseDamage);
      block.isCollapsedFalling = false;
      block.fallOffsetY = 0;
      block.fallVelocityY = 0;

      if (block.hp > 0) {
        aliveBlocksByKey.set(cellKey(fortress.gridCols, block.gx, block.gy), block);
      }
    }
  }

  fortress.blocks = fortress.blocks.filter((block) => block.hp > 0);
  if (hasTurretBlockChanged) {
    syncAuxiliaryTurrets(fortress);
  }

  return unsupportedBlocks;
}

function hasKingFloorSupportAt(
  fortress: FortressState,
  terrain: DestructibleTerrain,
  x: number,
  footY: number,
): boolean {
  const sampleXs = [x - KING_HALF_WIDTH_PX, x, x + KING_HALF_WIDTH_PX];
  for (const sampleX of sampleXs) {
    if (terrain.isSolid(sampleX, footY) || terrain.isSolid(sampleX, footY + 1)) {
      return true;
    }
  }

  for (const block of fortress.blocks) {
    if (block.hp <= 0) {
      continue;
    }
    const rect = blockWorldRect(fortress, block.gx, block.gy);
    const overlapsHorizontally = x + KING_HALF_WIDTH_PX >= rect.x
      && x - KING_HALF_WIDTH_PX <= rect.x + rect.width;
    if (!overlapsHorizontally) {
      continue;
    }
    if (footY >= rect.y - 1 && footY <= rect.y + 4) {
      return true;
    }
  }

  return false;
}

function findSafeEvacuationTarget(
  fortress: FortressState,
  terrain: DestructibleTerrain,
): WorldPoint {
  const defaultFootY = fortress.evacuationSpotY + KING_SUPPORT_OFFSET_Y;
  if (
    fortress.evacuationSpotY < terrain.waterLevelY - 24
    && terrain.isSolid(fortress.evacuationSpotX, defaultFootY)
  ) {
    return { x: fortress.evacuationSpotX, y: fortress.evacuationSpotY };
  }

  let bestSpot: WorldPoint = { x: fortress.evacuationSpotX, y: fortress.evacuationSpotY };
  let bestDistanceFromKing = -1;

  for (let gx = 1; gx < fortress.gridCols - 1; gx += 1) {
    const candidateX = fortress.originX + (gx + 0.5) * fortress.cellSize;
    const floorSurfaceY = terrain.findSurfaceY(candidateX, fortress.originY);
    if (floorSurfaceY >= terrain.waterLevelY - 24) {
      continue;
    }
    const candidateY = floorSurfaceY - KING_SUPPORT_OFFSET_Y;
    const distanceFromKing = Math.abs(candidateX - fortress.king.x);
    if (distanceFromKing > bestDistanceFromKing) {
      bestDistanceFromKing = distanceFromKing;
      bestSpot = { x: candidateX, y: candidateY };
    }
  }

  return bestSpot;
}

function attemptRoyalEvacuation(
  fortress: FortressState,
  terrain: DestructibleTerrain,
  worldRules: readonly WorldRuleId[],
): boolean {
  const king = fortress.king;
  if (
    !king.isAlive
    || king.hasEvacuated
    || !worldRules.includes('royal_evacuation')
    || king.hp <= 0
    || king.hp >= king.maxHp * KING_EVACUATION_HP_RATIO
  ) {
    return false;
  }

  const targetSpot = findSafeEvacuationTarget(fortress, terrain);
  king.x = targetSpot.x;
  king.y = targetSpot.y;
  king.vx = 0;
  king.vy = 0;
  king.hasEvacuated = true;
  king.mood = 'alert';
  king.moodTimerSec = 2;

  const upperCell = worldToBlockGrid(fortress, targetSpot.x, targetSpot.y - fortress.cellSize * 0.5);
  const lowerCell = worldToBlockGrid(fortress, targetSpot.x, targetSpot.y + fortress.cellSize * 0.45);
  let removedAnyTurret = false;

  if (upperCell !== null || lowerCell !== null) {
    fortress.blocks = fortress.blocks.filter((block) => {
      const hitsUpper = upperCell !== null && block.gx === upperCell.gx && block.gy === upperCell.gy;
      const hitsLower = lowerCell !== null && block.gx === lowerCell.gx && block.gy === lowerCell.gy;
      if (hitsUpper || hitsLower) {
        if (getFortificationSpec(block.fortificationId).addsTurretSlot) {
          removedAnyTurret = true;
        }
        return false;
      }
      return true;
    });
  }

  if (removedAnyTurret) {
    syncAuxiliaryTurrets(fortress);
  }

  return true;
}

function applyKingFallDamage(king: KingEntity, rawDamage: number): number {
  if (rawDamage <= 0 || !king.isAlive) {
    return 0;
  }

  let remainingDamage = rawDamage;
  if (king.aegisShield > 0) {
    const absorbed = Math.min(king.aegisShield, remainingDamage);
    king.aegisShield -= absorbed;
    remainingDamage -= absorbed;
  }

  const appliedHpDamage = Math.min(king.hp, remainingDamage);
  king.hp -= appliedHpDamage;

  if (king.hp <= 0) {
    king.isAlive = false;
    king.mood = 'defeated';
    king.moodTimerSec = 99;
  } else {
    king.mood = 'hurt';
    king.moodTimerSec = 1.4;
  }

  return rawDamage;
}

export function updateKingPhysics(
  fortress: FortressState,
  terrain: DestructibleTerrain,
  dt: number,
  worldRules: WorldRuleId[],
): KingPhysicsOutcome {
  const king = fortress.king;
  if (!king.isAlive) {
    return { fellInWater: false, impactDamage: 0, evacuated: false };
  }

  if (king.moodTimerSec > 0) {
    king.moodTimerSec = Math.max(0, king.moodTimerSec - dt);
    if (king.moodTimerSec === 0) {
      king.mood = king.aegisShield > 0 ? 'shielded' : 'calm';
    }
  }

  let evacuated = attemptRoyalEvacuation(fortress, terrain, worldRules);
  let impactDamage = 0;

  const isRestingOnFloor = king.vy >= 0
    && hasKingFloorSupportAt(fortress, terrain, king.x, king.y + KING_SUPPORT_OFFSET_Y);

  if (isRestingOnFloor) {
    king.vy = 0;
    king.vx *= Math.max(0, 1 - 8 * dt);
    if (Math.abs(king.vx) < 2) {
      king.vx = 0;
    }
  } else {
    king.x = Math.max(12, Math.min(terrain.width - 12, king.x + king.vx * dt));
    king.vx *= Math.max(0, 1 - 1.5 * dt);
    king.vy = Math.min(KING_MAX_FALL_SPEED_PX_S, king.vy + KING_GRAVITY_PX_S2 * dt);

    const deltaY = king.vy * dt;
    if (deltaY > 0) {
      const steps = Math.max(1, Math.ceil(deltaY / 2));
      const stepY = deltaY / steps;
      let landed = false;

      for (let step = 1; step <= steps; step += 1) {
        const candidateY = king.y + stepY * step;
        if (hasKingFloorSupportAt(fortress, terrain, king.x, candidateY + KING_SUPPORT_OFFSET_Y)) {
          king.y = Math.floor(candidateY);
          if (king.vy > KING_SAFE_LANDING_SPEED_PX_S) {
            const rawFallDamage = Math.round((king.vy - KING_SAFE_LANDING_SPEED_PX_S) * 0.22);
            impactDamage = applyKingFallDamage(king, rawFallDamage);
          }
          king.vy = 0;
          king.vx *= 0.3;
          landed = true;
          break;
        }
      }

      if (!landed) {
        king.y += deltaY;
      }
    } else {
      king.y += deltaY;
    }
  }

  let fellInWater = false;
  if (king.isAlive && king.y >= terrain.waterLevelY) {
    king.hp = 0;
    king.aegisShield = 0;
    king.isAlive = false;
    king.mood = 'defeated';
    king.moodTimerSec = 99;
    fellInWater = true;
  }

  if (!evacuated && king.isAlive && !fellInWater) {
    evacuated = attemptRoyalEvacuation(fortress, terrain, worldRules);
  }

  return {
    fellInWater,
    impactDamage,
    evacuated,
  };
}
