import { getBiomeSpec } from './biomes';
import {
  ALL_BONUS_IDS,
  getBonusSpec,
  getUnlockedBonusesForLevel,
} from './bonuses';
import {
  ALL_FORTIFICATION_IDS,
  ALLY_SUPPLY_DROP_GOLD_COST,
  REPAIR_BLOCK_GOLD_COST,
  getFortificationSpec,
} from './fortifications';
import {
  applyDamageToBlock,
  blockWorldCenter,
  blockWorldRect,
  canPlaceFortification,
  createFortressesForMatch,
  placeFortificationBlock,
  repairFortificationBlock,
  resolveStructuralCollapse,
  syncAuxiliaryTurrets,
  updateKingPhysics,
  worldToBlockGrid,
} from './fortress';
import {
  createMechanismInstance,
  getMechanismSpec,
  updateMechanismKinematics,
} from './mechanisms';
import { DeterministicRandom, deriveSeed, roundFixed } from './prng';
import { DestructibleTerrain, type TerrainIslandAnchor } from './terrain';
import {
  BASTION_FIXED_DT,
  type ActiveTeamBuffs,
  type BattlePhase,
  type BiomeId,
  type BonusId,
  type BonusPickup,
  type BuildCommitCommand,
  type CastleBlock,
  type DamageElement,
  type ExplosionParticle,
  type FloatingCallout,
  type FortificationId,
  type FortressState,
  type HazardZoneEntity,
  type MatchSetupConfig,
  type MechanismId,
  type MechanismInstance,
  type PlacedMineEntity,
  type PlayerSlotState,
  type ProjectileEntity,
  type ShotCommand,
  type SimulationHudSnapshot,
  type SoundTriggerEvent,
  type SupportDroneCommand,
  type TeamSide,
  type TurnCommand,
  type TurretMount,
  type WeaponId,
  type WeaponSpec,
  type WorldRuleId,
} from './types';
import { ALL_WEAPON_IDS, getWeaponSpec } from './weapons';

export const BASTION_GRAVITY_PX_S2 = 340;
export const BASTION_WIND_ACCEL_SCALE = 2.2;
export const BASTION_MIN_POWER_RATIO = 0.1;
export const BASTION_MAX_POWER_RATIO = 1;
export const BASTION_MIN_ANGLE_DEG = -25;
export const BASTION_MAX_ANGLE_DEG = 205;

const BUILD_PHASE_BASE_GOLD = 55;
const MAX_PARTICLE_COUNT = 420;
const MAX_CALLOUT_COUNT = 24;
const MAX_TRAIL_POINTS = 28;
const MAX_CASCADE_DEPTH = 5;
const PROJECTILE_SUBSTEP_PX = 6;
const OWN_FORTRESS_GRACE_SEC = 0.09;
const SETTLING_DURATION_SEC = 0.45;
const RELIC_WEAPON_POOL: readonly WeaponId[] = [
  'holy_grenade',
  'orbital_sunbeam',
  'phantom_armageddon',
  'siege_leviathan',
];

const BIOME_MECHANISM_POOL: Record<BiomeId, readonly MechanismId[]> = {
  emerald_cliffs: ['powder_barrel', 'catapult_pad', 'crumbling_bridge', 'air_geyser'],
  iron_mines: ['powder_barrel', 'portcullis_gate', 'magnetic_spire', 'crusher_gears'],
  clockwork_valley: ['moving_shield_wall', 'giant_pendulum', 'crusher_gears', 'neutral_clockwork_turret'],
  alchemist_marsh: ['powder_barrel', 'air_geyser', 'crumbling_bridge', 'dam_sluice'],
  cloud_spires: ['air_geyser', 'wind_tunnel', 'floating_elevator', 'catapult_pad'],
  frost_fjord: ['deflector_mirror', 'crumbling_bridge', 'dam_sluice', 'wind_tunnel'],
  storm_ridge: ['magnetic_spire', 'wind_tunnel', 'moving_shield_wall', 'resonator_bell'],
  mirror_ruins: ['deflector_mirror', 'paired_portals', 'crystal_prism', 'resonator_bell'],
  obsidian_crater: ['volcanic_vent', 'powder_barrel', 'giant_pendulum', 'catapult_pad'],
  eternal_citadel: ['paired_portals', 'crystal_prism', 'neutral_clockwork_turret', 'deflector_mirror', 'moving_shield_wall'],
};

interface ExplosionOptions {
  x: number;
  y: number;
  craterRadius: number;
  blockDamage: number;
  kingDamage: number;
  element: DamageElement;
  armorPierceRatio: number;
  hasArmorPierce: boolean;
  ownerTeam: TeamSide;
  ownerSlot: number;
  statusEffect: WeaponSpec['statusEffect'];
  statusDurationRounds: number;
  weaponId?: WeaponId;
  cascadeDepth?: number;
  knockbackScale?: number;
  skipTerrainCarve?: boolean;
}

function clampNumber(value: number, minValue: number, maxValue: number): number {
  return Math.max(minValue, Math.min(maxValue, value));
}

export function normalizePowerRatio(rawPower: number): number {
  if (!Number.isFinite(rawPower)) {
    return 0.65;
  }
  const normalized = rawPower > 1.05 ? rawPower / 100 : rawPower;
  return clampNumber(normalized, BASTION_MIN_POWER_RATIO, BASTION_MAX_POWER_RATIO);
}

export function normalizeAngleDeg(rawAngleDeg: number): number {
  if (!Number.isFinite(rawAngleDeg)) {
    return 45;
  }
  return clampNumber(rawAngleDeg, BASTION_MIN_ANGLE_DEG, BASTION_MAX_ANGLE_DEG);
}

export function computeLaunchVelocity(
  turret: TurretMount,
  weaponSpec: WeaponSpec,
  angleDeg: number,
  power: number,
): { vx: number; vy: number; worldAngleRad: number; speed: number } {
  const clampedAngle = normalizeAngleDeg(angleDeg);
  const powerRatio = normalizePowerRatio(power);
  const speed = weaponSpec.maxSpeed * powerRatio;
  const angleRad = (clampedAngle * Math.PI) / 180;
  const vx = Math.cos(angleRad) * speed * turret.facingDir;
  const vy = -Math.sin(angleRad) * speed;
  return {
    vx,
    vy,
    worldAngleRad: Math.atan2(vy, vx),
    speed,
  };
}

function createNeutralBuffs(): ActiveTeamBuffs {
  return {
    damageMultiplier: 1,
    shotCountMultiplier: 1,
    radiusMultiplier: 1,
    hasArmorPierce: false,
    hasSpyglassArc: false,
    hasExtraTurn: false,
    relicWeaponId: null,
  };
}

function hashFnv1aStep(hash: number, value: number): number {
  const intVal = Math.round(value) | 0;
  let next = hash ^ (intVal & 0xff);
  next = Math.imul(next, 0x01000193);
  next ^= (intVal >>> 8) & 0xff;
  next = Math.imul(next, 0x01000193);
  next ^= (intVal >>> 16) & 0xff;
  next = Math.imul(next, 0x01000193);
  next ^= (intVal >>> 24) & 0xff;
  return Math.imul(next, 0x01000193) >>> 0;
}

function hashStringFnv1a(hash: number, text: string): number {
  let next = hash >>> 0;
  for (let index = 0; index < text.length; index += 1) {
    next ^= text.charCodeAt(index);
    next = Math.imul(next, 0x01000193) >>> 0;
  }
  return next;
}

export class BastionSimulation {
  readonly config: MatchSetupConfig;
  terrain!: DestructibleTerrain;
  fortresses: FortressState[] = [];
  mechanisms: MechanismInstance[] = [];
  bonuses: BonusPickup[] = [];
  players: PlayerSlotState[] = [];
  projectiles: ProjectileEntity[] = [];
  mines: PlacedMineEntity[] = [];
  hazardZones: HazardZoneEntity[] = [];
  particles: ExplosionParticle[] = [];
  callouts: FloatingCallout[] = [];
  phase: BattlePhase = 'aim';
  roundNumber = 1;
  activeSlotIndex = 0;
  wind = 0;
  elapsedSec = 0;
  winnerTeam: TeamSide | null = null;
  cameraShakeIntensity = 0;
  commandLog: TurnCommand[] = [];
  lastFocusPoint: { x: number; y: number } | null = null;
  worldRules: WorldRuleId[] = [];

  private rng!: DeterministicRandom;
  private anchors: TerrainIslandAnchor[] = [];
  private soundEvents: SoundTriggerEvent[] = [];
  private nextEntityId = 1;
  private nextBlockId = 1000;
  private stepAccumulatorSec = 0;
  private settlingTimerSec = 0;
  private calmWindTurnsLeft = 0;
  private spyglassTurnsLeftBySlot = new Map<number, number>();
  private isResolvingRoundEvents = false;
  private pendingPhaseAfterRoundEvents: 'aim' | 'build' = 'aim';
  private holyChoirPlayedIds = new Set<number>();
  private teleportedIds = new Set<number>();
  private mineRainSplitIds = new Set<number>();
  private mechanismDebounceByProj = new Map<string, number>();
  private ricochetRoofHitsByProj = new Map<number, number>();
  private lastPiercedBlockByProj = new Map<number, number>();
  private burrowingIds = new Set<number>();

  constructor(config: MatchSetupConfig) {
    this.config = config;
    this.resetToInitialState();
  }

  private resetToInitialState(): void {
    this.rng = new DeterministicRandom(deriveSeed(this.config.seed, 7));
    this.soundEvents = [];
    this.nextEntityId = 1;
    this.stepAccumulatorSec = 0;
    this.settlingTimerSec = 0;
    this.calmWindTurnsLeft = 0;
    this.spyglassTurnsLeftBySlot = new Map<number, number>();
    this.isResolvingRoundEvents = false;
    this.pendingPhaseAfterRoundEvents = 'aim';
    this.holyChoirPlayedIds = new Set<number>();
    this.teleportedIds = new Set<number>();
    this.mineRainSplitIds = new Set<number>();
    this.mechanismDebounceByProj = new Map<string, number>();
    this.ricochetRoofHitsByProj = new Map<number, number>();
    this.lastPiercedBlockByProj = new Map<number, number>();
    this.burrowingIds = new Set<number>();

    this.projectiles = [];
    this.mines = [];
    this.hazardZones = [];
    this.particles = [];
    this.callouts = [];
    this.commandLog = [];
    this.phase = 'aim';
    this.roundNumber = 1;
    this.elapsedSec = 0;
    this.winnerTeam = null;
    this.cameraShakeIntensity = 0;
    this.lastFocusPoint = null;
    this.worldRules = [...this.config.worldRules];

    const terrainGeneration = DestructibleTerrain.generate({
      topology: this.config.topology,
      arrangement: this.config.arrangement,
      seed: this.config.seed,
      mountainHeightRatio: this.config.campaignSpec?.mountainHeightRatio,
      mountainCount: this.config.campaignSpec?.mountainCount,
    });
    this.terrain = terrainGeneration.terrain;
    this.anchors = terrainGeneration.anchors;

    const fortressRng = new DeterministicRandom(deriveSeed(this.config.seed, 211));
    this.fortresses = createFortressesForMatch(this.anchors, this.config, fortressRng);

    let maxExistingBlockId = 0;
    for (const fortress of this.fortresses) {
      for (const block of fortress.blocks) {
        if (block.id > maxExistingBlockId) {
          maxExistingBlockId = block.id;
        }
      }
    }
    this.nextBlockId = maxExistingBlockId + 1;

    this.players = this.initializePlayers();
    this.activeSlotIndex = this.players[0]?.slotIndex ?? 0;

    this.mechanisms = this.initializeMechanisms();
    this.bonuses = this.initializeBonuses();
    this.wind = this.rollRoundWind();
    this.updateFogRevealsFromWatchtowers();
  }

  private initializePlayers(): PlayerSlotState[] {
    const sortedConfigs = [...this.config.players].sort((a, b) => a.slotIndex - b.slotIndex);
    const unlockedWeapons = this.config.unlockedWeapons && this.config.unlockedWeapons.length > 0
      ? [...this.config.unlockedWeapons]
      : [...ALL_WEAPON_IDS];
    const unlockedFortifications = this.config.unlockedFortifications && this.config.unlockedFortifications.length > 0
      ? [...this.config.unlockedFortifications]
      : [...ALL_FORTIFICATION_IDS];

    return sortedConfigs.map((playerConfig) => {
      const assignedFortress = this.fortresses.find(
        (fortress) => fortress.ownerSlots.includes(playerConfig.slotIndex),
      ) ?? this.fortresses.find((fortress) => fortress.team === playerConfig.team) ?? this.fortresses[0];

      return {
        slotIndex: playerConfig.slotIndex,
        team: playerConfig.team,
        fortressId: assignedFortress ? assignedFortress.id : 0,
        label: playerConfig.label,
        isBot: playerConfig.isBot,
        botDifficulty: this.config.botDifficulty,
        userId: playerConfig.userId,
        gold: this.config.startingGold,
        cooldowns: {},
        buffs: createNeutralBuffs(),
        unlockedWeapons: [...unlockedWeapons],
        unlockedFortifications: [...unlockedFortifications],
        isEliminated: false,
        supportDroneCooldown: 0,
        buildReady: false,
      };
    });
  }

  private initializeMechanisms(): MechanismInstance[] {
    const created: MechanismInstance[] = [];
    const campaignMechanisms = this.config.campaignSpec?.mechanisms;

    if (campaignMechanisms !== undefined) {
      for (const spec of campaignMechanisms) {
        const rawX = this.relocateXClearOfFortresses(
          Math.round(spec.xRatio * this.terrain.width),
          48,
        );
        const rawY = Math.round(spec.yRatio * this.terrain.height);
        const adjustedY = this.resolveMechanismSpawnY(spec.id, rawX, rawY);
        const linkedX = spec.linkedXRatio !== undefined
          ? this.relocateXClearOfFortresses(Math.round(spec.linkedXRatio * this.terrain.width), 48)
          : undefined;
        const linkedY = spec.linkedYRatio !== undefined && linkedX !== undefined
          ? this.resolveMechanismSpawnY(
            'paired_portals',
            linkedX,
            Math.round(spec.linkedYRatio * this.terrain.height),
          )
          : undefined;

        created.push(
          createMechanismInstance(this.nextEntityId++, spec.id, rawX, adjustedY, {
            linkedX,
            linkedY,
            phaseOffset: spec.phaseOffset ?? 0,
          }),
        );
      }
      return created;
    }

    const mechRng = new DeterministicRandom(deriveSeed(this.config.seed, 409));
    const pool = BIOME_MECHANISM_POOL[this.config.biomeId] ?? BIOME_MECHANISM_POOL.emerald_cliffs;
    const targetCount = this.config.topology === 'four_bastions'
      ? mechRng.nextInt(3, 5)
      : mechRng.nextInt(2, 4);

    const minValleyX = this.config.topology === 'four_bastions' ? 0.38 : 0.34;
    const maxValleyX = this.config.topology === 'four_bastions' ? 0.62 : 0.66;

    for (let index = 0; index < targetCount; index += 1) {
      const mechanismId = pool[index % pool.length];
      const normalizedSlot = targetCount === 1 ? 0.5 : index / (targetCount - 1);
      const jitterRatio = mechRng.nextRange(-0.04, 0.04);
      const xRatio = clampNumber(
        minValleyX + normalizedSlot * (maxValleyX - minValleyX) + jitterRatio,
        0.28,
        0.72,
      );
      const yRatio = mechanismId === 'giant_pendulum'
        ? mechRng.nextRange(0.24, 0.34)
        : mechanismId === 'powder_barrel' || mechanismId === 'catapult_pad' || mechanismId === 'volcanic_vent'
          ? mechRng.nextRange(0.48, 0.62)
          : mechRng.nextRange(0.32, 0.54);

      const x = this.relocateXClearOfFortresses(Math.round(xRatio * this.terrain.width), 56);
      const rawY = Math.round(yRatio * this.terrain.height);
      const y = this.resolveMechanismSpawnY(mechanismId, x, rawY);

      if (mechanismId === 'paired_portals') {
        const candidateLinkedX = Math.round(clampNumber(1 - xRatio, 0.32, 0.68) * this.terrain.width);
        const separatedLinkedX = Math.abs(candidateLinkedX - x) < 120
          ? Math.min(this.terrain.width - 280, x + 220)
          : candidateLinkedX;
        const linkedX = this.relocateXClearOfFortresses(separatedLinkedX, 56);
        const rawLinkedY = Math.round(mechRng.nextRange(0.28, 0.48) * this.terrain.height);
        const linkedY = this.resolveMechanismSpawnY('paired_portals', linkedX, rawLinkedY);
        created.push(
          createMechanismInstance(this.nextEntityId++, mechanismId, x, y, {
            linkedX,
            linkedY,
            phaseOffset: mechRng.nextRange(0, Math.PI * 2),
          }),
        );
      } else {
        created.push(
          createMechanismInstance(this.nextEntityId++, mechanismId, x, y, {
            phaseOffset: mechanismId === 'deflector_mirror'
              ? (index % 2 === 0 ? 1 : -1)
              : mechRng.nextRange(0, Math.PI * 2),
          }),
        );
      }
    }

    return created;
  }

  private relocateXClearOfFortresses(rawX: number, marginPx: number): number {
    const minWorldX = 80;
    const maxWorldX = this.terrain.width - 80;
    const clampedRawX = clampNumber(rawX, minWorldX, maxWorldX);
    const forbiddenSpans = this.fortresses
      .map((fortress) => ({
        left: fortress.originX - marginPx,
        right: fortress.originX + fortress.gridCols * fortress.cellSize + marginPx,
      }))
      .sort((firstSpan, secondSpan) => firstSpan.left - secondSpan.left);

    const isClear = (candidateX: number): boolean =>
      candidateX >= minWorldX
      && candidateX <= maxWorldX
      && forbiddenSpans.every((span) => candidateX < span.left || candidateX > span.right);

    if (isClear(clampedRawX)) {
      return clampedRawX;
    }

    const candidatePoints: number[] = [];
    for (const span of forbiddenSpans) {
      candidatePoints.push(span.left - 6, span.right + 6);
    }

    let bestCandidateX = clampedRawX;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const candidateX of candidatePoints) {
      if (!isClear(candidateX)) {
        continue;
      }
      const distance = Math.abs(candidateX - clampedRawX);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestCandidateX = candidateX;
      }
    }

    return Math.round(bestCandidateX);
  }

  private resolveMechanismSpawnY(id: MechanismId, x: number, rawY: number): number {
    const spec = getMechanismSpec(id);
    const surfaceY = this.terrain.findSurfaceY(x, 40);
    if (surfaceY >= this.terrain.waterLevelY - 12) {
      return rawY;
    }

    const surfaceSnappedIds: ReadonlySet<MechanismId> = new Set([
      'powder_barrel',
      'catapult_pad',
      'volcanic_vent',
      'neutral_clockwork_turret',
      'magnetic_spire',
      'dam_sluice',
      'air_geyser',
    ]);

    if (surfaceSnappedIds.has(id)) {
      const lowerProbeY = rawY + Math.round(spec.height * 0.35);
      if (!this.terrain.isSolid(x, rawY) && !this.terrain.isSolid(x, lowerProbeY)) {
        return rawY;
      }
      const liftRatio = id === 'air_geyser' ? 0.48 : 0.45;
      return Math.max(80, Math.round(surfaceY - spec.height * liftRatio));
    }

    if (id === 'giant_pendulum') {
      const bobLowY = rawY + 110 + Math.round(spec.height * 0.5);
      if (!this.terrain.isSolid(x, rawY) && bobLowY < surfaceY - 12) {
        return rawY;
      }
      return Math.max(80, Math.round(surfaceY - 138));
    }

    if (id === 'moving_shield_wall' || id === 'floating_elevator') {
      const oscillationAmplitude = id === 'moving_shield_wall' ? 75 : 65;
      const lowestExtentY = rawY + oscillationAmplitude + Math.round(spec.height * 0.5);
      if (!this.terrain.isSolid(x, rawY) && lowestExtentY < surfaceY + 12) {
        return rawY;
      }
      return Math.max(115, Math.round(surfaceY - oscillationAmplitude - spec.height * 0.5 + 8));
    }

    const lowerBodyY = rawY + Math.round(spec.height * 0.4);
    if (!this.terrain.isSolid(x, rawY) && !this.terrain.isSolid(x, lowerBodyY)) {
      return rawY;
    }
    return Math.max(85, Math.round(surfaceY - spec.height * 0.55 - 16));
  }

  private resolveBonusPool(): BonusId[] {
    if (this.config.campaignSpec) {
      if (this.config.campaignSpec.bonuses.length > 0) {
        return [...this.config.campaignSpec.bonuses];
      }
      return [];
    }
    if (this.config.campaignLevel !== null) {
      return getUnlockedBonusesForLevel(this.config.campaignLevel);
    }
    return [...ALL_BONUS_IDS];
  }

  private initializeBonuses(): BonusPickup[] {
    const pool = this.resolveBonusPool();
    if (pool.length === 0) {
      return [];
    }
    const desiredCount = this.config.campaignSpec
      ? clampNumber(pool.length + 1, 2, 4)
      : this.rng.nextInt(2, 4);
    const created: BonusPickup[] = [];
    this.spawnBonusesIntoList(created, pool, desiredCount);
    return created;
  }

  private spawnBonusesIntoList(targetList: BonusPickup[], pool: readonly BonusId[], count: number): void {
    if (pool.length === 0 || count <= 0) {
      return;
    }

    const leftBound = Math.round(this.terrain.width * 0.3);
    const rightBound = Math.round(this.terrain.width * 0.7);
    const span = Math.max(120, rightBound - leftBound);

    for (let index = 0; index < count; index += 1) {
      const bonusId = pool[index < pool.length ? index : this.rng.nextInt(0, pool.length - 1)];
      let chosenX = Math.round(leftBound + ((index + 0.5) / count) * span + this.rng.nextRange(-55, 55));
      chosenX = this.relocateXClearOfFortresses(clampNumber(chosenX, leftBound, rightBound), 44);
      const surfaceY = this.terrain.findSurfaceY(chosenX, 60);
      const maxSafeY = Math.min(this.terrain.waterLevelY - 120, surfaceY - 75);
      const minSafeY = 120;
      const baseY = maxSafeY > minSafeY
        ? Math.round(this.rng.nextRange(minSafeY, Math.min(maxSafeY, 390)))
        : 170;

      const overlapsExisting = targetList.some(
        (existing) => !existing.collected && Math.hypot(existing.x - chosenX, existing.baseY - baseY) < 75,
      );
      if (overlapsExisting) {
        chosenX = this.relocateXClearOfFortresses(
          clampNumber(chosenX + 85, leftBound, rightBound),
          44,
        );
      }

      targetList.push({
        instanceId: this.nextEntityId++,
        id: bonusId,
        x: chosenX,
        y: baseY,
        baseY,
        radius: 20,
        bobPhase: this.rng.nextRange(0, Math.PI * 2),
        collected: false,
      });
    }
  }

  private rollRoundWind(): number {
    if (this.calmWindTurnsLeft > 0) {
      return 0;
    }
    const hasVariableWind = this.worldRules.includes('variable_wind');
    const hasStormGusts = this.worldRules.includes('storm_gusts');
    if (!hasVariableWind && !hasStormGusts) {
      return 0;
    }
    const biome = getBiomeSpec(this.config.biomeId);
    const [minWind, maxWind] = biome.windRange;
    if (hasStormGusts) {
      const magnitude = Math.max(Math.abs(minWind), Math.abs(maxWind));
      const direction = this.rng.nextFloat() < 0.5 ? -1 : 1;
      return roundFixed(direction * this.rng.nextRange(magnitude * 0.55, magnitude * 1.35), 10);
    }
    return roundFixed(this.rng.nextRange(minWind, maxWind), 10);
  }

  private emitSound(type: SoundTriggerEvent['type'], intensity = 0.8): void {
    this.soundEvents.push({
      type,
      intensity: clampNumber(intensity, 0.1, 1),
    });
  }

  private addCallout(x: number, y: number, text: string, color: string): void {
    if (this.callouts.length >= MAX_CALLOUT_COUNT) {
      this.callouts.shift();
    }
    this.callouts.push({
      id: this.nextEntityId++,
      x,
      y,
      text,
      color,
      lifeSec: 1.45,
      maxLifeSec: 1.45,
    });
  }

  private spawnParticle(particle: ExplosionParticle): void {
    if (this.particles.length >= MAX_PARTICLE_COUNT) {
      this.particles.shift();
    }
    this.particles.push(particle);
  }

  private spawnBurstParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    speedMax: number,
    kind: ExplosionParticle['kind'] = 'spark',
  ): void {
    for (let index = 0; index < count; index += 1) {
      const angle = this.rng.nextRange(0, Math.PI * 2);
      const speed = this.rng.nextRange(speedMax * 0.25, speedMax);
      const maxLifeSec = this.rng.nextRange(0.28, 0.75);
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'debris' ? 85 : 25),
        size: this.rng.nextRange(2.5, kind === 'smoke' ? 11 : 6),
        color,
        alpha: 1,
        lifeSec: maxLifeSec,
        maxLifeSec,
        gravityScale: kind === 'smoke' ? -0.18 : kind === 'debris' ? 0.95 : 0.45,
        kind,
      });
    }
  }

  private spawnRingParticle(x: number, y: number, radius: number, color: string, lifeSec = 0.38): void {
    this.spawnParticle({
      x,
      y,
      vx: 0,
      vy: 0,
      size: radius,
      color,
      alpha: 0.9,
      lifeSec,
      maxLifeSec: lifeSec,
      gravityScale: 0,
      kind: 'ring',
    });
  }

  private spawnBeamParticle(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    color: string,
    width = 6,
    lifeSec = 0.42,
  ): void {
    this.spawnParticle({
      x: startX,
      y: startY,
      endX,
      endY,
      vx: 0,
      vy: 0,
      size: width,
      color,
      alpha: 1,
      lifeSec,
      maxLifeSec: lifeSec,
      gravityScale: 0,
      kind: 'beam',
    });
  }

  step(dtSec: number): void {
    const clampedDt = clampNumber(dtSec, 0, 0.25);
    this.stepAccumulatorSec += clampedDt;
    while (this.stepAccumulatorSec >= BASTION_FIXED_DT) {
      this.stepFixed();
      this.stepAccumulatorSec -= BASTION_FIXED_DT;
    }
  }

  stepFixed(): void {
    const dt = BASTION_FIXED_DT;
    this.elapsedSec += dt;
    this.cameraShakeIntensity = Math.max(0, this.cameraShakeIntensity - 28 * dt);

    for (const bonus of this.bonuses) {
      if (!bonus.collected) {
        bonus.y = bonus.baseY + Math.sin(this.elapsedSec * 2.4 + bonus.bobPhase) * 9;
      }
    }

    for (const mechanism of this.mechanisms) {
      updateMechanismKinematics(mechanism, this.elapsedSec, this.roundNumber);
    }

    this.updateParticlesAndCallouts(dt);
    this.updateMines(dt);
    this.updateTrapdoorHatches();
    this.updateKings(dt);

    if (this.phase === 'firing') {
      this.updateProjectiles(dt);
      if (this.projectiles.length === 0) {
        this.phase = 'settling';
        this.settlingTimerSec = SETTLING_DURATION_SEC;
      }
    } else if (this.phase === 'settling') {
      if (this.projectiles.length > 0) {
        this.phase = 'firing';
        return;
      }
      this.settlingTimerSec -= dt;
      const hasAirborneKing = this.fortresses.some(
        (fortress) => fortress.king.isAlive && Math.abs(fortress.king.vy) > 6,
      );
      const hasFallingMine = this.mines.some((mine) => mine.alive && !mine.armed);
      if (this.settlingTimerSec <= 0 && !hasAirborneKing && !hasFallingMine) {
        this.completeTurnOrRoundEvents();
      }
    }
  }

  runUntilIdle(maxTicks = 3600): void {
    let ticks = 0;
    while ((this.phase === 'firing' || this.phase === 'settling') && ticks < maxTicks) {
      this.stepFixed();
      ticks += 1;
    }
    if (this.phase === 'firing' || this.phase === 'settling') {
      this.projectiles = [];
      this.settlingTimerSec = 0;
      this.completeTurnOrRoundEvents();
    }
  }

  replayCommandsHeadless(commands: readonly TurnCommand[]): void {
    this.resetToInitialState();
    for (const command of commands) {
      this.submitCommand(command);
      this.runUntilIdle();
    }
  }

  getActivePlayer(): PlayerSlotState {
    return this.players.find((player) => player.slotIndex === this.activeSlotIndex) ?? this.players[0];
  }

  getActiveFortress(): FortressState {
    const activePlayer = this.getActivePlayer();
    return this.fortresses.find((fortress) => fortress.id === activePlayer.fortressId) ?? this.fortresses[0];
  }

  getAvailableTurretsForSlot(slotIndex: number): TurretMount[] {
    const player = this.players.find((candidate) => candidate.slotIndex === slotIndex);
    if (!player || player.isEliminated) {
      return [];
    }
    const fortress = this.fortresses.find((candidate) => candidate.id === player.fortressId);
    if (!fortress || !fortress.king.isAlive) {
      return [];
    }
    const ownedTurrets = fortress.turrets.filter(
      (turret) => turret.ownerSlot === slotIndex || turret.isAuxiliary,
    );
    return ownedTurrets.length > 0 ? ownedTurrets : [...fortress.turrets];
  }

  canFireWeapon(slotIndex: number, weaponId: WeaponId): boolean {
    const player = this.players.find((candidate) => candidate.slotIndex === slotIndex);
    if (!player || player.isEliminated) {
      return false;
    }
    if (player.buffs.relicWeaponId === weaponId) {
      return true;
    }
    if (!player.unlockedWeapons.includes(weaponId)) {
      return false;
    }
    return (player.cooldowns[weaponId] ?? 0) <= 0;
  }

  submitCommand(command: TurnCommand): { accepted: boolean; reason?: string } {
    if (this.phase === 'victory') {
      return { accepted: false, reason: 'match_finished' };
    }

    if (command.kind === 'shot') {
      return this.handleShotCommand(command);
    }

    if (command.kind === 'support_drone') {
      return this.handleSupportDroneCommand(command);
    }

    if (command.kind === 'build_commit') {
      return this.handleBuildCommitCommand(command);
    }

    return { accepted: false, reason: 'unknown_command' };
  }

  private handleShotCommand(command: ShotCommand): { accepted: boolean; reason?: string } {
    if (this.phase !== 'aim') {
      return { accepted: false, reason: 'not_aim_phase' };
    }
    if (command.actorSlot !== this.activeSlotIndex) {
      return { accepted: false, reason: 'not_active_slot' };
    }

    const player = this.players.find((candidate) => candidate.slotIndex === command.actorSlot);
    if (!player || player.isEliminated) {
      return { accepted: false, reason: 'player_eliminated' };
    }
    if (!this.canFireWeapon(command.actorSlot, command.weaponId)) {
      return { accepted: false, reason: 'weapon_unavailable' };
    }

    const turrets = this.getAvailableTurretsForSlot(command.actorSlot);
    const turret = turrets.find((candidate) => candidate.id === command.turretId) ?? turrets[0];
    if (!turret) {
      return { accepted: false, reason: 'no_available_turret' };
    }

    const spec = getWeaponSpec(command.weaponId);
    const angleDeg = normalizeAngleDeg(command.angleDeg);
    const power = normalizePowerRatio(command.power);
    const normalizedCommand: ShotCommand = {
      kind: 'shot',
      actorSlot: command.actorSlot,
      weaponId: command.weaponId,
      turretId: turret.id,
      angleDeg: roundFixed(angleDeg, 100),
      power: roundFixed(power, 1000),
      targetX: command.targetX !== undefined ? roundFixed(command.targetX, 10) : undefined,
      targetY: command.targetY !== undefined ? roundFixed(command.targetY, 10) : undefined,
      fuseSec: command.fuseSec !== undefined ? roundFixed(clampNumber(command.fuseSec, 1, 5), 10) : undefined,
    };
    this.commandLog.push(normalizedCommand);

    const usedRelic = player.buffs.relicWeaponId === command.weaponId;
    if (usedRelic) {
      player.buffs.relicWeaponId = null;
    } else if (spec.cooldownRounds > 0) {
      const reduction = this.getAmmoForgeCooldownReduction(player.fortressId);
      const effectiveCooldown = Math.max(0, spec.cooldownRounds - reduction);
      if (effectiveCooldown > 0) {
        player.cooldowns[command.weaponId] = effectiveCooldown + 1;
      }
    }

    const damageMultiplier = player.buffs.damageMultiplier;
    const shotCountMultiplier = player.buffs.shotCountMultiplier;
    const radiusMultiplier = player.buffs.radiusMultiplier;
    const hasArmorPierce = player.buffs.hasArmorPierce;

    player.buffs.damageMultiplier = 1;
    player.buffs.shotCountMultiplier = 1;
    player.buffs.radiusMultiplier = 1;
    player.buffs.hasArmorPierce = false;

    const spyglassLeft = this.spyglassTurnsLeftBySlot.get(player.slotIndex) ?? 0;
    if (spyglassLeft > 0) {
      const remaining = spyglassLeft - 1;
      if (remaining <= 0) {
        this.spyglassTurnsLeftBySlot.delete(player.slotIndex);
        player.buffs.hasSpyglassArc = false;
      } else {
        this.spyglassTurnsLeftBySlot.set(player.slotIndex, remaining);
      }
    }

    this.launchWeaponSalvo(
      player,
      turret,
      spec,
      normalizedCommand.angleDeg,
      normalizedCommand.power,
      {
        damageMultiplier,
        shotCountMultiplier,
        radiusMultiplier,
        hasArmorPierce,
        targetX: normalizedCommand.targetX,
        targetY: normalizedCommand.targetY,
        fuseSec: normalizedCommand.fuseSec,
      },
    );

    this.phase = this.projectiles.length > 0 ? 'firing' : 'settling';
    if (this.phase === 'settling') {
      this.settlingTimerSec = SETTLING_DURATION_SEC;
    }

    return { accepted: true };
  }

  private getAmmoForgeCooldownReduction(fortressId: number): number {
    const fortress = this.fortresses.find((candidate) => candidate.id === fortressId);
    if (!fortress) {
      return 0;
    }
    let reduction = 0;
    for (const block of fortress.blocks) {
      if (block.hp <= 0 || block.empRounds > 0 || block.freezeRounds > 0) {
        continue;
      }
      const spec = getFortificationSpec(block.fortificationId);
      if (spec.cooldownReductionRounds > reduction) {
        reduction = spec.cooldownReductionRounds;
      }
    }
    return reduction;
  }

  private resolveTargetPointFallback(
    shooterTeam: TeamSide,
    turret: TurretMount,
    targetX?: number,
    targetY?: number,
  ): { x: number; y: number } {
    if (targetX !== undefined && Number.isFinite(targetX)) {
      const clampedX = clampNumber(targetX, 40, this.terrain.width - 40);
      const fallbackY = targetY !== undefined && Number.isFinite(targetY)
        ? clampNumber(targetY, 40, this.terrain.height - 40)
        : Math.max(80, this.terrain.findSurfaceY(clampedX, 40) - 40);
      return { x: clampedX, y: fallbackY };
    }
    const enemy = this.findNearestAliveEnemyFortress(shooterTeam, turret.x);
    if (enemy) {
      return { x: enemy.king.x, y: enemy.king.y };
    }
    return {
      x: clampNumber(turret.x + turret.facingDir * 700, 100, this.terrain.width - 100),
      y: turret.y - 60,
    };
  }

  private launchWeaponSalvo(
    player: PlayerSlotState,
    turret: TurretMount,
    spec: WeaponSpec,
    angleDeg: number,
    power: number,
    options: {
      damageMultiplier: number;
      shotCountMultiplier: number;
      radiusMultiplier: number;
      hasArmorPierce: boolean;
      targetX?: number;
      targetY?: number;
      fuseSec?: number;
    },
  ): void {
    const targetPoint = this.resolveTargetPointFallback(
      player.team,
      turret,
      options.targetX,
      options.targetY,
    );

    if (spec.delivery === 'orbital_beam') {
      this.emitSound('energy_fire', 1);
      const beamCount = clampNumber(options.shotCountMultiplier, 1, 3);
      for (let index = 0; index < beamCount; index += 1) {
        const offsetX = beamCount === 1 ? 0 : (index - (beamCount - 1) / 2) * 65;
        this.executeOrbitalSunbeam(
          clampNumber(targetPoint.x + offsetX, 30, this.terrain.width - 30),
          player,
          spec,
          options.damageMultiplier,
          options.radiusMultiplier,
        );
      }
      this.lastFocusPoint = { x: targetPoint.x, y: targetPoint.y };
      return;
    }

    if (spec.delivery === 'airstrike' || spec.delivery === 'armageddon_salvo') {
      this.emitSound(spec.delivery === 'armageddon_salvo' ? 'energy_fire' : 'mortar_fire', 0.95);
      const baseCount = spec.delivery === 'armageddon_salvo'
        ? Math.max(7, spec.projectileCount)
        : spec.projectileCount;
      const totalCount = clampNumber(
        options.shotCountMultiplier > 1 ? Math.round(baseCount * 1.4) : baseCount,
        baseCount,
        12,
      );
      const stripHalfWidth = spec.delivery === 'armageddon_salvo' ? 175 : 115;
      const slantVx = spec.delivery === 'armageddon_salvo' ? turret.facingDir * 135 : this.wind * 0.4;

      for (let index = 0; index < totalCount; index += 1) {
        const ratio = totalCount === 1 ? 0 : index / (totalCount - 1) - 0.5;
        const dropX = clampNumber(
          targetPoint.x + ratio * stripHalfWidth * 2 - slantVx * 0.65,
          30,
          this.terrain.width - 30,
        );
        const startY = -20 - index * (spec.delivery === 'armageddon_salvo' ? 46 : 62);
        this.projectiles.push(
          this.createProjectile({
            weaponId: spec.id,
            ownerSlot: player.slotIndex,
            ownerTeam: player.team,
            x: dropX,
            y: startY,
            vx: slantVx + (spec.delivery === 'armageddon_salvo' ? ratio * 45 : 0),
            vy: spec.delivery === 'armageddon_salvo' ? 270 : 170,
            radius: 6,
            fuseLeftSec: null,
            bouncesLeft: 0,
            burrowLeftPx: 0,
            pierceLeft: 0,
            isSubmunition: false,
            damageMultiplier: options.damageMultiplier,
            radiusMultiplier: options.radiusMultiplier,
            hasArmorPierce: options.hasArmorPierce,
            targetX: targetPoint.x,
            targetY: targetPoint.y,
          }),
        );
      }
      this.lastFocusPoint = { x: targetPoint.x, y: Math.max(120, targetPoint.y - 120) };
      this.addCallout(
        targetPoint.x,
        110,
        spec.delivery === 'armageddon_salvo' ? 'Армагеддон!' : 'Воздушный налёт!',
        spec.accentColor,
      );
      return;
    }

    if (spec.element === 'electric' || spec.delivery === 'teleport_shell' || spec.delivery === 'gravity_orb') {
      this.emitSound('energy_fire', 0.85);
    } else if (spec.delivery === 'heavy_arc' || spec.delivery === 'seismic_wave' || spec.delivery === 'leviathan') {
      this.emitSound('mortar_fire', 0.9);
    } else {
      this.emitSound('cannon_fire', 0.85);
    }

    const baseProjectiles = spec.projectileCount;
    const totalCount = clampNumber(baseProjectiles * options.shotCountMultiplier, 1, 10);
    const totalSpread = totalCount <= 1
      ? 0
      : Math.max(spec.spreadAngleDeg, (totalCount - 1) * 4.5);

    for (let index = 0; index < totalCount; index += 1) {
      const offsetDeg = totalCount === 1
        ? 0
        : (index / (totalCount - 1) - 0.5) * totalSpread;
      const launch = computeLaunchVelocity(turret, spec, angleDeg + offsetDeg, power);
      const speedNorm = Math.max(1, Math.hypot(launch.vx, launch.vy));
      const spawnX = turret.x + (launch.vx / speedNorm) * 14;
      const spawnY = turret.y + (launch.vy / speedNorm) * 14;

      const fuseLeftSec = spec.supportsFuseSelection
        ? clampNumber(options.fuseSec ?? (spec.delivery === 'holy_grenade' ? 3.4 : 2.8), 1, 5)
        : null;
      const pierceLeft = spec.delivery === 'pierce'
        ? (spec.id === 'frost_spear' ? 1 : 2)
        : spec.delivery === 'leviathan'
          ? 2
          : 0;
      const burrowLeftPx = spec.delivery === 'burrow' || spec.delivery === 'underground_mine'
        ? spec.burrowPixels
        : spec.id === 'thermite_lance'
          ? Math.max(56, spec.burrowPixels)
          : spec.delivery === 'leviathan'
            ? 55
            : 0;

      const projectile = this.createProjectile({
        weaponId: spec.id,
        ownerSlot: player.slotIndex,
        ownerTeam: player.team,
        x: spawnX,
        y: spawnY,
        vx: launch.vx,
        vy: launch.vy,
        radius: spec.delivery === 'leviathan' || spec.id === 'siege_trebuchet' ? 8 : 5,
        fuseLeftSec,
        bouncesLeft: spec.delivery === 'cluster_impact' || spec.id === 'smoke_curtain' ? 0 : spec.bounceLimit,
        burrowLeftPx,
        pierceLeft,
        isSubmunition: false,
        damageMultiplier: options.damageMultiplier,
        radiusMultiplier: options.radiusMultiplier,
        hasArmorPierce: options.hasArmorPierce,
        targetX: spec.requiresTargetPoint ? targetPoint.x : (options.targetX ?? null),
        targetY: spec.requiresTargetPoint ? targetPoint.y : (options.targetY ?? null),
      });

      this.projectiles.push(projectile);
    }

    this.spawnBurstParticles(turret.x, turret.y, '#fef3c7', 7, 130, 'smoke');
    this.lastFocusPoint = { x: turret.x, y: turret.y };
  }

  private createProjectile(params: {
    weaponId: WeaponId;
    ownerSlot: number;
    ownerTeam: TeamSide;
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    fuseLeftSec: number | null;
    bouncesLeft: number;
    burrowLeftPx: number;
    pierceLeft: number;
    isSubmunition: boolean;
    damageMultiplier: number;
    radiusMultiplier: number;
    hasArmorPierce: boolean;
    targetX: number | null;
    targetY: number | null;
    prismSplitDone?: boolean;
    launchHorizontalDir?: 1 | -1;
  }): ProjectileEntity {
    return {
      id: this.nextEntityId++,
      weaponId: params.weaponId,
      ownerSlot: params.ownerSlot,
      ownerTeam: params.ownerTeam,
      x: params.x,
      y: params.y,
      vx: params.vx,
      vy: params.vy,
      radius: params.radius,
      ageSec: 0,
      maxLifeSec: params.fuseLeftSec !== null ? params.fuseLeftSec + 2 : 9.5,
      fuseLeftSec: params.fuseLeftSec,
      bouncesLeft: params.bouncesLeft,
      bounceCountDone: 0,
      burrowLeftPx: params.burrowLeftPx,
      pierceLeft: params.pierceLeft,
      isSubmunition: params.isSubmunition,
      isIgnitedByBrazier: false,
      damageMultiplier: params.damageMultiplier,
      radiusMultiplier: params.radiusMultiplier,
      hasArmorPierce: params.hasArmorPierce,
      targetX: params.targetX,
      targetY: params.targetY,
      portalCooldownSec: 0,
      prismSplitDone: params.prismSplitDone ?? false,
      boomerangTurned: false,
      launchHorizontalDir: params.launchHorizontalDir ?? (params.vx >= 0 ? 1 : -1),
      alive: true,
      trail: [{ x: params.x, y: params.y }],
    };
  }

  private executeOrbitalSunbeam(
    beamX: number,
    player: PlayerSlotState,
    spec: WeaponSpec,
    damageMultiplier: number,
    radiusMultiplier: number,
  ): void {
    const surfaceY = this.terrain.findSurfaceY(beamX, 40);
    const bottomY = Math.min(this.terrain.waterLevelY, Math.max(surfaceY + 46, 220));
    this.spawnBeamParticle(beamX, 0, beamX, bottomY, '#fef08a', 26, 0.72);
    this.spawnBeamParticle(beamX, 0, beamX, bottomY, '#f59e0b', 12, 0.85);
    this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 16);
    this.emitSound('explosion_large', 1);

    const strikeSteps = 4;
    const startStrikeY = Math.max(60, surfaceY - 120);
    for (let step = 0; step < strikeSteps; step += 1) {
      const strikeY = startStrikeY + step * 36;
      if (strikeY > this.terrain.waterLevelY) {
        break;
      }
      this.detonateAt({
        x: beamX,
        y: strikeY,
        craterRadius: spec.craterRadius * 0.72 * radiusMultiplier,
        blockDamage: spec.blockDamage * 0.52 * damageMultiplier,
        kingDamage: spec.kingDamage * 0.55 * damageMultiplier,
        element: 'fire',
        armorPierceRatio: spec.armorPierceRatio,
        hasArmorPierce: true,
        ownerTeam: player.team,
        ownerSlot: player.slotIndex,
        statusEffect: 'burn',
        statusDurationRounds: spec.statusDurationRounds,
        weaponId: spec.id,
      });
    }
    this.addCallout(beamX, Math.max(90, surfaceY - 90), 'Орбитальный луч!', '#fbbf24');
  }

  private handleSupportDroneCommand(command: SupportDroneCommand): { accepted: boolean; reason?: string } {
    if (this.phase !== 'aim') {
      return { accepted: false, reason: 'not_aim_phase' };
    }
    if (command.actorSlot !== this.activeSlotIndex) {
      return { accepted: false, reason: 'not_active_slot' };
    }
    const player = this.players.find((candidate) => candidate.slotIndex === command.actorSlot);
    if (!player || !player.isEliminated) {
      return { accepted: false, reason: 'drone_requires_eliminated_slot' };
    }

    const targetFortress = this.fortresses.find((candidate) => candidate.id === command.targetFortressId);
    if (!targetFortress || !targetFortress.king.isAlive) {
      return { accepted: false, reason: 'invalid_target_fortress' };
    }

    if (command.mode === 'repair') {
      if (targetFortress.team !== player.team) {
        return { accepted: false, reason: 'must_repair_ally' };
      }
      const damagedBlocks = targetFortress.blocks
        .filter((block) => block.hp > 0 && block.hp < block.maxHp)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
        .slice(0, 4);
      for (const block of damagedBlocks) {
        repairFortificationBlock(targetFortress, block.gx, block.gy, 0.35);
        block.burnRounds = 0;
        block.acidRounds = 0;
      }
      targetFortress.king.hp = Math.min(targetFortress.king.maxHp, targetFortress.king.hp + 18);
      this.spawnRingParticle(targetFortress.king.x, targetFortress.king.y, 75, '#10b981', 0.55);
      this.spawnBurstParticles(targetFortress.king.x, targetFortress.king.y, '#6ee7b7', 14, 150, 'spark');
      this.emitSound('bonus_pickup', 0.75);
      this.addCallout(targetFortress.king.x, targetFortress.king.y - 45, 'Дрон: ремонт!', '#10b981');
      this.lastFocusPoint = { x: targetFortress.king.x, y: targetFortress.king.y };
    } else {
      if (targetFortress.team === player.team) {
        return { accepted: false, reason: 'must_scout_enemy' };
      }
      targetFortress.smokeRounds = 0;
      this.revealFortressCellsInRadius(targetFortress, targetFortress.king.x, targetFortress.king.y, 260);
      this.spawnRingParticle(targetFortress.king.x, targetFortress.king.y, 120, '#38bdf8', 0.6);
      this.emitSound('energy_fire', 0.65);
      this.addCallout(targetFortress.king.x, targetFortress.king.y - 45, 'Дрон: разведка!', '#38bdf8');
      this.lastFocusPoint = { x: targetFortress.king.x, y: targetFortress.king.y };
    }

    this.commandLog.push({ ...command });
    this.phase = 'settling';
    this.settlingTimerSec = 0.4;
    return { accepted: true };
  }

  private handleBuildCommitCommand(command: BuildCommitCommand): { accepted: boolean; reason?: string } {
    if (this.phase !== 'build') {
      return { accepted: false, reason: 'not_build_phase' };
    }
    const player = this.players.find((candidate) => candidate.slotIndex === command.actorSlot);
    if (!player || player.isEliminated || player.buildReady) {
      return { accepted: false, reason: 'slot_cannot_build' };
    }

    const fortress = this.fortresses.find((candidate) => candidate.id === player.fortressId);
    if (!fortress || !fortress.king.isAlive) {
      return { accepted: false, reason: 'fortress_destroyed' };
    }

    for (const action of command.placements) {
      if (action.action === 'place' && action.fortificationId) {
        if (!player.unlockedFortifications.includes(action.fortificationId)) {
          continue;
        }
        const spec = getFortificationSpec(action.fortificationId);
        if (player.gold < spec.goldCost) {
          continue;
        }
        if (!canPlaceFortification(fortress, action.gx, action.gy)) {
          continue;
        }
        const placed = placeFortificationBlock(
          fortress,
          action.gx,
          action.gy,
          action.fortificationId,
          this.nextBlockId++,
        );
        if (placed) {
          player.gold -= spec.goldCost;
          this.emitSound('build_place', 0.65);
          const center = blockWorldCenter(fortress, action.gx, action.gy);
          this.spawnBurstParticles(center.x, center.y, spec.trimColor, 5, 85, 'spark');
          this.triggerMinesNearPoint(center.x, center.y, 26);
        }
      } else if (action.action === 'repair') {
        if (player.gold < REPAIR_BLOCK_GOLD_COST) {
          continue;
        }
        if (repairFortificationBlock(fortress, action.gx, action.gy, 0.5)) {
          player.gold -= REPAIR_BLOCK_GOLD_COST;
          this.emitSound('build_place', 0.55);
          const center = blockWorldCenter(fortress, action.gx, action.gy);
          this.spawnBurstParticles(center.x, center.y, '#4ade80', 4, 70, 'spark');
          this.triggerMinesNearPoint(center.x, center.y, 26);
        }
      }
    }

    if (command.allyRepairFortressId !== undefined && player.gold >= ALLY_SUPPLY_DROP_GOLD_COST) {
      const allyFortress = this.fortresses.find(
        (candidate) =>
          candidate.id === command.allyRepairFortressId
          && candidate.team === player.team
          && candidate.id !== fortress.id
          && candidate.king.isAlive,
      );
      if (allyFortress) {
        player.gold -= ALLY_SUPPLY_DROP_GOLD_COST;
        for (const block of allyFortress.blocks) {
          if (block.hp > 0 && block.hp < block.maxHp) {
            repairFortificationBlock(allyFortress, block.gx, block.gy, 0.35);
          }
        }
        allyFortress.king.hp = Math.min(allyFortress.king.maxHp, allyFortress.king.hp + 22);
        this.emitSound('bonus_pickup', 0.75);
        this.addCallout(allyFortress.king.x, allyFortress.king.y - 45, 'Обоз союзника!', '#22c55e');
      }
    }

    syncAuxiliaryTurrets(fortress);
    player.buildReady = true;
    this.commandLog.push({
      kind: 'build_commit',
      actorSlot: command.actorSlot,
      placements: command.placements.map((placement) => ({ ...placement })),
      allyRepairFortressId: command.allyRepairFortressId,
    });

    const nextUnreadyPlayer = this.players.find(
      (candidate) => !candidate.isEliminated && !candidate.buildReady,
    );
    if (nextUnreadyPlayer) {
      this.activeSlotIndex = nextUnreadyPlayer.slotIndex;
      return { accepted: true };
    }

    for (const candidate of this.players) {
      candidate.buildReady = false;
    }
    this.beginNextRound();
    return { accepted: true };
  }

  private updateParticlesAndCallouts(dt: number): void {
    const gravityZones = this.hazardZones.filter((zone) => zone.kind === 'gravity_well');

    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      particle.lifeSec -= dt;
      if (particle.lifeSec <= 0) {
        this.particles.splice(index, 1);
        continue;
      }
      particle.alpha = clampNumber(particle.lifeSec / particle.maxLifeSec, 0, 1);
      if (particle.kind !== 'ring' && particle.kind !== 'beam') {
        particle.vy += BASTION_GRAVITY_PX_S2 * particle.gravityScale * dt;
        for (const well of gravityZones) {
          const dx = well.x - particle.x;
          const dy = well.y - particle.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 8 && dist < well.radius * 1.4) {
            const pull = 320 * (1 - dist / (well.radius * 1.4));
            particle.vx += (dx / dist) * pull * dt;
            particle.vy += (dy / dist) * pull * dt;
          }
        }
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
      }
    }

    for (let index = this.callouts.length - 1; index >= 0; index -= 1) {
      const callout = this.callouts[index];
      callout.lifeSec -= dt;
      callout.y -= 28 * dt;
      if (callout.lifeSec <= 0) {
        this.callouts.splice(index, 1);
      }
    }
  }

  private updateMines(dt: number): void {
    for (let index = this.mines.length - 1; index >= 0; index -= 1) {
      const mine = this.mines[index];
      if (!mine.alive) {
        this.mines.splice(index, 1);
        continue;
      }
      if (mine.isUnderground || mine.armed) {
        continue;
      }

      mine.vy += BASTION_GRAVITY_PX_S2 * 0.9 * dt;
      const nextX = mine.x + mine.vx * dt;
      const nextY = mine.y + mine.vy * dt;

      if (nextX < 0 || nextX >= this.terrain.width || nextY >= this.terrain.waterLevelY) {
        mine.alive = false;
        this.emitSound('splash', 0.4);
        continue;
      }

      const hitBlock = this.findBlockAtPoint(nextX, nextY);
      const hitTerrain = this.terrain.isSolid(nextX, nextY);
      if (hitBlock || hitTerrain) {
        mine.vx = 0;
        mine.vy = 0;
        mine.armed = true;
      } else {
        mine.x = nextX;
        mine.y = nextY;
      }
    }
  }

  private updateTrapdoorHatches(): void {
    for (const fortress of this.fortresses) {
      const facingDir = fortress.turrets[0]?.facingDir ?? (fortress.team === 0 ? 1 : -1);
      for (const block of fortress.blocks) {
        if (block.hp <= 0 || block.empRounds > 0 || block.freezeRounds > 0) {
          continue;
        }
        if (!getFortificationSpec(block.fortificationId).ejectsSurfaceHazards) {
          continue;
        }
        const center = blockWorldCenter(fortress, block.gx, block.gy);

        for (const mine of this.mines) {
          if (!mine.alive || mine.isUnderground || !mine.armed) {
            continue;
          }
          if (Math.hypot(mine.x - center.x, mine.y - center.y) <= 30) {
            mine.armed = false;
            mine.vx = facingDir * 240;
            mine.vy = -250;
            mine.y = center.y - 16;
            this.emitSound('mechanism_trigger', 0.6);
          }
        }

        for (const projectile of this.projectiles) {
          if (!projectile.alive) {
            continue;
          }
          const spec = getWeaponSpec(projectile.weaponId);
          if (spec.delivery !== 'timed_grenade' && spec.delivery !== 'holy_grenade') {
            continue;
          }
          if (Math.hypot(projectile.x - center.x, projectile.y - center.y) <= 28) {
            projectile.vx = facingDir * 290;
            projectile.vy = -280;
            projectile.y = center.y - 18;
            this.emitSound('mechanism_trigger', 0.65);
          }
        }

        for (let zIndex = this.hazardZones.length - 1; zIndex >= 0; zIndex -= 1) {
          const zone = this.hazardZones[zIndex];
          if (zone.kind !== 'gravity_well' && Math.hypot(zone.x - center.x, zone.y - center.y) <= 36) {
            this.hazardZones.splice(zIndex, 1);
          }
        }
      }
    }
  }

  private updateKings(dt: number): void {
    for (const fortress of this.fortresses) {
      const wasAlive = fortress.king.isAlive;
      const outcome = updateKingPhysics(fortress, this.terrain, dt, this.worldRules);
      if (outcome.evacuated) {
        this.emitSound('mechanism_trigger', 0.85);
        this.addCallout(fortress.king.x, fortress.king.y - 38, 'Эвакуация короля!', '#eab308');
        this.spawnRingParticle(fortress.king.x, fortress.king.y, 44, '#facc15', 0.5);
      }
      if (outcome.impactDamage > 0) {
        this.emitSound('king_hurt', 0.8);
        this.addCallout(fortress.king.x, fortress.king.y - 30, `-${outcome.impactDamage}`, '#ef4444');
      }
      if (outcome.fellInWater) {
        const biome = getBiomeSpec(this.config.biomeId);
        const isLava = biome.isLavaWater || this.worldRules.includes('lava_moat');
        this.emitSound('splash', 1);
        this.spawnBurstParticles(
          fortress.king.x,
          this.terrain.waterLevelY - 4,
          isLava ? '#f97316' : '#38bdf8',
          22,
          240,
          'splash',
        );
        this.addCallout(
          fortress.king.x,
          this.terrain.waterLevelY - 42,
          isLava ? 'Король сгорел в лаве!' : 'Король утонул!',
          '#ef4444',
        );
      }
      if (wasAlive && !fortress.king.isAlive) {
        this.handleFortressKingDeath(fortress);
      }
    }
  }

  private handleFortressKingDeath(fortress: FortressState): void {
    for (const player of this.players) {
      if (player.fortressId === fortress.id) {
        player.isEliminated = true;
      }
    }
    this.spawnRingParticle(fortress.king.x, fortress.king.y, 70, '#ef4444', 0.65);
  }

  private updateProjectiles(dt: number): void {
    const activeCount = this.projectiles.length;
    for (let index = 0; index < activeCount; index += 1) {
      const projectile = this.projectiles[index];
      if (!projectile || !projectile.alive) {
        continue;
      }
      this.stepSingleProjectile(projectile, dt);
    }

    let focusProjectile: ProjectileEntity | null = null;
    for (let index = this.projectiles.length - 1; index >= 0; index -= 1) {
      const projectile = this.projectiles[index];
      if (!projectile.alive) {
        this.holyChoirPlayedIds.delete(projectile.id);
        this.teleportedIds.delete(projectile.id);
        this.mineRainSplitIds.delete(projectile.id);
        this.ricochetRoofHitsByProj.delete(projectile.id);
        this.lastPiercedBlockByProj.delete(projectile.id);
        this.burrowingIds.delete(projectile.id);
        this.projectiles.splice(index, 1);
      } else if (!focusProjectile || !projectile.isSubmunition) {
        focusProjectile = projectile;
      }
    }

    if (focusProjectile) {
      this.lastFocusPoint = { x: focusProjectile.x, y: focusProjectile.y };
    }
  }

  private stepSingleProjectile(proj: ProjectileEntity, dt: number): void {
    const spec = getWeaponSpec(proj.weaponId);
    proj.ageSec += dt;
    if (proj.portalCooldownSec > 0) {
      proj.portalCooldownSec = Math.max(0, proj.portalCooldownSec - dt);
    }

    if (proj.ageSec >= proj.maxLifeSec) {
      this.detonateProjectile(proj, spec);
      return;
    }

    if (proj.fuseLeftSec !== null) {
      proj.fuseLeftSec -= dt;
      if (
        spec.delivery === 'holy_grenade'
        && proj.fuseLeftSec <= 0.72
        && !this.holyChoirPlayedIds.has(proj.id)
      ) {
        this.holyChoirPlayedIds.add(proj.id);
        this.emitSound('holy_choir', 1);
        this.addCallout(proj.x, proj.y - 26, 'Аллилуйя!', '#facc15');
        this.spawnRingParticle(proj.x, proj.y, 38, '#fef08a', 0.55);
      }
      if (proj.fuseLeftSec <= 0) {
        this.detonateProjectile(proj, spec);
        return;
      }
    }

    if (
      spec.delivery === 'teleport_shell'
      && !proj.isSubmunition
      && proj.ageSec >= 0.25
      && !this.teleportedIds.has(proj.id)
      && proj.targetX !== null
      && proj.targetY !== null
    ) {
      this.teleportedIds.add(proj.id);
      this.spawnRingParticle(proj.x, proj.y, 36, '#d946ef', 0.45);
      proj.x = clampNumber(proj.targetX, 30, this.terrain.width - 30);
      proj.y = clampNumber(proj.targetY - 26, 20, this.terrain.waterLevelY - 20);
      proj.vx = 0;
      proj.vy = 360;
      proj.trail = [{ x: proj.x, y: proj.y }];
      this.spawnRingParticle(proj.x, proj.y, 42, '#f0abfc', 0.5);
      this.emitSound('energy_fire', 0.9);
      this.addCallout(proj.x, proj.y - 28, 'Телепорт!', '#d946ef');
    }

    if (
      spec.delivery === 'mine_rain'
      && !proj.isSubmunition
      && !this.mineRainSplitIds.has(proj.id)
      && proj.ageSec > 0.35
      && proj.vy > 30
    ) {
      this.deployMineRainFromProjectile(proj, spec);
      proj.alive = false;
      return;
    }

    if (spec.delivery === 'homing_hawk' && proj.ageSec >= 0.45 && proj.targetX !== null && proj.targetY !== null) {
      const dx = proj.targetX - proj.x;
      const dy = proj.targetY - proj.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const desiredSpeed = Math.max(460, Math.hypot(proj.vx, proj.vy));
      const desiredVx = (dx / dist) * desiredSpeed;
      const desiredVy = (dy / dist) * desiredSpeed;
      const steerFactor = Math.min(1, 5.2 * dt);
      proj.vx += (desiredVx - proj.vx) * steerFactor;
      proj.vy += (desiredVy - proj.vy) * steerFactor;
    }

    if (spec.delivery === 'glider') {
      const enemyFortress = this.findNearestAliveEnemyFortress(proj.ownerTeam, proj.x);
      const diveX = proj.targetX ?? enemyFortress?.king.x ?? this.terrain.width * 0.5;
      const passedTarget = (proj.vx >= 0 && proj.x >= diveX - 35) || (proj.vx < 0 && proj.x <= diveX + 35);
      if (passedTarget && proj.ageSec > 0.4) {
        proj.vx *= Math.max(0.2, 1 - 2.6 * dt);
        proj.vy += 880 * dt;
      } else {
        proj.vy *= Math.max(0.7, 1 - 0.8 * dt);
      }
    }

    if (spec.delivery === 'boomerang') {
      if (!proj.boomerangTurned && ((proj.vy >= 0 && proj.ageSec >= 0.55) || proj.ageSec >= 1.15)) {
        proj.boomerangTurned = true;
      }
      if (proj.boomerangTurned) {
        const returnAccel = -proj.launchHorizontalDir * 520;
        proj.vx += returnAccel * dt;
        proj.vy += 65 * dt;
      }
    }

    const stormBoost = this.worldRules.includes('storm_gusts') && spec.windFactor >= 0.7 ? 1.2 : 1;
    proj.vx += this.wind * spec.windFactor * BASTION_WIND_ACCEL_SCALE * stormBoost * dt;
    proj.vy += BASTION_GRAVITY_PX_S2 * spec.gravityScale * dt;

    this.applyFieldForcesToProjectile(proj, spec, dt);

    const stepDx = proj.vx * dt;
    const stepDy = proj.vy * dt;
    const stepDist = Math.hypot(stepDx, stepDy);
    const substeps = Math.max(1, Math.ceil(stepDist / PROJECTILE_SUBSTEP_PX));
    const subDt = dt / substeps;

    for (let substep = 0; substep < substeps; substep += 1) {
      if (!proj.alive) {
        break;
      }
      const prevX = proj.x;
      const prevY = proj.y;
      proj.x += proj.vx * subDt;
      proj.y += proj.vy * subDt;

      if (proj.x < -120 || proj.x > this.terrain.width + 120 || proj.y > this.terrain.height + 60) {
        proj.alive = false;
        break;
      }

      if (proj.y >= this.terrain.waterLevelY) {
        if (spec.id === 'skipping_bomb' && proj.bouncesLeft > 0) {
          proj.y = this.terrain.waterLevelY - 3;
          proj.vy = -Math.max(170, Math.abs(proj.vy) * 0.72);
          proj.vx *= 0.88;
          proj.bouncesLeft -= 1;
          proj.bounceCountDone += 1;
          this.emitSound('splash', 0.75);
          this.spawnBurstParticles(proj.x, this.terrain.waterLevelY, '#7dd3fc', 8, 130, 'splash');
          continue;
        }
        const biome = getBiomeSpec(this.config.biomeId);
        const isLava = biome.isLavaWater || this.worldRules.includes('lava_moat');
        this.emitSound('splash', 0.85);
        this.spawnBurstParticles(
          proj.x,
          this.terrain.waterLevelY - 2,
          isLava ? '#f97316' : '#38bdf8',
          14,
          190,
          'splash',
        );
        proj.alive = false;
        break;
      }

      if (this.checkBonusPickupForProjectile(proj, spec)) {
        if (!proj.alive) {
          break;
        }
      }

      if (this.checkFortificationFieldInteractions(proj, spec)) {
        if (!proj.alive) {
          break;
        }
      }

      if (this.checkMechanismInteractions(proj, spec, prevX, prevY)) {
        if (!proj.alive) {
          break;
        }
      }

      if (this.checkKingDirectHit(proj, spec)) {
        break;
      }

      if (this.checkBlockAndTerrainCollision(proj, spec, prevX, prevY)) {
        if (!proj.alive) {
          break;
        }
      }
    }

    if (proj.alive) {
      proj.trail.push({ x: proj.x, y: proj.y });
      if (proj.trail.length > MAX_TRAIL_POINTS) {
        proj.trail.shift();
      }
    }
  }

  private applyFieldForcesToProjectile(proj: ProjectileEntity, spec: WeaponSpec, dt: number): void {
    for (const zone of this.hazardZones) {
      if (zone.kind !== 'gravity_well') {
        continue;
      }
      const dx = zone.x - proj.x;
      const dy = zone.y - proj.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 10 && dist < zone.radius * 1.45) {
        const strength = 540 * (1 - dist / (zone.radius * 1.45));
        proj.vx += (dx / dist) * strength * dt;
        proj.vy += (dy / dist) * strength * dt;
      }
    }

    if (this.worldRules.includes('lava_moat')) {
      const inCenterValley = proj.x > this.terrain.width * 0.22 && proj.x < this.terrain.width * 0.78;
      if (inCenterValley && proj.y > this.terrain.waterLevelY - 240) {
        proj.vy -= 210 * dt;
      }
    }

    for (const mechanism of this.mechanisms) {
      if (!mechanism.isActive || mechanism.disabledRounds > 0) {
        continue;
      }
      const halfW = mechanism.width * 0.5;
      const halfH = mechanism.height * 0.5;
      if (mechanism.id === 'air_geyser') {
        if (Math.abs(proj.x - mechanism.x) <= halfW && Math.abs(proj.y - mechanism.y) <= halfH) {
          proj.vy -= 820 * dt;
        }
      } else if (mechanism.id === 'wind_tunnel') {
        if (Math.abs(proj.x - mechanism.x) <= halfW && Math.abs(proj.y - mechanism.y) <= halfH) {
          const direction = Math.abs(proj.vx) > 20 ? Math.sign(proj.vx) : (mechanism.phaseOffset < 0 ? -1 : 1);
          proj.vx += direction * 760 * dt;
        }
      } else if (mechanism.id === 'magnetic_spire' && spec.isMetallic) {
        const dx = mechanism.x - proj.x;
        const dy = mechanism.y - proj.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 14 && dist < 230) {
          const pull = 460 * (1 - dist / 230);
          proj.vx += (dx / dist) * pull * dt;
          proj.vy += (dy / dist) * pull * dt;
        }
      } else if (mechanism.id === 'volcanic_vent') {
        if (Math.abs(proj.x - mechanism.x) <= halfW && Math.abs(proj.y - mechanism.y) <= halfH) {
          proj.vy -= 440 * dt;
          if (!proj.isIgnitedByBrazier) {
            proj.isIgnitedByBrazier = true;
            proj.damageMultiplier *= 1.15;
          }
        }
      }
    }

    for (const fortress of this.fortresses) {
      if (fortress.team === proj.ownerTeam) {
        continue;
      }
      for (const block of fortress.blocks) {
        if (block.hp <= 0 || block.empRounds > 0 || block.freezeRounds > 0) {
          continue;
        }
        const fSpec = getFortificationSpec(block.fortificationId);
        if (fSpec.windDeflectStrength > 0) {
          const center = blockWorldCenter(fortress, block.gx, block.gy);
          const dx = proj.x - center.x;
          const dy = proj.y - center.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6 && dist < 170) {
            const strength = fSpec.windDeflectStrength * Math.max(0.45, spec.windFactor) * (1 - dist / 170) * 2.1;
            proj.vx += (dx / dist) * strength * dt;
            proj.vy -= strength * 0.65 * dt;
          }
        }
        if (block.fortificationId === 'lightning_rod' && (spec.element === 'electric' || spec.isMetallic)) {
          const center = blockWorldCenter(fortress, block.gx, block.gy);
          const dx = center.x - proj.x;
          const dy = center.y - proj.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 8 && dist < fSpec.interceptRadiusPx) {
            const pull = 520 * (1 - dist / fSpec.interceptRadiusPx);
            proj.vx += (dx / dist) * pull * dt;
            proj.vy += (dy / dist) * pull * dt;
          }
        }
      }
    }
  }

  private checkBonusPickupForProjectile(proj: ProjectileEntity, spec: WeaponSpec): boolean {
    if (proj.ownerSlot < 0) {
      return false;
    }
    const captureRadiusBoost = spec.delivery === 'harpoon' ? 95 : 8;
    for (const bonus of this.bonuses) {
      if (bonus.collected) {
        continue;
      }
      const dist = Math.hypot(proj.x - bonus.x, proj.y - bonus.y);
      if (dist <= bonus.radius + proj.radius + captureRadiusBoost) {
        if (spec.delivery === 'harpoon') {
          this.spawnBeamParticle(proj.x, proj.y, bonus.x, bonus.y, '#22d3ee', 4, 0.35);
        }
        this.collectBonusForSlot(bonus, proj.ownerSlot);
        return false;
      }
    }
    return false;
  }

  private collectBonusForSlot(bonus: BonusPickup, slotIndex: number): void {
    bonus.collected = true;
    const spec = getBonusSpec(bonus.id);
    const player = this.players.find((candidate) => candidate.slotIndex === slotIndex) ?? this.getActivePlayer();
    const fortress = this.fortresses.find((candidate) => candidate.id === player.fortressId);

    this.emitSound('bonus_pickup', 0.9);
    this.spawnRingParticle(bonus.x, bonus.y, 44, spec.badgeColor, 0.5);
    this.spawnBurstParticles(bonus.x, bonus.y, spec.badgeColor, 12, 160, 'spark');
    this.addCallout(bonus.x, bonus.y - 24, spec.shortLabel, spec.badgeColor);

    if (spec.damageMultiplier > 1) {
      player.buffs.damageMultiplier = Math.max(player.buffs.damageMultiplier, spec.damageMultiplier);
    }
    if (spec.shotCountMultiplier > 1) {
      player.buffs.shotCountMultiplier = Math.max(player.buffs.shotCountMultiplier, spec.shotCountMultiplier);
    }
    if (spec.radiusMultiplier > 1) {
      player.buffs.radiusMultiplier = Math.max(player.buffs.radiusMultiplier, spec.radiusMultiplier);
    }
    if (spec.goldAward > 0) {
      player.gold += spec.goldAward;
    }
    if (spec.repairRatio > 0 && fortress) {
      for (const block of fortress.blocks) {
        if (block.hp > 0 && block.hp < block.maxHp) {
          repairFortificationBlock(fortress, block.gx, block.gy, spec.repairRatio);
        }
      }
    }
    if (spec.aegisShieldAmount > 0 && fortress && fortress.king.isAlive) {
      fortress.king.aegisShield = Math.max(fortress.king.aegisShield, spec.aegisShieldAmount);
      fortress.king.aegisRoundsLeft = Math.max(fortress.king.aegisRoundsLeft, spec.durationTurns);
      fortress.king.mood = 'shielded';
    }
    if (spec.grantsArmorPierce) {
      player.buffs.hasArmorPierce = true;
    }
    if (spec.calmsWind) {
      this.wind = 0;
      this.calmWindTurnsLeft = Math.max(this.calmWindTurnsLeft, spec.durationTurns);
    }
    if (spec.revealsFullArc) {
      player.buffs.hasSpyglassArc = true;
      this.spyglassTurnsLeftBySlot.set(player.slotIndex, Math.max(
        this.spyglassTurnsLeftBySlot.get(player.slotIndex) ?? 0,
        spec.durationTurns,
      ));
    }
    if (spec.grantsExtraTurn) {
      player.buffs.hasExtraTurn = true;
    }
    if (spec.stealsGoldRatio > 0) {
      let stolenTotal = 0;
      for (const candidate of this.players) {
        if (candidate.team !== player.team && candidate.gold > 0) {
          const stolen = Math.round(candidate.gold * spec.stealsGoldRatio);
          candidate.gold = Math.max(0, candidate.gold - stolen);
          stolenTotal += stolen;
        }
      }
      player.gold += stolenTotal;
    }
    if (spec.grantsRelicWeapon) {
      player.buffs.relicWeaponId = this.rng.pickOne(RELIC_WEAPON_POOL);
    }
  }

  private checkFortificationFieldInteractions(proj: ProjectileEntity, spec: WeaponSpec): boolean {
    if (proj.ownerSlot < 0) {
      return false;
    }
    for (const fortress of this.fortresses) {
      if (!fortress.king.isAlive && fortress.blocks.length === 0) {
        continue;
      }

      if (fortress.team === proj.ownerTeam) {
        if (!proj.isIgnitedByBrazier) {
          for (const block of fortress.blocks) {
            if (block.hp <= 0 || block.empRounds > 0 || block.freezeRounds > 0) {
              continue;
            }
            if (!getFortificationSpec(block.fortificationId).ignitesFriendlyProjectiles) {
              continue;
            }
            const center = blockWorldCenter(fortress, block.gx, block.gy);
            if (Math.hypot(proj.x - center.x, proj.y - center.y) <= 48) {
              proj.isIgnitedByBrazier = true;
              proj.damageMultiplier *= 1.25;
              this.spawnBurstParticles(proj.x, proj.y, '#f97316', 8, 120, 'spark');
              this.addCallout(center.x, center.y - 24, '+25% Огонь!', '#f97316');
              break;
            }
          }
        }
        continue;
      }

      if (spec.delivery === 'ally_repair') {
        continue;
      }

      for (const block of fortress.blocks) {
        if (block.hp <= 0 || block.empRounds > 0 || block.freezeRounds > 0 || block.interceptsLeft <= 0) {
          continue;
        }
        const fSpec = getFortificationSpec(block.fortificationId);
        if (fSpec.interceptRadiusPx <= 0) {
          continue;
        }
        const center = blockWorldCenter(fortress, block.gx, block.gy);
        const dist = Math.hypot(proj.x - center.x, proj.y - center.y);

        if (block.fortificationId === 'interceptor_ballista' && !proj.isSubmunition && dist <= fSpec.interceptRadiusPx) {
          block.interceptsLeft -= 1;
          proj.alive = false;
          this.spawnBeamParticle(center.x, center.y, proj.x, proj.y, '#fde68a', 4, 0.35);
          this.spawnBurstParticles(proj.x, proj.y, '#fbbf24', 12, 160, 'spark');
          this.emitSound('ricochet', 0.9);
          this.addCallout(proj.x, proj.y - 20, 'Перехват!', '#facc15');
          return true;
        }

        if (
          block.fortificationId === 'lightning_rod'
          && (spec.element === 'electric' || spec.delivery === 'airstrike' || spec.delivery === 'armageddon_salvo')
          && dist <= 96
        ) {
          block.interceptsLeft -= 1;
          proj.alive = false;
          this.spawnBeamParticle(proj.x, proj.y, center.x, center.y, '#38bdf8', 5, 0.42);
          this.spawnBurstParticles(center.x, center.y, '#7dd3fc', 14, 150, 'spark');
          applyDamageToBlock(
            block,
            Math.round(spec.blockDamage * 0.25),
            'electric',
            false,
            this.worldRules.includes('frost_brittleness'),
          );
          this.emitSound('energy_fire', 0.85);
          this.addCallout(center.x, center.y - 24, 'Заземлено!', '#38bdf8');
          if (block.hp <= 0) {
            this.onFortressBlocksChanged(fortress);
          }
          return true;
        }
      }
    }
    return false;
  }

  private isMechanismDebounced(projId: number, mechId: number): boolean {
    const key = `${projId}:${mechId}`;
    const expiry = this.mechanismDebounceByProj.get(key) ?? 0;
    if (this.elapsedSec < expiry) {
      return true;
    }
    return false;
  }

  private setMechanismDebounce(projId: number, mechId: number, durationSec: number): void {
    this.mechanismDebounceByProj.set(`${projId}:${mechId}`, this.elapsedSec + durationSec);
  }

  private checkMechanismInteractions(
    proj: ProjectileEntity,
    spec: WeaponSpec,
    prevX: number,
    prevY: number,
  ): boolean {
    for (const mechanism of this.mechanisms) {
      if (!mechanism.isActive) {
        continue;
      }

      if (mechanism.id === 'paired_portals') {
        if (proj.portalCooldownSec <= 0 && mechanism.linkedX !== undefined && mechanism.linkedY !== undefined) {
          const halfW = mechanism.width * 0.6;
          const halfH = mechanism.height * 0.55;
          const hitEntry = Math.abs(proj.x - mechanism.x) <= halfW && Math.abs(proj.y - mechanism.y) <= halfH;
          const hitExit = Math.abs(proj.x - mechanism.linkedX) <= halfW && Math.abs(proj.y - mechanism.linkedY) <= halfH;
          if (hitEntry || hitExit) {
            const destX = hitEntry ? mechanism.linkedX : mechanism.x;
            const destY = hitEntry ? mechanism.linkedY : mechanism.y;
            this.spawnRingParticle(proj.x, proj.y, 28, '#c026d3', 0.35);
            proj.x = destX;
            proj.y = destY;
            proj.portalCooldownSec = 0.25;
            proj.trail.push({ x: destX, y: destY });
            this.spawnRingParticle(destX, destY, 32, '#e879f9', 0.4);
            this.emitSound('mechanism_trigger', 0.85);
            return false;
          }
        }
        continue;
      }

      if (mechanism.id === 'air_geyser' || mechanism.id === 'wind_tunnel' || mechanism.id === 'volcanic_vent') {
        continue;
      }

      const halfW = mechanism.width * 0.5 + proj.radius;
      const halfH = mechanism.height * 0.5 + proj.radius;
      const insideBounds = Math.abs(proj.x - mechanism.x) <= halfW && Math.abs(proj.y - mechanism.y) <= halfH;
      if (!insideBounds) {
        continue;
      }

      if (mechanism.id === 'crystal_prism') {
        if (!proj.prismSplitDone) {
          proj.prismSplitDone = true;
          proj.damageMultiplier *= 0.72;
          const baseSpeed = Math.hypot(proj.vx, proj.vy);
          const baseAngle = Math.atan2(proj.vy, proj.vx);
          for (const deltaDeg of [-10, 10]) {
            const nextAngle = baseAngle + (deltaDeg * Math.PI) / 180;
            this.projectiles.push(
              this.createProjectile({
                weaponId: proj.weaponId,
                ownerSlot: proj.ownerSlot,
                ownerTeam: proj.ownerTeam,
                x: proj.x,
                y: proj.y,
                vx: Math.cos(nextAngle) * baseSpeed,
                vy: Math.sin(nextAngle) * baseSpeed,
                radius: proj.radius,
                fuseLeftSec: proj.fuseLeftSec,
                bouncesLeft: proj.bouncesLeft,
                burrowLeftPx: proj.burrowLeftPx,
                pierceLeft: proj.pierceLeft,
                isSubmunition: true,
                damageMultiplier: proj.damageMultiplier,
                radiusMultiplier: proj.radiusMultiplier,
                hasArmorPierce: proj.hasArmorPierce,
                targetX: proj.targetX,
                targetY: proj.targetY,
                prismSplitDone: true,
                launchHorizontalDir: proj.launchHorizontalDir,
              }),
            );
          }
          this.spawnRingParticle(mechanism.x, mechanism.y, 44, '#22d3ee', 0.45);
          this.emitSound('energy_fire', 0.85);
          this.addCallout(mechanism.x, mechanism.y - 30, 'Призма ×3!', '#22d3ee');
        }
        continue;
      }

      if (mechanism.id === 'crusher_gears') {
        const dist = Math.hypot(proj.x - mechanism.x, proj.y - mechanism.y);
        if (dist <= 13) {
          continue;
        }
        if (dist <= mechanism.width * 0.5 + proj.radius) {
          proj.alive = false;
          this.emitSound('block_metal', 0.9);
          this.spawnBurstParticles(proj.x, proj.y, '#f59e0b', 14, 180, 'spark');
          this.addCallout(mechanism.x, mechanism.y - 34, 'Раздроблено!', '#d97706');
          return true;
        }
        continue;
      }

      if (mechanism.id === 'deflector_mirror') {
        if (this.isMechanismDebounced(proj.id, mechanism.instanceId)) {
          continue;
        }
        this.setMechanismDebounce(proj.id, mechanism.instanceId, 0.14);
        const normalX = -Math.sin(mechanism.angleRad);
        const normalY = Math.cos(mechanism.angleRad);
        const dot = proj.vx * normalX + proj.vy * normalY;
        proj.vx = (proj.vx - 2 * dot * normalX) * 0.96;
        proj.vy = (proj.vy - 2 * dot * normalY) * 0.96;
        proj.x = prevX + Math.sign(proj.vx) * 4;
        proj.y = prevY + Math.sign(proj.vy) * 4;
        this.emitSound('ricochet', 0.9);
        this.spawnBurstParticles(mechanism.x, mechanism.y, '#38bdf8', 10, 150, 'spark');
        return false;
      }

      if (mechanism.id === 'catapult_pad') {
        if (this.isMechanismDebounced(proj.id, mechanism.instanceId)) {
          continue;
        }
        this.setMechanismDebounce(proj.id, mechanism.instanceId, 0.2);
        const enemy = this.findNearestAliveEnemyFortress(proj.ownerTeam, mechanism.x);
        const launchDir = enemy ? Math.sign(enemy.king.x - mechanism.x) || 1 : (proj.vx >= 0 ? 1 : -1);
        proj.vx = launchDir * Math.max(380, Math.abs(proj.vx) * 1.25);
        proj.vy = -Math.max(440, Math.abs(proj.vy) * 1.15 + 220);
        proj.y = mechanism.y - mechanism.height * 0.5 - proj.radius - 4;
        this.emitSound('mechanism_trigger', 0.95);
        this.spawnBurstParticles(mechanism.x, mechanism.y, '#f59e0b', 10, 160, 'spark');
        this.addCallout(mechanism.x, mechanism.y - 26, 'Катапульта!', '#f59e0b');
        return false;
      }

      if (mechanism.id === 'giant_pendulum') {
        if (this.isMechanismDebounced(proj.id, mechanism.instanceId)) {
          continue;
        }
        const dist = Math.hypot(proj.x - mechanism.x, proj.y - mechanism.y);
        if (dist > mechanism.width * 0.55 + proj.radius) {
          continue;
        }
        this.setMechanismDebounce(proj.id, mechanism.instanceId, 0.16);
        const nx = (proj.x - mechanism.x) / Math.max(1, dist);
        const ny = (proj.y - mechanism.y) / Math.max(1, dist);
        const dot = proj.vx * nx + proj.vy * ny;
        proj.vx = (proj.vx - 2 * dot * nx) * 0.85 + nx * 120;
        proj.vy = (proj.vy - 2 * dot * ny) * 0.85 + ny * 120;
        proj.x = mechanism.x + nx * (mechanism.width * 0.55 + proj.radius + 3);
        proj.y = mechanism.y + ny * (mechanism.width * 0.55 + proj.radius + 3);
        this.emitSound('ricochet', 0.9);
        this.spawnBurstParticles(proj.x, proj.y, '#d6d3d1', 10, 150, 'spark');
        return false;
      }

      if (mechanism.id === 'neutral_clockwork_turret') {
        mechanism.ownerTeam = proj.ownerTeam;
        mechanism.controlledRoundsLeft = 2;
        mechanism.hp = Math.max(20, mechanism.hp - Math.round(spec.blockDamage * 0.25));
        this.emitSound('mechanism_trigger', 0.95);
        this.spawnRingParticle(mechanism.x, mechanism.y, 46, '#eab308', 0.5);
        this.addCallout(mechanism.x, mechanism.y - 32, 'Турель захвачена!', '#eab308');
        proj.alive = false;
        return true;
      }

      if (mechanism.id === 'resonator_bell') {
        if (this.isMechanismDebounced(proj.id, mechanism.instanceId)) {
          continue;
        }
        this.setMechanismDebounce(proj.id, mechanism.instanceId, 0.35);
        this.triggerResonatorBell(mechanism, proj.ownerTeam, proj.ownerSlot);
        proj.vx = -proj.vx * 0.65;
        proj.vy = -Math.abs(proj.vy) * 0.5 - 110;
        return false;
      }

      if (mechanism.id === 'powder_barrel') {
        mechanism.hp = 0;
        this.triggerPowderBarrel(mechanism, proj.ownerTeam, proj.ownerSlot, 1);
        proj.alive = false;
        return true;
      }

      if (mechanism.id === 'crumbling_bridge' || mechanism.id === 'dam_sluice' || mechanism.id === 'magnetic_spire') {
        this.damageMechanism(mechanism, spec.blockDamage * proj.damageMultiplier, proj.ownerTeam, proj.ownerSlot, 1);
        if (proj.bouncesLeft > 0 || spec.delivery === 'timed_grenade' || spec.delivery === 'holy_grenade') {
          this.bounceProjectileOffBox(proj, spec, mechanism.x, mechanism.y, mechanism.width, mechanism.height, prevX, prevY);
          return false;
        }
        this.detonateProjectile(proj, spec);
        return true;
      }

      if (mechanism.id === 'portcullis_gate' || mechanism.id === 'moving_shield_wall' || mechanism.id === 'floating_elevator') {
        if (proj.bouncesLeft > 0 || spec.delivery === 'timed_grenade' || spec.delivery === 'holy_grenade') {
          this.bounceProjectileOffBox(proj, spec, mechanism.x, mechanism.y, mechanism.width, mechanism.height, prevX, prevY);
          return false;
        }
        this.detonateProjectile(proj, spec);
        return true;
      }
    }

    return false;
  }

  private triggerPowderBarrel(
    barrel: MechanismInstance,
    ownerTeam: TeamSide,
    ownerSlot: number,
    cascadeDepth: number,
  ): void {
    if (barrel.triggered || cascadeDepth > MAX_CASCADE_DEPTH) {
      return;
    }
    barrel.triggered = true;
    barrel.hp = 0;
    barrel.isActive = false;
    this.addCallout(barrel.x, barrel.y - 26, 'БАБАХ!', '#f97316');
    this.detonateAt({
      x: barrel.x,
      y: barrel.y,
      craterRadius: 56,
      blockDamage: 68,
      kingDamage: 42,
      element: 'blast',
      armorPierceRatio: 0.25,
      hasArmorPierce: false,
      ownerTeam,
      ownerSlot,
      statusEffect: 'burn',
      statusDurationRounds: 1,
      cascadeDepth: cascadeDepth + 1,
    });
  }

  private triggerResonatorBell(bell: MechanismInstance, ownerTeam: TeamSide, ownerSlot: number): void {
    this.emitSound('mechanism_trigger', 1);
    this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 12);
    this.spawnRingParticle(bell.x, bell.y, 95, '#f59e0b', 0.6);
    this.addCallout(bell.x, bell.y - 34, 'Камнепад!', '#f59e0b');
    this.triggerMinesNearPoint(bell.x, bell.y, 260, 1);

    const isFrostBrittle = this.worldRules.includes('frost_brittleness');
    for (const fortress of this.fortresses) {
      let didCrackBlocks = false;
      for (const block of fortress.blocks) {
        if (block.hp <= 0) {
          continue;
        }
        const center = blockWorldCenter(fortress, block.gx, block.gy);
        if (Math.hypot(center.x - bell.x, center.y - bell.y) <= 240) {
          const appliedDamage = applyDamageToBlock(block, 18, 'seismic', false, isFrostBrittle);
          if (appliedDamage > 0) {
            didCrackBlocks = true;
          }
        }
      }
      if (didCrackBlocks) {
        this.onFortressBlocksChanged(fortress);
      }
    }

    const enemy = this.findNearestAliveEnemyFortress(ownerTeam, bell.x);
    const targetX = enemy ? enemy.king.x : this.terrain.width * 0.5;
    for (const offset of [-56, 0, 56]) {
      this.projectiles.push(
        this.createProjectile({
          weaponId: 'siege_trebuchet',
          ownerSlot,
          ownerTeam,
          x: clampNumber(targetX + offset, 40, this.terrain.width - 40),
          y: 16,
          vx: offset * 0.35,
          vy: 195,
          radius: 7,
          fuseLeftSec: null,
          bouncesLeft: 0,
          burrowLeftPx: 0,
          pierceLeft: 0,
          isSubmunition: true,
          damageMultiplier: 0.45,
          radiusMultiplier: 0.65,
          hasArmorPierce: false,
          targetX: null,
          targetY: null,
        }),
      );
    }
  }

  private damageMechanism(
    mechanism: MechanismInstance,
    damage: number,
    ownerTeam: TeamSide,
    ownerSlot: number,
    cascadeDepth: number,
  ): void {
    const spec = getMechanismSpec(mechanism.id);
    if (!spec.destructible || mechanism.hp <= 0) {
      return;
    }
    mechanism.hp = Math.max(0, mechanism.hp - Math.round(damage));
    if (mechanism.hp > 0) {
      return;
    }
    mechanism.isActive = false;

    if (mechanism.id === 'powder_barrel') {
      this.triggerPowderBarrel(mechanism, ownerTeam, ownerSlot, cascadeDepth);
    } else if (mechanism.id === 'crumbling_bridge' && !mechanism.triggered) {
      mechanism.triggered = true;
      this.emitSound('block_stone', 0.95);
      this.addCallout(mechanism.x, mechanism.y - 24, 'Мост рухнул!', '#a68a64');
      for (const offset of [-36, 0, 36]) {
        this.projectiles.push(
          this.createProjectile({
            weaponId: 'iron_cannonball',
            ownerSlot,
            ownerTeam,
            x: mechanism.x + offset,
            y: mechanism.y + 12,
            vx: offset * 0.8,
            vy: 85,
            radius: 5,
            fuseLeftSec: null,
            bouncesLeft: 0,
            burrowLeftPx: 0,
            pierceLeft: 0,
            isSubmunition: true,
            damageMultiplier: 0.65,
            radiusMultiplier: 0.7,
            hasArmorPierce: false,
            targetX: null,
            targetY: null,
          }),
        );
      }
    } else if (mechanism.id === 'dam_sluice' && !mechanism.triggered) {
      mechanism.triggered = true;
      this.terrain.raiseWater(42);
      this.emitSound('splash', 1);
      this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 14);
      this.addCallout(mechanism.x, mechanism.y - 34, 'Прорыв плотины!', '#0284c7');
      this.spawnBurstParticles(mechanism.x, mechanism.y, '#38bdf8', 24, 240, 'splash');
      for (const fortress of this.fortresses) {
        let changed = false;
        for (const block of fortress.blocks) {
          if (block.hp <= 0) {
            continue;
          }
          if (block.gy >= fortress.gridRows - 2) {
            const applied = applyDamageToBlock(
              block,
              32,
              'blast',
              false,
              this.worldRules.includes('frost_brittleness'),
            );
            if (applied > 0) {
              changed = true;
              const center = blockWorldCenter(fortress, block.gx, block.gy);
              this.spawnBurstParticles(center.x, center.y, '#38bdf8', 4, 110, 'splash');
            }
          }
        }
        if (changed) {
          this.onFortressBlocksChanged(fortress);
        }
      }
    } else if (mechanism.id === 'crystal_prism' || mechanism.id === 'magnetic_spire') {
      this.emitSound('block_metal', 0.85);
      this.spawnBurstParticles(mechanism.x, mechanism.y, spec.accentColor, 14, 170, 'spark');
    }
  }

  private checkKingDirectHit(proj: ProjectileEntity, spec: WeaponSpec): boolean {
    for (const fortress of this.fortresses) {
      if (!fortress.king.isAlive) {
        continue;
      }
      if (
        proj.ownerSlot >= 0
        && fortress.team === proj.ownerTeam
        && proj.ageSec < 0.25
        && spec.delivery !== 'ally_repair'
      ) {
        continue;
      }
      const dist = Math.hypot(proj.x - fortress.king.x, proj.y - fortress.king.y);
      if (dist <= 16 + proj.radius) {
        this.detonateProjectile(proj, spec);
        return true;
      }
    }
    return false;
  }

  private findBlockAtPoint(
    x: number,
    y: number,
    ignoreFortressId?: number,
  ): { fortress: FortressState; block: CastleBlock } | null {
    for (const fortress of this.fortresses) {
      if (ignoreFortressId !== undefined && fortress.id === ignoreFortressId) {
        continue;
      }
      const coords = worldToBlockGrid(fortress, x, y);
      if (!coords) {
        continue;
      }
      for (const block of fortress.blocks) {
        if (block.hp > 0 && block.gx === coords.gx && block.gy === coords.gy) {
          return { fortress, block };
        }
      }
    }
    return null;
  }

  private checkBlockAndTerrainCollision(
    proj: ProjectileEntity,
    spec: WeaponSpec,
    prevX: number,
    prevY: number,
  ): boolean {
    const shooterFortressId = this.players.find(
      (player) => player.slotIndex === proj.ownerSlot,
    )?.fortressId;
    const ignoreOwnId = proj.ageSec < OWN_FORTRESS_GRACE_SEC ? shooterFortressId : undefined;

    const blockHit = this.findBlockAtPoint(proj.x, proj.y, ignoreOwnId);
    const terrainHit = this.terrain.isSolid(proj.x, proj.y);
    const isAlreadyBurrowing = this.burrowingIds.has(proj.id);

    if (!blockHit && !terrainHit && !isAlreadyBurrowing) {
      return false;
    }

    if (blockHit && spec.delivery !== 'ally_repair') {
      const fSpec = getFortificationSpec(blockHit.block.fortificationId);
      const isReflectiveActive = fSpec.isReflective
        && blockHit.block.empRounds === 0
        && blockHit.block.freezeRounds === 0
        && !proj.hasArmorPierce
        && spec.armorPierceRatio < 0.75;
      const priorRoofHits = this.ricochetRoofHitsByProj.get(proj.id) ?? 0;

      if (isReflectiveActive && priorRoofHits < 2 && proj.vy > -60 && Math.abs(proj.vx) > Math.abs(proj.vy) * 0.35) {
        this.ricochetRoofHitsByProj.set(proj.id, priorRoofHits + 1);
        const rect = blockWorldRect(blockHit.fortress, blockHit.block.gx, blockHit.block.gy);
        proj.y = rect.y - proj.radius - 2;
        proj.vy = -Math.max(160, Math.abs(proj.vy) * 0.78);
        proj.vx *= 0.92;
        this.emitSound('ricochet', 0.85);
        this.spawnBurstParticles(proj.x, proj.y, '#93c5fd', 8, 130, 'spark');
        applyDamageToBlock(
          blockHit.block,
          Math.round(spec.blockDamage * 0.2),
          spec.element,
          false,
          this.worldRules.includes('frost_brittleness'),
        );
        if (blockHit.block.hp <= 0) {
          this.onFortressBlocksChanged(blockHit.fortress);
        }
        return false;
      }
    }

    if (
      blockHit
      && proj.pierceLeft > 0
      && spec.delivery !== 'ally_repair'
      && this.lastPiercedBlockByProj.get(proj.id) !== blockHit.block.id
    ) {
      this.lastPiercedBlockByProj.set(proj.id, blockHit.block.id);
      proj.pierceLeft -= 1;
      const pierceDmg = spec.blockDamage * proj.damageMultiplier;
      applyDamageToBlock(
        blockHit.block,
        pierceDmg,
        spec.element,
        proj.hasArmorPierce || spec.armorPierceRatio >= 0.5,
        this.worldRules.includes('frost_brittleness'),
      );
      if (spec.id === 'frost_spear') {
        blockHit.block.freezeRounds = Math.max(blockHit.block.freezeRounds, 3);
      } else if (spec.id === 'thermite_lance') {
        blockHit.block.burnRounds = Math.max(blockHit.block.burnRounds, 3);
      }
      this.playBlockMaterialSound(blockHit.block.fortificationId);
      this.spawnBurstParticles(proj.x, proj.y, spec.accentColor, 8, 150, 'spark');
      if (blockHit.block.hp <= 0) {
        this.onFortressBlocksChanged(blockHit.fortress);
      }
      if (spec.id === 'thermite_lance') {
        proj.vx *= 0.15;
        proj.vy = Math.max(240, Math.abs(proj.vy));
      } else {
        proj.vx *= 0.86;
        proj.vy *= 0.86;
      }
      return false;
    }

    if (proj.burrowLeftPx > 0) {
      this.burrowingIds.add(proj.id);
      if (spec.id === 'thermite_lance') {
        proj.vx = 0;
        proj.vy = 260;
      } else {
        const speed = Math.hypot(proj.vx, proj.vy);
        if (speed > 260) {
          const ratio = 240 / speed;
          proj.vx *= ratio;
          proj.vy *= ratio;
        }
      }
      const stepBurrow = Math.max(2, Math.hypot(proj.x - prevX, proj.y - prevY));
      proj.burrowLeftPx -= stepBurrow;
      const carveEndX = prevX + (proj.x - prevX) * 0.25;
      const carveEndY = prevY + (proj.y - prevY) * 0.25;
      this.terrain.carveTunnel(prevX, prevY, carveEndX, carveEndY, spec.id === 'thermite_lance' ? 6 : 7);
      if (blockHit) {
        applyDamageToBlock(
          blockHit.block,
          Math.max(12, Math.round(spec.blockDamage * 0.22 * proj.damageMultiplier)),
          spec.element,
          true,
          this.worldRules.includes('frost_brittleness'),
        );
        if (spec.id === 'thermite_lance') {
          blockHit.block.burnRounds = Math.max(blockHit.block.burnRounds, 3);
        }
        if (blockHit.block.hp <= 0) {
          this.onFortressBlocksChanged(blockHit.fortress);
        }
      }
      this.spawnBurstParticles(proj.x, proj.y, spec.accentColor, 2, 70, 'debris');
      const nearWaterWhileMining = spec.delivery === 'underground_mine' && proj.y >= this.terrain.waterLevelY - 14;
      if (proj.burrowLeftPx <= 0 || nearWaterWhileMining) {
        this.burrowingIds.delete(proj.id);
        if (spec.delivery === 'underground_mine') {
          this.plantUndergroundMine(proj, spec);
          proj.alive = false;
          return true;
        }
        this.detonateProjectile(proj, spec);
        return true;
      }
      return false;
    }

    const isTimedFuse = spec.delivery === 'timed_grenade' || spec.delivery === 'holy_grenade';
    if (isTimedFuse || proj.bouncesLeft > 0) {
      if (blockHit) {
        const rect = blockWorldRect(blockHit.fortress, blockHit.block.gx, blockHit.block.gy);
        this.bounceProjectileOffBox(
          proj,
          spec,
          rect.x + rect.width * 0.5,
          rect.y + rect.height * 0.5,
          rect.width,
          rect.height,
          prevX,
          prevY,
        );
      } else {
        this.bounceProjectileOffTerrain(proj, spec, prevX, prevY);
      }
      if (!isTimedFuse) {
        proj.bouncesLeft -= 1;
        proj.bounceCountDone += 1;
        if (spec.id === 'ricochet_disc') {
          proj.damageMultiplier *= 1.2;
        }
      }
      return false;
    }

    this.detonateProjectile(proj, spec);
    return true;
  }

  private bounceProjectileOffBox(
    proj: ProjectileEntity,
    spec: WeaponSpec,
    boxCenterX: number,
    boxCenterY: number,
    boxWidth: number,
    boxHeight: number,
    prevX: number,
    prevY: number,
  ): void {
    const dx = (prevX - boxCenterX) / Math.max(1, boxWidth * 0.5);
    const dy = (prevY - boxCenterY) / Math.max(1, boxHeight * 0.5);
    const restitution = spec.id === 'ricochet_disc' ? 0.88 : spec.delivery === 'banana_cluster' ? 0.72 : 0.56;
    if (Math.abs(dx) > Math.abs(dy)) {
      proj.vx = -proj.vx * restitution;
      proj.vy *= 0.86;
      proj.x = prevX + Math.sign(proj.vx || 1) * 2;
      proj.y = prevY;
    } else {
      proj.vy = -proj.vy * restitution;
      proj.vx *= 0.82;
      proj.x = prevX;
      proj.y = prevY + Math.sign(proj.vy || -1) * 2;
    }
    this.emitSound('ricochet', 0.65);
    this.spawnBurstParticles(proj.x, proj.y, spec.trailColor, 5, 90, 'spark');
  }

  private bounceProjectileOffTerrain(
    proj: ProjectileEntity,
    spec: WeaponSpec,
    prevX: number,
    prevY: number,
  ): void {
    let normalX = 0;
    let normalY = 0;
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        if (dx === 0 && dy === 0) {
          continue;
        }
        if (this.terrain.isSolid(proj.x + dx, proj.y + dy)) {
          normalX -= dx;
          normalY -= dy;
        }
      }
    }
    const normalLen = Math.hypot(normalX, normalY);
    if (normalLen < 0.01) {
      normalX = 0;
      normalY = -1;
    } else {
      normalX /= normalLen;
      normalY /= normalLen;
    }

    const restitution = spec.id === 'ricochet_disc'
      ? 0.88
      : spec.id === 'skipping_bomb'
        ? 0.76
        : spec.delivery === 'banana_cluster'
          ? 0.74
          : 0.52;
    const dot = proj.vx * normalX + proj.vy * normalY;
    if (dot < 0) {
      proj.vx = (proj.vx - (1 + restitution) * dot * normalX) * 0.9;
      proj.vy = (proj.vy - (1 + restitution) * dot * normalY) * 0.9;
    } else {
      proj.vy = -Math.abs(proj.vy) * restitution;
    }
    proj.x = prevX + normalX * 3;
    proj.y = prevY + normalY * 3;
    this.emitSound('ricochet', 0.6);
  }

  private plantUndergroundMine(proj: ProjectileEntity, spec: WeaponSpec): void {
    this.mines.push({
      id: this.nextEntityId++,
      ownerTeam: proj.ownerTeam,
      x: proj.x,
      y: proj.y,
      vx: 0,
      vy: 0,
      radius: 10,
      damage: Math.round(spec.blockDamage * proj.damageMultiplier),
      craterRadius: Math.round(spec.craterRadius * proj.radiusMultiplier),
      roundsUntilDetonate: 2,
      isUnderground: true,
      armed: true,
      alive: true,
    });
    this.emitSound('mechanism_trigger', 0.8);
    this.spawnRingParticle(proj.x, proj.y, 26, '#c2410c', 0.45);
    this.addCallout(proj.x, proj.y - 24, 'Сейсмомина (2 хода)', '#f97316');
  }

  private deployMineRainFromProjectile(proj: ProjectileEntity, spec: WeaponSpec): void {
    this.mineRainSplitIds.add(proj.id);
    const mineCount = Math.max(4, spec.submunitionCount);
    for (let index = 0; index < mineCount; index += 1) {
      const ratio = mineCount === 1 ? 0 : index / (mineCount - 1) - 0.5;
      this.mines.push({
        id: this.nextEntityId++,
        ownerTeam: proj.ownerTeam,
        x: proj.x + ratio * 24,
        y: proj.y,
        vx: proj.vx * 0.55 + ratio * 155,
        vy: Math.max(40, proj.vy * 0.5),
        radius: 7,
        damage: Math.round(spec.submunitionDamage * proj.damageMultiplier),
        craterRadius: Math.round(spec.submunitionRadius * proj.radiusMultiplier),
        roundsUntilDetonate: null,
        isUnderground: false,
        armed: false,
        alive: true,
      });
    }
    this.emitSound('mechanism_trigger', 0.75);
    this.spawnBurstParticles(proj.x, proj.y, '#fda4af', 10, 120, 'spark');
    this.addCallout(proj.x, proj.y - 24, 'Минный дождь!', '#f43f5e');
  }

  private detonateProjectile(proj: ProjectileEntity, spec: WeaponSpec): void {
    if (!proj.alive) {
      return;
    }
    proj.alive = false;
    this.lastFocusPoint = { x: proj.x, y: proj.y };

    if (spec.delivery === 'ally_repair') {
      this.executeAllyRepairImpact(proj, spec);
      return;
    }

    if (spec.id === 'smoke_curtain') {
      this.executeSmokeCurtainImpact(proj, spec);
      return;
    }

    if (spec.delivery === 'mine_rain' && !proj.isSubmunition && !this.mineRainSplitIds.has(proj.id)) {
      this.deployMineRainFromProjectile(proj, spec);
    }

    const baseBlockDmg = proj.isSubmunition && spec.submunitionDamage > 0
      ? spec.submunitionDamage
      : spec.blockDamage;
    const baseKingDmg = proj.isSubmunition && spec.submunitionDamage > 0
      ? Math.round(spec.submunitionDamage * 0.65)
      : spec.kingDamage;
    const baseRadius = proj.isSubmunition && spec.submunitionRadius > 0
      ? spec.submunitionRadius
      : spec.craterRadius;

    const hammerMultiplier = spec.id === 'battering_hammer' ? 1.6 : 1;
    const effectiveElement: DamageElement = proj.isIgnitedByBrazier && spec.element === 'physical'
      ? 'fire'
      : spec.element;
    const effectiveStatus = proj.isIgnitedByBrazier && spec.statusEffect === null
      ? 'burn'
      : spec.statusEffect;
    const effectiveStatusRounds = spec.id === 'frost_spear'
      ? Math.max(3, spec.statusDurationRounds)
      : proj.isIgnitedByBrazier && spec.statusEffect === null
        ? 2
        : spec.statusDurationRounds;

    this.detonateAt({
      x: proj.x,
      y: proj.y,
      craterRadius: baseRadius * proj.radiusMultiplier,
      blockDamage: baseBlockDmg * proj.damageMultiplier * hammerMultiplier,
      kingDamage: baseKingDmg * proj.damageMultiplier,
      element: effectiveElement,
      armorPierceRatio: spec.armorPierceRatio,
      hasArmorPierce: proj.hasArmorPierce || spec.armorPierceRatio >= 0.75,
      ownerTeam: proj.ownerTeam,
      ownerSlot: proj.ownerSlot,
      statusEffect: effectiveStatus,
      statusDurationRounds: effectiveStatusRounds,
      weaponId: spec.id,
      knockbackScale: spec.id === 'siege_trebuchet' ? 1.8 : spec.id === 'wind_tornado' ? 2.2 : 1,
    });

    if (spec.id === 'wind_tornado') {
      this.executeWindTornadoEffect(proj);
    }

    if (spec.delivery === 'harpoon') {
      this.executeHarpoonStripEffect(proj);
    }

    if (spec.delivery === 'emp_pulse') {
      this.executeEmpPulseEffect(proj.x, proj.y, 160, 2);
    }

    if (spec.delivery === 'chain_lightning' && !proj.isSubmunition) {
      this.executeChainLightningEffect(proj, spec);
    }

    if (spec.delivery === 'gravity_orb' && !proj.isSubmunition) {
      this.hazardZones.push({
        id: this.nextEntityId++,
        kind: 'gravity_well',
        x: proj.x,
        y: proj.y,
        radius: 135,
        roundsLeft: Math.max(3, spec.statusDurationRounds),
        damagePerRound: 18,
      });
      this.spawnRingParticle(proj.x, proj.y, 135, '#8b5cf6', 0.65);
      this.addCallout(proj.x, proj.y - 30, 'Гравиворонка!', '#8b5cf6');
    }

    if (spec.delivery === 'seismic_wave' && !proj.isSubmunition) {
      this.executeSeismicShockwave(proj, spec);
    }

    if (
      (spec.id === 'burning_pitch' || spec.id === 'fire_keg' || spec.id === 'acid_vat')
      && (!proj.isSubmunition || spec.id === 'burning_pitch')
    ) {
      this.hazardZones.push({
        id: this.nextEntityId++,
        kind: spec.id === 'acid_vat' ? 'acid' : 'fire',
        x: proj.x,
        y: proj.y,
        radius: spec.id === 'acid_vat' ? 68 : 54,
        roundsLeft: Math.max(2, spec.statusDurationRounds),
        damagePerRound: spec.id === 'acid_vat' ? 16 : 14,
      });
    }

    if (!proj.isSubmunition && (
      spec.delivery === 'cluster_impact'
      || spec.delivery === 'banana_cluster'
      || spec.delivery === 'leviathan'
    )) {
      this.spawnSubmunitions(proj, spec);
    }
  }

  private spawnSubmunitions(proj: ProjectileEntity, spec: WeaponSpec): void {
    const subCount = Math.max(3, spec.submunitionCount);
    const isBanana = spec.delivery === 'banana_cluster';
    const isLeviathan = spec.delivery === 'leviathan';

    for (let index = 0; index < subCount; index += 1) {
      const ratio = subCount === 1 ? 0 : index / (subCount - 1) - 0.5;
      const spreadVx = ratio * (isBanana ? 360 : isLeviathan ? 290 : 240);
      const launchVy = isBanana
        ? -this.rng.nextRange(270, 410)
        : isLeviathan
          ? -this.rng.nextRange(220, 340)
          : -this.rng.nextRange(170, 290);

      this.projectiles.push(
        this.createProjectile({
          weaponId: spec.id,
          ownerSlot: proj.ownerSlot,
          ownerTeam: proj.ownerTeam,
          x: proj.x + ratio * 10,
          y: proj.y - 6,
          vx: spreadVx,
          vy: launchVy,
          radius: isBanana || isLeviathan ? 6 : 4,
          fuseLeftSec: null,
          bouncesLeft: isBanana ? 2 : 0,
          burrowLeftPx: 0,
          pierceLeft: 0,
          isSubmunition: true,
          damageMultiplier: proj.damageMultiplier,
          radiusMultiplier: proj.radiusMultiplier,
          hasArmorPierce: proj.hasArmorPierce,
          targetX: null,
          targetY: null,
          prismSplitDone: true,
        }),
      );
    }
  }

  private executeAllyRepairImpact(proj: ProjectileEntity, spec: WeaponSpec): void {
    const healRadius = spec.craterRadius * proj.radiusMultiplier;
    this.spawnRingParticle(proj.x, proj.y, healRadius, '#10b981', 0.45);
    this.spawnBurstParticles(proj.x, proj.y, '#6ee7b7', 12, 130, 'spark');
    this.emitSound('bonus_pickup', 0.65);

    for (const fortress of this.fortresses) {
      if (fortress.team !== proj.ownerTeam || !fortress.king.isAlive) {
        continue;
      }
      for (const block of fortress.blocks) {
        if (block.hp <= 0) {
          continue;
        }
        const center = blockWorldCenter(fortress, block.gx, block.gy);
        if (Math.hypot(center.x - proj.x, center.y - proj.y) <= healRadius) {
          block.hp = Math.min(block.maxHp, block.hp + Math.round(spec.blockDamage * proj.damageMultiplier));
          block.burnRounds = 0;
          block.acidRounds = 0;
        }
      }
      if (Math.hypot(fortress.king.x - proj.x, fortress.king.y - proj.y) <= healRadius + 18) {
        const healKing = Math.round(spec.kingDamage * proj.damageMultiplier);
        fortress.king.hp = Math.min(fortress.king.maxHp, fortress.king.hp + healKing);
        this.addCallout(fortress.king.x, fortress.king.y - 32, `+${healKing} HP`, '#10b981');
      }
    }
  }

  private executeSmokeCurtainImpact(proj: ProjectileEntity, spec: WeaponSpec): void {
    const smokeRadius = spec.craterRadius * proj.radiusMultiplier + 90;
    this.spawnBurstParticles(proj.x, proj.y, '#d1d5db', 24, 150, 'smoke');
    this.spawnRingParticle(proj.x, proj.y, spec.craterRadius, '#9ca3af', 0.6);
    this.emitSound('explosion_small', 0.6);

    for (const fortress of this.fortresses) {
      const centerX = fortress.originX + (fortress.gridCols * fortress.cellSize) / 2;
      const centerY = fortress.originY + (fortress.gridRows * fortress.cellSize) / 2;
      if (Math.hypot(centerX - proj.x, centerY - proj.y) <= smokeRadius) {
        fortress.smokeRounds = Math.max(fortress.smokeRounds, Math.max(2, spec.statusDurationRounds));
        this.addCallout(centerX, fortress.originY - 12, 'Дымовая завеса!', '#9ca3af');
      }
    }
  }

  private executeWindTornadoEffect(proj: ProjectileEntity): void {
    const vortexRadius = 145 * proj.radiusMultiplier;
    this.spawnRingParticle(proj.x, proj.y, vortexRadius, '#67e8f9', 0.55);
    this.addCallout(proj.x, proj.y - 34, 'Смерч!', '#67e8f9');

    for (const mine of this.mines) {
      if (!mine.alive || mine.isUnderground) {
        continue;
      }
      const dx = mine.x - proj.x;
      const dy = mine.y - proj.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= vortexRadius) {
        mine.armed = false;
        mine.vx = (dx >= 0 ? 1 : -1) * 320;
        mine.vy = -340;
      }
    }

    for (const fortress of this.fortresses) {
      let changed = false;
      for (const block of fortress.blocks) {
        if (block.hp <= 0) {
          continue;
        }
        const center = blockWorldCenter(fortress, block.gx, block.gy);
        const dist = Math.hypot(center.x - proj.x, center.y - proj.y);
        if (dist <= vortexRadius && (block.fortificationId === 'wood_wall' || block.hp <= 45)) {
          applyDamageToBlock(
            block,
            42,
            'physical',
            false,
            this.worldRules.includes('frost_brittleness'),
          );
          changed = true;
        }
      }
      if (changed) {
        this.onFortressBlocksChanged(fortress);
      }
    }
  }

  private executeHarpoonStripEffect(proj: ProjectileEntity): void {
    for (const mechanism of this.mechanisms) {
      if (!mechanism.isActive) {
        continue;
      }
      if (Math.hypot(mechanism.x - proj.x, mechanism.y - proj.y) <= 85) {
        mechanism.disabledRounds = Math.max(mechanism.disabledRounds, 2);
        this.addCallout(mechanism.x, mechanism.y - 24, 'Сорвано!', '#06b6d4');
      }
    }

    const isFrostBrittle = this.worldRules.includes('frost_brittleness');

    for (const fortress of this.fortresses) {
      if (fortress.team === proj.ownerTeam) {
        continue;
      }
      let nearestBlock: CastleBlock | null = null;
      let nearestBlockDist = 46;

      for (const block of fortress.blocks) {
        if (block.hp <= 0) {
          continue;
        }
        const center = blockWorldCenter(fortress, block.gx, block.gy);
        const dist = Math.hypot(center.x - proj.x, center.y - proj.y);
        if (dist < nearestBlockDist) {
          nearestBlockDist = dist;
          nearestBlock = block;
        }
        if (block.runeShieldReady && dist <= 75) {
          block.runeShieldReady = false;
          block.runeRechargeLeft = 3;
          this.addCallout(center.x, center.y - 18, 'Щит сорван!', '#06b6d4');
        }
      }

      if (nearestBlock && nearestBlock.hp > 0) {
        const center = blockWorldCenter(fortress, nearestBlock.gx, nearestBlock.gy);
        applyDamageToBlock(nearestBlock, 52, 'pierce', true, isFrostBrittle);
        this.addCallout(center.x, center.y - 18, 'Вырвано!', '#06b6d4');
        if (nearestBlock.hp <= 0) {
          this.onFortressBlocksChanged(fortress);
        }
      }

      if (fortress.king.isAlive && fortress.king.aegisShield > 0) {
        if (Math.hypot(fortress.king.x - proj.x, fortress.king.y - proj.y) <= 95) {
          fortress.king.aegisShield = 0;
          fortress.king.aegisRoundsLeft = 0;
          fortress.king.mood = 'alert';
          this.addCallout(fortress.king.x, fortress.king.y - 34, 'Эгида сорвана!', '#06b6d4');
        }
      }
    }
  }

  private executeEmpPulseEffect(cx: number, cy: number, radius: number, durationRounds: number): void {
    this.spawnRingParticle(cx, cy, radius, '#6366f1', 0.6);
    this.emitSound('energy_fire', 0.95);
    this.addCallout(cx, cy - 30, 'ЭМИ!', '#818cf8');

    for (const mechanism of this.mechanisms) {
      if (Math.hypot(mechanism.x - cx, mechanism.y - cy) <= radius) {
        mechanism.disabledRounds = Math.max(mechanism.disabledRounds, durationRounds);
      }
    }

    for (const fortress of this.fortresses) {
      for (const block of fortress.blocks) {
        if (block.hp <= 0) {
          continue;
        }
        const center = blockWorldCenter(fortress, block.gx, block.gy);
        if (Math.hypot(center.x - cx, center.y - cy) <= radius) {
          block.empRounds = Math.max(block.empRounds, durationRounds);
          if (block.runeShieldReady) {
            block.runeShieldReady = false;
            block.runeRechargeLeft = Math.max(block.runeRechargeLeft, durationRounds);
          }
        }
      }
    }
  }

  private executeChainLightningEffect(proj: ProjectileEntity, spec: WeaponSpec): void {
    const visitedKeys = new Set<string>();
    let currentX = proj.x;
    let currentY = proj.y;
    const maxJumps = Math.max(4, spec.submunitionCount);

    for (let jump = 0; jump < maxJumps; jump += 1) {
      let bestTarget: {
        key: string;
        x: number;
        y: number;
        dist: number;
        fortress?: FortressState;
        block?: CastleBlock;
        mechanism?: MechanismInstance;
      } | null = null;

      for (const fortress of this.fortresses) {
        for (const block of fortress.blocks) {
          if (block.hp <= 0) {
            continue;
          }
          if (!getFortificationSpec(block.fortificationId).isMetallic) {
            continue;
          }
          const key = `block:${block.id}`;
          if (visitedKeys.has(key)) {
            continue;
          }
          const center = blockWorldCenter(fortress, block.gx, block.gy);
          const dist = Math.hypot(center.x - currentX, center.y - currentY);
          if (dist <= 160 && (!bestTarget || dist < bestTarget.dist)) {
            bestTarget = { key, x: center.x, y: center.y, dist, fortress, block };
          }
        }
      }

      for (const mechanism of this.mechanisms) {
        if (!mechanism.isActive) {
          continue;
        }
        const key = `mech:${mechanism.instanceId}`;
        if (visitedKeys.has(key)) {
          continue;
        }
        const dist = Math.hypot(mechanism.x - currentX, mechanism.y - currentY);
        if (dist <= 160 && (!bestTarget || dist < bestTarget.dist)) {
          bestTarget = { key, x: mechanism.x, y: mechanism.y, dist, mechanism };
        }
      }

      if (!bestTarget) {
        break;
      }

      visitedKeys.add(bestTarget.key);
      this.spawnBeamParticle(currentX, currentY, bestTarget.x, bestTarget.y, '#60a5fa', 4, 0.45);
      this.spawnBurstParticles(bestTarget.x, bestTarget.y, '#93c5fd', 7, 130, 'spark');

      if (bestTarget.block && bestTarget.fortress) {
        applyDamageToBlock(
          bestTarget.block,
          Math.round(spec.submunitionDamage * proj.damageMultiplier),
          'electric',
          true,
          this.worldRules.includes('frost_brittleness'),
        );
        bestTarget.block.empRounds = Math.max(bestTarget.block.empRounds, 1);
        if (bestTarget.block.hp <= 0) {
          this.onFortressBlocksChanged(bestTarget.fortress);
        }
      } else if (bestTarget.mechanism) {
        bestTarget.mechanism.disabledRounds = Math.max(bestTarget.mechanism.disabledRounds, 1);
        this.damageMechanism(
          bestTarget.mechanism,
          Math.round(spec.submunitionDamage * proj.damageMultiplier),
          proj.ownerTeam,
          proj.ownerSlot,
          1,
        );
      }

      currentX = bestTarget.x;
      currentY = bestTarget.y;
    }
  }

  private executeSeismicShockwave(proj: ProjectileEntity, spec: WeaponSpec): void {
    this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 18);
    this.spawnRingParticle(proj.x, proj.y, 220, '#b45309', 0.6);
    this.addCallout(proj.x, proj.y - 34, 'Сейсмическая волна!', '#d97706');

    for (const fortress of this.fortresses) {
      let damagedAny = false;
      for (const block of fortress.blocks) {
        if (block.hp <= 0 || block.gy < fortress.gridRows - 2) {
          continue;
        }
        const center = blockWorldCenter(fortress, block.gx, block.gy);
        const dist = Math.hypot(center.x - proj.x, center.y - proj.y);
        if (dist <= 245) {
          const falloff = 1 - (dist / 245) * 0.55;
          applyDamageToBlock(
            block,
            Math.round(spec.blockDamage * 0.65 * falloff * proj.damageMultiplier),
            'seismic',
            true,
            this.worldRules.includes('frost_brittleness'),
          );
          damagedAny = true;
        }
      }
      if (damagedAny) {
        this.onFortressBlocksChanged(fortress);
      }
    }
  }

  private detonateAt(options: ExplosionOptions): void {
    const cascadeDepth = options.cascadeDepth ?? 0;
    if (cascadeDepth > MAX_CASCADE_DEPTH) {
      return;
    }

    const radius = Math.max(8, options.craterRadius);
    const isLargeBlast = radius >= 48;
    this.emitSound(isLargeBlast ? 'explosion_large' : 'explosion_small', isLargeBlast ? 1 : 0.8);
    this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, clampNumber(radius * 0.24, 3, 20));

    const ringColor = options.element === 'ice'
      ? '#38bdf8'
      : options.element === 'acid'
        ? '#84cc16'
        : options.element === 'electric'
          ? '#60a5fa'
          : options.element === 'holy'
            ? '#facc15'
            : '#fb923c';
    this.spawnRingParticle(options.x, options.y, radius * 1.15, ringColor, isLargeBlast ? 0.48 : 0.34);
    this.spawnBurstParticles(options.x, options.y, ringColor, isLargeBlast ? 20 : 12, isLargeBlast ? 250 : 170, 'spark');
    this.spawnBurstParticles(options.x, options.y, '#64748b', isLargeBlast ? 10 : 6, 110, 'smoke');

    if (!options.skipTerrainCarve) {
      this.terrain.carveCrater(
        options.x,
        options.y,
        radius,
        options.hasArmorPierce || options.armorPierceRatio >= 0.5,
      );
    }

    const isFrostBrittleRule = this.worldRules.includes('frost_brittleness');
    let soundMaterial: FortificationId | null = null;

    for (const fortress of this.fortresses) {
      this.revealFortressCellsInRadius(fortress, options.x, options.y, radius + 90);
      let fortressDamaged = false;
      const decoyExplosions: Array<{ x: number; y: number }> = [];

      for (const block of fortress.blocks) {
        if (block.hp <= 0) {
          continue;
        }
        const center = blockWorldCenter(fortress, block.gx, block.gy);
        const dist = Math.hypot(center.x - options.x, center.y - options.y);
        if (dist > radius + fortress.cellSize * 0.65) {
          continue;
        }

        const falloff = clampNumber(1 - (dist / (radius + fortress.cellSize)) * 0.72, 0.25, 1);
        const rawBlockDamage = Math.round(options.blockDamage * falloff);
        const hpBefore = block.hp;
        const applied = applyDamageToBlock(
          block,
          rawBlockDamage,
          options.element,
          options.hasArmorPierce || options.armorPierceRatio >= 0.65,
          isFrostBrittleRule,
        );
        if (applied > 0) {
          fortressDamaged = true;
          soundMaterial = block.fortificationId;
        }

        if (options.statusEffect === 'burn') {
          block.burnRounds = Math.max(block.burnRounds, options.statusDurationRounds);
        } else if (options.statusEffect === 'acid') {
          block.acidRounds = Math.max(block.acidRounds, options.statusDurationRounds);
        } else if (options.statusEffect === 'freeze') {
          block.freezeRounds = Math.max(block.freezeRounds, Math.max(3, options.statusDurationRounds));
        } else if (options.statusEffect === 'emp') {
          block.empRounds = Math.max(block.empRounds, options.statusDurationRounds);
        }

        if (hpBefore > 0 && block.hp <= 0) {
          const fSpec = getFortificationSpec(block.fortificationId);
          this.spawnBurstParticles(center.x, center.y, fSpec.fillColor, 5, 140, 'debris');
          if (fSpec.isDecoyKing) {
            decoyExplosions.push(center);
          }
        }
      }

      if (fortress.king.isAlive) {
        const kingDist = Math.hypot(fortress.king.x - options.x, fortress.king.y - options.y);
        if (kingDist <= radius + 24 && options.kingDamage > 0) {
          const falloff = clampNumber(1 - (kingDist / (radius + 32)) * 0.68, 0.28, 1);
          const rawKingDamage = Math.round(options.kingDamage * falloff);
          this.applyDamageToKing(fortress, rawKingDamage, options.x, options.y, options.knockbackScale ?? 1);
        }
      }

      const fortressCenterX = fortress.originX + (fortress.gridCols * fortress.cellSize) / 2;
      if (fortressDamaged || Math.abs(fortressCenterX - options.x) <= fortress.gridCols * fortress.cellSize) {
        this.onFortressBlocksChanged(fortress);
      }

      for (const decoyPoint of decoyExplosions) {
        this.addCallout(decoyPoint.x, decoyPoint.y - 24, 'Ложный трон!', '#eab308');
        this.detonateAt({
          x: decoyPoint.x,
          y: decoyPoint.y,
          craterRadius: 44,
          blockDamage: 32,
          kingDamage: 0,
          element: 'blast',
          armorPierceRatio: 0.2,
          hasArmorPierce: false,
          ownerTeam: fortress.team,
          ownerSlot: options.ownerSlot,
          statusEffect: null,
          statusDurationRounds: 0,
          cascadeDepth: cascadeDepth + 1,
        });
      }
    }

    if (soundMaterial) {
      this.playBlockMaterialSound(soundMaterial);
    }

    for (const mechanism of this.mechanisms) {
      if (!mechanism.isActive) {
        continue;
      }
      const dist = Math.hypot(mechanism.x - options.x, mechanism.y - options.y);
      if (dist <= radius + Math.max(mechanism.width, mechanism.height) * 0.5) {
        if (mechanism.id === 'powder_barrel') {
          this.triggerPowderBarrel(mechanism, options.ownerTeam, options.ownerSlot, cascadeDepth + 1);
        } else {
          this.damageMechanism(
            mechanism,
            options.blockDamage * 0.85,
            options.ownerTeam,
            options.ownerSlot,
            cascadeDepth + 1,
          );
        }
      }
    }

    this.triggerMinesNearPoint(options.x, options.y, radius + 24, cascadeDepth + 1);
  }

  private triggerMinesNearPoint(cx: number, cy: number, radius: number, cascadeDepth = 1): void {
    if (cascadeDepth > MAX_CASCADE_DEPTH) {
      return;
    }
    for (const mine of this.mines) {
      if (!mine.alive || !mine.armed || mine.isUnderground) {
        continue;
      }
      if (Math.hypot(mine.x - cx, mine.y - cy) <= radius) {
        mine.alive = false;
        this.detonateAt({
          x: mine.x,
          y: mine.y,
          craterRadius: mine.craterRadius,
          blockDamage: mine.damage,
          kingDamage: Math.round(mine.damage * 0.6),
          element: 'blast',
          armorPierceRatio: 0.25,
          hasArmorPierce: false,
          ownerTeam: mine.ownerTeam,
          ownerSlot: this.activeSlotIndex,
          statusEffect: null,
          statusDurationRounds: 0,
          cascadeDepth: cascadeDepth + 1,
        });
      }
    }
  }

  private applyDamageToKing(
    fortress: FortressState,
    rawDamage: number,
    sourceX: number,
    sourceY: number,
    knockbackScale: number,
  ): void {
    const king = fortress.king;
    if (!king.isAlive || rawDamage <= 0) {
      return;
    }

    let remaining = rawDamage;
    if (king.aegisShield > 0) {
      const absorbed = Math.min(king.aegisShield, remaining);
      king.aegisShield -= absorbed;
      remaining -= absorbed;
      if (absorbed > 0) {
        this.spawnRingParticle(king.x, king.y, 26, '#3b82f6', 0.35);
      }
    }

    if (remaining > 0) {
      king.hp = Math.max(0, king.hp - remaining);
      this.emitSound('king_hurt', 0.9);
      this.addCallout(king.x, king.y - 30, `-${remaining}`, '#ef4444');
      if (king.hp <= 0) {
        king.isAlive = false;
        king.mood = 'defeated';
        king.moodTimerSec = 99;
        this.handleFortressKingDeath(fortress);
        return;
      }
      king.mood = 'hurt';
      king.moodTimerSec = 1.6;
    }

    const dx = king.x - sourceX;
    const dy = king.y - sourceY;
    const dist = Math.max(12, Math.hypot(dx, dy));
    const impulse = Math.min(260, rawDamage * 3.2 * knockbackScale);
    king.vx += (dx / dist) * impulse;
    king.vy -= Math.min(220, impulse * 0.65);
  }

  private onFortressBlocksChanged(fortress: FortressState): void {
    fortress.blocks = fortress.blocks.filter((block) => block.hp > 0);
    const collapsed = resolveStructuralCollapse(fortress, this.terrain);
    if (collapsed.length > 0) {
      this.emitSound('block_stone', 0.75);
      for (const block of collapsed) {
        const center = blockWorldCenter(fortress, block.gx, block.gy);
        this.spawnBurstParticles(center.x, center.y, '#94a3b8', 3, 100, 'debris');
      }
    }
    syncAuxiliaryTurrets(fortress);
  }

  private playBlockMaterialSound(fortificationId: FortificationId): void {
    const spec = getFortificationSpec(fortificationId);
    if (spec.isMetallic) {
      this.emitSound('block_metal', 0.7);
    } else if (fortificationId === 'wood_wall' || fortificationId === 'repair_scaffold' || fortificationId === 'interceptor_ballista') {
      this.emitSound('block_wood', 0.7);
    } else {
      this.emitSound('block_stone', 0.7);
    }
  }

  private revealFortressCellsInRadius(fortress: FortressState, cx: number, cy: number, radius: number): void {
    if (!this.worldRules.includes('fog_of_war')) {
      return;
    }
    const existing = new Set(fortress.fogRevealedCells);
    for (let gy = 0; gy < fortress.gridRows; gy += 1) {
      for (let gx = 0; gx < fortress.gridCols; gx += 1) {
        const center = blockWorldCenter(fortress, gx, gy);
        if (Math.hypot(center.x - cx, center.y - cy) <= radius) {
          existing.add(`${gx},${gy}`);
        }
      }
    }
    fortress.fogRevealedCells = Array.from(existing);
  }

  private updateFogRevealsFromWatchtowers(): void {
    if (!this.worldRules.includes('fog_of_war')) {
      return;
    }
    for (const fortress of this.fortresses) {
      let hasActiveWatchtower = false;
      for (const block of fortress.blocks) {
        if (block.hp > 0 && block.empRounds === 0 && block.freezeRounds === 0) {
          if (getFortificationSpec(block.fortificationId).revealsFogRadiusPx > 0) {
            hasActiveWatchtower = true;
            break;
          }
        }
      }
      if (!hasActiveWatchtower) {
        continue;
      }
      fortress.smokeRounds = 0;
      for (const enemy of this.fortresses) {
        if (enemy.team !== fortress.team && enemy.king.isAlive) {
          this.revealFortressCellsInRadius(enemy, enemy.king.x, enemy.king.y, 175);
        }
      }
    }
  }

  private findNearestAliveEnemyFortress(team: TeamSide, fromX: number): FortressState | null {
    let best: FortressState | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const fortress of this.fortresses) {
      if (fortress.team === team || !fortress.king.isAlive) {
        continue;
      }
      const dist = Math.abs(fortress.king.x - fromX);
      if (dist < bestDist) {
        bestDist = dist;
        best = fortress;
      }
    }
    return best;
  }

  private checkVictory(): boolean {
    const team0Alive = this.fortresses.some((fortress) => fortress.team === 0 && fortress.king.isAlive);
    const team1Alive = this.fortresses.some((fortress) => fortress.team === 1 && fortress.king.isAlive);

    if (team0Alive && team1Alive) {
      return false;
    }

    if (team0Alive && !team1Alive) {
      this.winnerTeam = 0;
    } else if (team1Alive && !team0Alive) {
      this.winnerTeam = 1;
    } else {
      const activePlayer = this.getActivePlayer();
      this.winnerTeam = activePlayer ? activePlayer.team : 0;
    }

    this.phase = 'victory';
    this.emitSound(this.winnerTeam === 0 ? 'victory' : 'defeat', 1);
    return true;
  }

  private completeTurnOrRoundEvents(): void {
    if (this.checkVictory()) {
      return;
    }

    if (this.isResolvingRoundEvents) {
      this.isResolvingRoundEvents = false;
      this.phase = this.pendingPhaseAfterRoundEvents;
      return;
    }

    const currentPlayer = this.getActivePlayer();
    if (currentPlayer && !currentPlayer.isEliminated && currentPlayer.buffs.hasExtraTurn) {
      currentPlayer.buffs.hasExtraTurn = false;
      this.phase = 'aim';
      this.addCallout(
        this.getActiveFortress().king.x,
        this.getActiveFortress().originY - 24,
        'Дополнительный ход!',
        '#10b981',
      );
      return;
    }

    const currentIdx = this.players.findIndex((player) => player.slotIndex === this.activeSlotIndex);
    const nextIdx = (currentIdx + 1) % this.players.length;
    this.activeSlotIndex = this.players[nextIdx].slotIndex;

    if (nextIdx !== 0) {
      this.phase = 'aim';
      return;
    }

    this.processEndOfRoundTicks();
    if (this.checkVictory()) {
      return;
    }

    const shouldEnterBuild = this.config.buildIntervalRounds > 0
      && this.roundNumber % this.config.buildIntervalRounds === 0;

    if (shouldEnterBuild) {
      this.enterBuildPhase();
      return;
    }

    this.beginNextRound();
  }

  private processEndOfRoundTicks(): void {
    for (const player of this.players) {
      const updatedCooldowns: Partial<Record<WeaponId, number>> = {};
      for (const [weaponKey, remaining] of Object.entries(player.cooldowns)) {
        if (remaining !== undefined && remaining > 1) {
          updatedCooldowns[weaponKey as WeaponId] = remaining - 1;
        }
      }
      player.cooldowns = updatedCooldowns;
      if (player.supportDroneCooldown > 0) {
        player.supportDroneCooldown -= 1;
      }
    }

    for (const mechanism of this.mechanisms) {
      if (mechanism.disabledRounds > 0) {
        mechanism.disabledRounds -= 1;
      }
    }

    for (const fortress of this.fortresses) {
      if (fortress.smokeRounds > 0) {
        fortress.smokeRounds -= 1;
      }
      if (fortress.king.aegisRoundsLeft > 0) {
        fortress.king.aegisRoundsLeft -= 1;
        if (fortress.king.aegisRoundsLeft === 0) {
          fortress.king.aegisShield = 0;
          if (fortress.king.mood === 'shielded') {
            fortress.king.mood = 'calm';
          }
        }
      }

      const cauldrons: CastleBlock[] = [];
      const scaffolds: CastleBlock[] = [];
      let treasuryGoldTotal = 0;

      for (const block of fortress.blocks) {
        if (block.hp <= 0) {
          continue;
        }
        const fSpec = getFortificationSpec(block.fortificationId);
        const isFunctional = block.empRounds === 0 && block.freezeRounds === 0;

        if (isFunctional) {
          if (block.fortificationId === 'alchemy_cauldron') {
            cauldrons.push(block);
          }
          if (fSpec.repairRadiusCells > 0 && fSpec.repairAmountPerRound > 0) {
            scaffolds.push(block);
          }
          if (fSpec.goldPerRound > 0) {
            treasuryGoldTotal += fSpec.goldPerRound;
          }
          if (fSpec.interceptChargesPerRound > 0) {
            block.interceptsLeft = fSpec.interceptChargesPerRound;
          }
          if (fSpec.shieldChargesPerCycle > 0 && !block.runeShieldReady) {
            if (block.runeRechargeLeft > 0) {
              block.runeRechargeLeft -= 1;
            }
            if (block.runeRechargeLeft <= 0) {
              block.runeShieldReady = true;
            }
          }
        }
      }

      if (treasuryGoldTotal > 0) {
        const activeOwners = this.players.filter(
          (player) => player.fortressId === fortress.id && !player.isEliminated,
        );
        const divisor = Math.max(1, activeOwners.length);
        const share = Math.ceil(treasuryGoldTotal / divisor);
        for (const owner of activeOwners) {
          owner.gold += share;
        }
      }

      for (const cauldron of cauldrons) {
        const cauldronCenter = blockWorldCenter(fortress, cauldron.gx, cauldron.gy);
        for (const block of fortress.blocks) {
          if (Math.abs(block.gx - cauldron.gx) <= 2 && Math.abs(block.gy - cauldron.gy) <= 2) {
            block.burnRounds = 0;
            block.acidRounds = 0;
          }
        }
        for (let zIndex = this.hazardZones.length - 1; zIndex >= 0; zIndex -= 1) {
          const zone = this.hazardZones[zIndex];
          if (zone.kind !== 'gravity_well' && Math.hypot(zone.x - cauldronCenter.x, zone.y - cauldronCenter.y) <= 65) {
            this.hazardZones.splice(zIndex, 1);
          }
        }
      }

      for (const scaffold of scaffolds) {
        const sSpec = getFortificationSpec(scaffold.fortificationId);
        for (const block of fortress.blocks) {
          if (block.hp <= 0 || block.hp >= block.maxHp) {
            continue;
          }
          const chebyshevDist = Math.max(Math.abs(block.gx - scaffold.gx), Math.abs(block.gy - scaffold.gy));
          if (chebyshevDist <= sSpec.repairRadiusCells) {
            block.hp = Math.min(block.maxHp, block.hp + sSpec.repairAmountPerRound);
          }
        }
      }

      let anyDotDamaged = false;
      for (const block of fortress.blocks) {
        if (block.hp <= 0) {
          continue;
        }
        if (block.burnRounds > 0) {
          applyDamageToBlock(block, 14, 'fire', false, this.worldRules.includes('frost_brittleness'));
          block.burnRounds -= 1;
          anyDotDamaged = true;
        }
        if (block.acidRounds > 0 && block.hp > 0) {
          applyDamageToBlock(block, 16, 'acid', true, this.worldRules.includes('frost_brittleness'));
          block.acidRounds -= 1;
          anyDotDamaged = true;
        }
        if (block.freezeRounds > 0) {
          block.freezeRounds -= 1;
        }
        if (block.empRounds > 0) {
          block.empRounds -= 1;
        }
      }

      if (anyDotDamaged) {
        this.onFortressBlocksChanged(fortress);
      }
    }

    for (let zIndex = this.hazardZones.length - 1; zIndex >= 0; zIndex -= 1) {
      const zone = this.hazardZones[zIndex];
      for (const fortress of this.fortresses) {
        let zoneHit = false;
        for (const block of fortress.blocks) {
          if (block.hp <= 0) {
            continue;
          }
          const center = blockWorldCenter(fortress, block.gx, block.gy);
          if (Math.hypot(center.x - zone.x, center.y - zone.y) <= zone.radius) {
            const element: DamageElement = zone.kind === 'acid'
              ? 'acid'
              : zone.kind === 'fire'
                ? 'fire'
                : 'seismic';
            applyDamageToBlock(
              block,
              zone.damagePerRound,
              element,
              zone.kind === 'acid',
              this.worldRules.includes('frost_brittleness'),
            );
            zoneHit = true;
          }
        }
        if (zoneHit) {
          this.onFortressBlocksChanged(fortress);
        }
      }

      zone.roundsLeft -= 1;
      if (zone.roundsLeft <= 0) {
        this.hazardZones.splice(zIndex, 1);
      }
    }

    for (let mIndex = this.mines.length - 1; mIndex >= 0; mIndex -= 1) {
      const mine = this.mines[mIndex];
      if (!mine.alive || mine.roundsUntilDetonate === null) {
        continue;
      }
      mine.roundsUntilDetonate -= 1;
      if (mine.roundsUntilDetonate <= 0) {
        mine.alive = false;
        this.addCallout(mine.x, mine.y - 32, 'Подземный взрыв!', '#ea580c');
        this.detonateAt({
          x: mine.x,
          y: mine.y,
          craterRadius: mine.craterRadius,
          blockDamage: mine.damage,
          kingDamage: Math.round(mine.damage * 0.55),
          element: 'seismic',
          armorPierceRatio: 0.7,
          hasArmorPierce: true,
          ownerTeam: mine.ownerTeam,
          ownerSlot: this.activeSlotIndex,
          statusEffect: null,
          statusDurationRounds: 0,
        });
      }
    }

    this.applyEndOfRoundWorldRules();
    this.updateFogRevealsFromWatchtowers();
  }

  private applyEndOfRoundWorldRules(): void {
    if (this.worldRules.includes('acid_rain') && this.roundNumber % 3 === 0) {
      for (const fortress of this.fortresses) {
        const topBlockByCol = new Map<number, CastleBlock>();
        for (const block of fortress.blocks) {
          if (block.hp <= 0) {
            continue;
          }
          const existing = topBlockByCol.get(block.gx);
          if (!existing || block.gy < existing.gy) {
            topBlockByCol.set(block.gx, block);
          }
        }
        let damaged = false;
        for (const topBlock of topBlockByCol.values()) {
          applyDamageToBlock(topBlock, 14, 'acid', false, this.worldRules.includes('frost_brittleness'));
          topBlock.acidRounds = Math.max(topBlock.acidRounds, 1);
          const center = blockWorldCenter(fortress, topBlock.gx, topBlock.gy);
          this.spawnBurstParticles(center.x, center.y - 8, '#84cc16', 3, 70, 'splash');
          damaged = true;
        }
        if (damaged) {
          this.onFortressBlocksChanged(fortress);
        }
      }
      this.addCallout(this.terrain.width * 0.5, 120, 'Кислотный дождь!', '#84cc16');
    }

    if (this.worldRules.includes('earthquakes') && this.roundNumber % 4 === 0) {
      this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 18);
      this.emitSound('explosion_small', 0.9);
      this.addCallout(this.terrain.width * 0.5, 150, 'Землетрясение!', '#b45309');
      for (const fortress of this.fortresses) {
        for (const block of fortress.blocks) {
          if (block.hp > 0 && (block.gy >= fortress.gridRows - 2 || block.hp < block.maxHp * 0.55)) {
            applyDamageToBlock(block, 14, 'seismic', false, this.worldRules.includes('frost_brittleness'));
          }
        }
        this.onFortressBlocksChanged(fortress);
      }
      for (const mine of this.mines) {
        if (mine.alive && mine.armed && !mine.isUnderground) {
          this.triggerMinesNearPoint(mine.x, mine.y, 12, 1);
        }
      }
    }

    if (this.worldRules.includes('rising_tide') && this.roundNumber >= 10) {
      this.terrain.raiseWater(18);
      this.emitSound('splash', 0.8);
      this.addCallout(this.terrain.width * 0.5, this.terrain.waterLevelY - 40, 'Прилив поднимается!', '#0284c7');
      for (const fortress of this.fortresses) {
        let submergedAny = false;
        for (const block of fortress.blocks) {
          if (block.hp <= 0) {
            continue;
          }
          const rect = blockWorldRect(fortress, block.gx, block.gy);
          if (rect.y + rect.height >= this.terrain.waterLevelY) {
            block.hp = Math.max(0, block.hp - 28);
            submergedAny = true;
          }
        }
        if (submergedAny) {
          this.onFortressBlocksChanged(fortress);
        }
      }
    }
  }

  private enterBuildPhase(): void {
    for (const player of this.players) {
      if (!player.isEliminated) {
        player.gold += BUILD_PHASE_BASE_GOLD;
        player.buildReady = false;
      } else {
        player.buildReady = true;
      }
    }
    this.emitSound('build_horn', 1);
    const firstBuilder = this.players.find((player) => !player.isEliminated && !player.buildReady);
    if (!firstBuilder) {
      this.beginNextRound();
      return;
    }
    this.activeSlotIndex = firstBuilder.slotIndex;
    this.phase = 'build';
  }

  private beginNextRound(): void {
    this.roundNumber += 1;
    this.activeSlotIndex = this.players[0]?.slotIndex ?? 0;

    if (this.calmWindTurnsLeft > 0) {
      this.calmWindTurnsLeft -= 1;
    }
    this.wind = this.rollRoundWind();

    if (this.roundNumber % 2 === 0) {
      const activeBonuses = this.bonuses.filter((bonus) => !bonus.collected).length;
      if (activeBonuses < 2) {
        const pool = this.resolveBonusPool();
        this.spawnBonusesIntoList(this.bonuses, pool, Math.max(1, 2 - activeBonuses));
      }
    }

    for (const mechanism of this.mechanisms) {
      updateMechanismKinematics(mechanism, this.elapsedSec, this.roundNumber);
    }

    this.spawnStartOfRoundHazardProjectiles();

    if (this.projectiles.length > 0) {
      this.isResolvingRoundEvents = true;
      this.pendingPhaseAfterRoundEvents = 'aim';
      this.phase = 'firing';
    } else {
      this.phase = 'aim';
    }
  }

  private spawnStartOfRoundHazardProjectiles(): void {
    if (this.worldRules.includes('meteor_shower') && this.roundNumber % 2 === 0) {
      this.addCallout(this.terrain.width * 0.5, 110, 'Метеоритный дождь!', '#ef4444');
      for (let index = 0; index < 2; index += 1) {
        const dropX = Math.round(this.rng.nextRange(140, this.terrain.width - 140));
        this.projectiles.push(
          this.createProjectile({
            weaponId: 'fire_keg',
            ownerSlot: -1,
            ownerTeam: 0,
            x: dropX,
            y: -25 - index * 55,
            vx: this.rng.nextRange(-90, 90),
            vy: 240,
            radius: 7,
            fuseLeftSec: null,
            bouncesLeft: 0,
            burrowLeftPx: 0,
            pierceLeft: 0,
            isSubmunition: true,
            damageMultiplier: 0.72,
            radiusMultiplier: 0.8,
            hasArmorPierce: false,
            targetX: null,
            targetY: null,
            prismSplitDone: true,
          }),
        );
      }
    }

    for (const mechanism of this.mechanisms) {
      if (!mechanism.isActive || mechanism.disabledRounds > 0) {
        continue;
      }

      if (mechanism.id === 'volcanic_vent' && this.roundNumber % 2 === 0) {
        this.emitSound('explosion_small', 0.75);
        for (const dir of [-1, 1]) {
          this.projectiles.push(
            this.createProjectile({
              weaponId: 'burning_pitch',
              ownerSlot: -1,
              ownerTeam: 0,
              x: mechanism.x,
              y: mechanism.y - mechanism.height * 0.4,
              vx: dir * this.rng.nextRange(160, 310),
              vy: -this.rng.nextRange(420, 560),
              radius: 5,
              fuseLeftSec: null,
              bouncesLeft: 0,
              burrowLeftPx: 0,
              pierceLeft: 0,
              isSubmunition: true,
              damageMultiplier: 0.85,
              radiusMultiplier: 0.85,
              hasArmorPierce: false,
              targetX: null,
              targetY: null,
              prismSplitDone: true,
            }),
          );
        }
      }

      if (
        mechanism.id === 'neutral_clockwork_turret'
        && mechanism.ownerTeam !== null
        && mechanism.controlledRoundsLeft > 0
        && mechanism.hp > 0
      ) {
        const turretOwnerTeam: TeamSide = mechanism.ownerTeam;
        const enemy = this.findNearestAliveEnemyFortress(turretOwnerTeam, mechanism.x);
        if (enemy) {
          const dx = enemy.king.x - mechanism.x;
          const dy = enemy.king.y - mechanism.y;
          const flightTime = clampNumber(Math.abs(dx) / 520, 0.7, 2.2);
          const vx = dx / flightTime;
          const vy = (dy - 0.5 * BASTION_GRAVITY_PX_S2 * flightTime * flightTime) / flightTime;
          const ownerPlayer = this.players.find((player) => player.team === turretOwnerTeam);
          this.emitSound('cannon_fire', 0.8);
          mechanism.controlledRoundsLeft -= 1;
          if (mechanism.controlledRoundsLeft <= 0) {
            mechanism.ownerTeam = null;
          }
          this.projectiles.push(
            this.createProjectile({
              weaponId: 'iron_cannonball',
              ownerSlot: ownerPlayer?.slotIndex ?? 0,
              ownerTeam: turretOwnerTeam,
              x: mechanism.x,
              y: mechanism.y - 20,
              vx,
              vy,
              radius: 5,
              fuseLeftSec: null,
              bouncesLeft: 0,
              burrowLeftPx: 0,
              pierceLeft: 0,
              isSubmunition: true,
              damageMultiplier: 0.85,
              radiusMultiplier: 0.85,
              hasArmorPierce: false,
              targetX: null,
              targetY: null,
              prismSplitDone: true,
            }),
          );
        }
      }
    }
  }

  previewTrajectory(
    turret: TurretMount,
    weaponId: WeaponId,
    angleDeg: number,
    power: number,
    fullArc: boolean,
  ): Array<{ x: number; y: number }> {
    const spec = getWeaponSpec(weaponId);
    const launch = computeLaunchVelocity(turret, spec, angleDeg, power);
    const launchHorizontalDir: 1 | -1 = launch.vx >= 0 ? 1 : -1;
    const shooterTeam = this.players.find((player) => player.slotIndex === turret.ownerSlot)?.team ?? 0;
    const speedNorm = Math.max(1, Math.hypot(launch.vx, launch.vy));
    let x = turret.x + (launch.vx / speedNorm) * 14;
    let y = turret.y + (launch.vy / speedNorm) * 14;
    let vx = launch.vx;
    let vy = launch.vy;

    const points: Array<{ x: number; y: number }> = [{ x, y }];
    const stepDt = 1 / 30;
    const maxSteps = fullArc ? 140 : 22;
    const stormBoost = this.worldRules.includes('storm_gusts') && spec.windFactor >= 0.7 ? 1.2 : 1;
    let boomerangTurned = false;
    let ageSec = 0;

    for (let step = 0; step < maxSteps; step += 1) {
      ageSec += stepDt;
      if (spec.delivery === 'glider') {
        const enemyFortress = this.findNearestAliveEnemyFortress(shooterTeam, x);
        const diveX = enemyFortress?.king.x ?? this.terrain.width * 0.5;
        const passedTarget = (vx >= 0 && x >= diveX - 35) || (vx < 0 && x <= diveX + 35);
        if (passedTarget && ageSec > 0.4) {
          vx *= Math.max(0.2, 1 - 2.6 * stepDt);
          vy += 880 * stepDt;
        } else {
          vy *= Math.max(0.7, 1 - 0.8 * stepDt);
        }
      }

      if (spec.delivery === 'boomerang') {
        if (!boomerangTurned && ((vy >= 0 && ageSec >= 0.55) || ageSec >= 1.15)) {
          boomerangTurned = true;
        }
        if (boomerangTurned) {
          vx += -launchHorizontalDir * 520 * stepDt;
          vy += 65 * stepDt;
        }
      }

      vx += this.wind * spec.windFactor * BASTION_WIND_ACCEL_SCALE * stormBoost * stepDt;
      vy += BASTION_GRAVITY_PX_S2 * spec.gravityScale * stepDt;

      for (const zone of this.hazardZones) {
        if (zone.kind !== 'gravity_well') {
          continue;
        }
        const dx = zone.x - x;
        const dy = zone.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10 && dist < zone.radius * 1.45) {
          const strength = 540 * (1 - dist / (zone.radius * 1.45));
          vx += (dx / dist) * strength * stepDt;
          vy += (dy / dist) * strength * stepDt;
        }
      }

      if (this.worldRules.includes('lava_moat')) {
        if (x > this.terrain.width * 0.22 && x < this.terrain.width * 0.78 && y > this.terrain.waterLevelY - 240) {
          vy -= 210 * stepDt;
        }
      }

      for (const mechanism of this.mechanisms) {
        if (!mechanism.isActive || mechanism.disabledRounds > 0) {
          continue;
        }
        const halfW = mechanism.width * 0.5;
        const halfH = mechanism.height * 0.5;
        if (mechanism.id === 'air_geyser' && Math.abs(x - mechanism.x) <= halfW && Math.abs(y - mechanism.y) <= halfH) {
          vy -= 820 * stepDt;
        } else if (mechanism.id === 'wind_tunnel' && Math.abs(x - mechanism.x) <= halfW && Math.abs(y - mechanism.y) <= halfH) {
          const dir = Math.abs(vx) > 20 ? Math.sign(vx) : (mechanism.phaseOffset < 0 ? -1 : 1);
          vx += dir * 760 * stepDt;
        } else if (mechanism.id === 'magnetic_spire' && spec.isMetallic) {
          const dx = mechanism.x - x;
          const dy = mechanism.y - y;
          const dist = Math.hypot(dx, dy);
          if (dist > 14 && dist < 230) {
            const pull = 460 * (1 - dist / 230);
            vx += (dx / dist) * pull * stepDt;
            vy += (dy / dist) * pull * stepDt;
          }
        }
      }

      x += vx * stepDt;
      y += vy * stepDt;
      points.push({ x, y });

      if (x < 0 || x >= this.terrain.width || y >= this.terrain.waterLevelY) {
        break;
      }
      if (this.terrain.isSolid(x, y)) {
        break;
      }
      if (ageSec >= OWN_FORTRESS_GRACE_SEC && this.findBlockAtPoint(x, y)) {
        break;
      }
    }

    return points;
  }

  getHudSnapshot(): SimulationHudSnapshot {
    const activePlayer = this.getActivePlayer();
    const biome = getBiomeSpec(this.config.biomeId);
    const roundsUntilBuild = this.config.buildIntervalRounds > 0
      ? this.phase === 'build'
        ? 0
        : this.config.buildIntervalRounds - ((this.roundNumber - 1) % this.config.buildIntervalRounds)
      : 0;

    return {
      phase: this.phase,
      roundNumber: this.roundNumber,
      roundsUntilBuild,
      activeSlotIndex: this.activeSlotIndex,
      activeTeam: activePlayer ? activePlayer.team : 0,
      activeSlotLabel: activePlayer ? activePlayer.label : '',
      activeSlotIsBot: activePlayer ? activePlayer.isBot : false,
      wind: this.wind,
      waterLevelY: this.terrain.waterLevelY,
      isLavaWater: biome.isLavaWater || this.worldRules.includes('lava_moat'),
      winnerTeam: this.winnerTeam,
      fortresses: this.fortresses.map((fortress) => ({
        id: fortress.id,
        team: fortress.team,
        name: fortress.name,
        kingHp: fortress.king.hp,
        kingMaxHp: fortress.king.maxHp,
        aegisShield: fortress.king.aegisShield,
        blockCount: fortress.blocks.filter((block) => block.hp > 0).length,
        isAlive: fortress.king.isAlive,
        bannerColor: fortress.bannerColor,
        centerX: fortress.originX + (fortress.gridCols * fortress.cellSize) / 2,
      })),
      players: this.players.map((player) => ({
        slotIndex: player.slotIndex,
        team: player.team,
        fortressId: player.fortressId,
        label: player.label,
        isBot: player.isBot,
        gold: player.gold,
        isEliminated: player.isEliminated,
        buildReady: player.buildReady,
        buffs: { ...player.buffs },
        cooldowns: { ...player.cooldowns },
        unlockedWeapons: [...player.unlockedWeapons],
        unlockedFortifications: [...player.unlockedFortifications],
      })),
      worldRules: [...this.worldRules],
      biomeId: this.config.biomeId,
      campaignLevel: this.config.campaignLevel,
      commandCount: this.commandLog.length,
    };
  }

  consumeSoundEvents(): SoundTriggerEvent[] {
    const events = this.soundEvents;
    this.soundEvents = [];
    return events;
  }

  getStateDigest(): string {
    let hash = 0x811c9dc5;
    hash = hashStringFnv1a(hash, this.phase);
    hash = hashFnv1aStep(hash, this.roundNumber);
    hash = hashFnv1aStep(hash, this.activeSlotIndex);
    hash = hashFnv1aStep(hash, this.winnerTeam ?? -1);
    hash = hashFnv1aStep(hash, Math.round(this.wind * 100));
    hash = hashFnv1aStep(hash, this.terrain.waterLevelY);
    hash = hashFnv1aStep(hash, this.rng.getState());

    for (let index = 0; index < this.terrain.materials.length; index += 97) {
      hash = hashFnv1aStep(hash, this.terrain.materials[index]);
    }

    for (const fortress of this.fortresses) {
      hash = hashFnv1aStep(hash, fortress.id);
      hash = hashFnv1aStep(hash, fortress.king.hp);
      hash = hashFnv1aStep(hash, Math.round(fortress.king.x * 10));
      hash = hashFnv1aStep(hash, Math.round(fortress.king.y * 10));
      hash = hashFnv1aStep(hash, fortress.king.aegisShield);
      hash = hashFnv1aStep(hash, fortress.king.isAlive ? 1 : 0);
      hash = hashFnv1aStep(hash, fortress.smokeRounds);
      for (const block of fortress.blocks) {
        hash = hashFnv1aStep(hash, block.id);
        hash = hashFnv1aStep(hash, block.gx);
        hash = hashFnv1aStep(hash, block.gy);
        hash = hashFnv1aStep(hash, block.hp);
        hash = hashStringFnv1a(hash, block.fortificationId);
      }
    }

    for (const player of this.players) {
      hash = hashFnv1aStep(hash, player.slotIndex);
      hash = hashFnv1aStep(hash, player.gold);
      hash = hashFnv1aStep(hash, player.isEliminated ? 1 : 0);
      hash = hashFnv1aStep(hash, player.buildReady ? 1 : 0);
    }

    for (const mechanism of this.mechanisms) {
      hash = hashFnv1aStep(hash, mechanism.instanceId);
      hash = hashFnv1aStep(hash, mechanism.hp);
      hash = hashFnv1aStep(hash, mechanism.ownerTeam ?? -1);
      hash = hashFnv1aStep(hash, mechanism.triggered ? 1 : 0);
    }

    for (const bonus of this.bonuses) {
      hash = hashFnv1aStep(hash, bonus.instanceId);
      hash = hashFnv1aStep(hash, bonus.collected ? 1 : 0);
    }

    hash = hashFnv1aStep(hash, this.calmWindTurnsLeft);
    for (const mine of this.mines) {
      hash = hashFnv1aStep(hash, mine.id);
      hash = hashFnv1aStep(hash, Math.round(mine.x));
      hash = hashFnv1aStep(hash, Math.round(mine.y));
      hash = hashFnv1aStep(hash, mine.roundsUntilDetonate ?? -1);
      hash = hashFnv1aStep(hash, mine.armed ? 1 : 0);
    }
    for (const zone of this.hazardZones) {
      hash = hashFnv1aStep(hash, zone.id);
      hash = hashFnv1aStep(hash, zone.roundsLeft);
    }

    return (hash >>> 0).toString(16).padStart(8, '0');
  }
}
