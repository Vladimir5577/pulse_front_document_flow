import { DeterministicRandom, deriveSeed } from './prng';
import {
  BASTION_WORLD_FOUR_HEIGHT,
  BASTION_WORLD_FOUR_WIDTH,
  BASTION_WORLD_TWO_HEIGHT,
  BASTION_WORLD_TWO_WIDTH,
  type BattleTopology,
  type FourBastionArrangement,
  type TeamSide,
  type TerrainDirtyRect,
  type TerrainMaterial,
} from './types';

export interface TerrainIslandAnchor {
  id: number;
  centerX: number;
  plateauLeftX: number;
  plateauRightX: number;
  plateauY: number;
  team: TeamSide;
}

export interface TerrainGenerateConfig {
  topology: BattleTopology;
  arrangement: FourBastionArrangement;
  seed: number;
  mountainHeightRatio?: number;
  mountainCount?: number;
}

export interface TerrainGenerationResult {
  terrain: DestructibleTerrain;
  anchors: TerrainIslandAnchor[];
}

interface MountainPeakSpec {
  centerX: number;
  halfWidth: number;
  topY: number;
  phasePrimary: number;
  phaseSecondary: number;
  phaseTertiary: number;
  phaseTerrace: number;
}

interface MountainSpanSpec {
  leftX: number;
  rightX: number;
  peakCount: number;
  heightScale: number;
}

const TWO_CITADELS_WATER_LEVEL_Y = 825;
const FOUR_BASTIONS_WATER_LEVEL_Y = 875;
const TWO_CITADELS_PLATEAU_WIDTH = 280;
const FOUR_BASTIONS_PLATEAU_WIDTH = 240;
const PLATEAU_SURFACE_CAP_PX = 6;
const PLATEAU_BEDROCK_THICKNESS_PX = 22;
const SLOPE_SURFACE_CAP_PX = 10;
const SOIL_LAYER_THICKNESS_PX = 55;
const NON_PIERCING_ROCK_RADIUS_RATIO = 0.58;
const MIN_WATER_LEVEL_Y = 120;
const MIN_MOUNTAIN_CREST_Y = 160;

function clampNumber(value: number, minValue: number, maxValue: number): number {
  return Math.max(minValue, Math.min(maxValue, value));
}

function createAnchor(
  id: number,
  centerX: number,
  plateauWidth: number,
  plateauY: number,
  team: TeamSide,
): TerrainIslandAnchor {
  const halfWidth = Math.floor(plateauWidth / 2);
  return {
    id,
    centerX,
    plateauLeftX: centerX - halfWidth,
    plateauRightX: centerX + halfWidth,
    plateauY,
    team,
  };
}

function buildIslandAnchors(
  topology: BattleTopology,
  arrangement: FourBastionArrangement,
  rng: DeterministicRandom,
): TerrainIslandAnchor[] {
  if (topology === 'two_citadels') {
    const leftPlateauY = rng.nextInt(580, 640);
    const rightPlateauY = rng.nextInt(580, 640);
    return [
      createAnchor(0, 270, TWO_CITADELS_PLATEAU_WIDTH, leftPlateauY, 0),
      createAnchor(1, 1330, TWO_CITADELS_PLATEAU_WIDTH, rightPlateauY, 1),
    ];
  }

  if (arrangement === 'crossfire') {
    return [
      createAnchor(0, 230, FOUR_BASTIONS_PLATEAU_WIDTH, rng.nextInt(590, 650), 0),
      createAnchor(1, 800, FOUR_BASTIONS_PLATEAU_WIDTH, rng.nextInt(605, 665), 1),
      createAnchor(2, 1400, FOUR_BASTIONS_PLATEAU_WIDTH, rng.nextInt(605, 665), 0),
      createAnchor(3, 1970, FOUR_BASTIONS_PLATEAU_WIDTH, rng.nextInt(590, 650), 1),
    ];
  }

  return [
    createAnchor(0, 220, FOUR_BASTIONS_PLATEAU_WIDTH, rng.nextInt(580, 635), 0),
    createAnchor(1, 630, FOUR_BASTIONS_PLATEAU_WIDTH, rng.nextInt(615, 670), 0),
    createAnchor(2, 1570, FOUR_BASTIONS_PLATEAU_WIDTH, rng.nextInt(615, 670), 1),
    createAnchor(3, 1980, FOUR_BASTIONS_PLATEAU_WIDTH, rng.nextInt(580, 635), 1),
  ];
}

function buildMountainSpans(
  topology: BattleTopology,
  arrangement: FourBastionArrangement,
  requestedMountainCount: number | undefined,
  rng: DeterministicRandom,
): MountainSpanSpec[] {
  if (topology === 'two_citadels') {
    const count = requestedMountainCount === undefined
      ? rng.nextInt(1, 3)
      : clampNumber(Math.round(requestedMountainCount), 0, 4);
    if (count <= 0) {
      return [];
    }
    return [
      {
        leftX: 520,
        rightX: 1080,
        peakCount: count,
        heightScale: 1,
      },
    ];
  }

  if (arrangement === 'crossfire') {
    const sidePeakCount = requestedMountainCount !== undefined && requestedMountainCount <= 0 ? 0 : 1;
    if (sidePeakCount === 0) {
      return [];
    }
    return [
      { leftX: 425, rightX: 605, peakCount: 1, heightScale: 0.85 },
      { leftX: 1000, rightX: 1200, peakCount: 1, heightScale: 1 },
      { leftX: 1595, rightX: 1775, peakCount: 1, heightScale: 0.85 },
    ];
  }

  const centerCount = requestedMountainCount === undefined
    ? rng.nextInt(1, 3)
    : clampNumber(Math.round(requestedMountainCount), 0, 3);
  if (centerCount <= 0) {
    return [];
  }
  return [
    {
      leftX: 880,
      rightX: 1320,
      peakCount: centerCount,
      heightScale: 1,
    },
  ];
}

function generateMountainPeaks(
  spans: readonly MountainSpanSpec[],
  waterLevelY: number,
  mountainHeightRatio: number,
  rng: DeterministicRandom,
): MountainPeakSpec[] {
  const clampedRatio = clampNumber(mountainHeightRatio, 0.15, 1);
  const peaks: MountainPeakSpec[] = [];

  for (const span of spans) {
    const spanWidth = span.rightX - span.leftX;
    const slotWidth = spanWidth / span.peakCount;

    for (let peakIndex = 0; peakIndex < span.peakCount; peakIndex += 1) {
      const slotCenterX = span.leftX + slotWidth * (peakIndex + 0.5);
      const jitterRange = Math.min(28, slotWidth * 0.16);
      const centerX = Math.round(slotCenterX + rng.nextRange(-jitterRange, jitterRange));
      const halfWidth = Math.round(
        clampNumber(slotWidth * rng.nextRange(0.46, 0.62), 58, spanWidth * 0.52),
      );
      const maxRisePx = (waterLevelY - MIN_MOUNTAIN_CREST_Y - 40) * clampedRatio * span.heightScale;
      const minRisePx = Math.max(95, maxRisePx * 0.62);
      const risePx = rng.nextRange(minRisePx, Math.max(minRisePx + 20, maxRisePx));
      const topY = Math.round(
        clampNumber(waterLevelY - risePx, MIN_MOUNTAIN_CREST_Y, waterLevelY - 85),
      );

      peaks.push({
        centerX,
        halfWidth,
        topY,
        phasePrimary: rng.nextRange(0, Math.PI * 2),
        phaseSecondary: rng.nextRange(0, Math.PI * 2),
        phaseTertiary: rng.nextRange(0, Math.PI * 2),
        phaseTerrace: rng.nextRange(0, Math.PI * 2),
      });
    }
  }

  return peaks;
}

function applyIslandToSurfaceProfile(
  surfaceProfile: Int32Array,
  anchor: TerrainIslandAnchor,
  worldWidth: number,
  worldHeight: number,
  skirtWidth: number,
  rng: DeterministicRandom,
): void {
  const leftPhaseA = rng.nextRange(0, Math.PI * 2);
  const leftPhaseB = rng.nextRange(0, Math.PI * 2);
  const rightPhaseA = rng.nextRange(0, Math.PI * 2);
  const rightPhaseB = rng.nextRange(0, Math.PI * 2);
  const leftTerraceSteps = rng.nextInt(2, 4);
  const rightTerraceSteps = rng.nextInt(2, 4);

  const minX = Math.max(0, anchor.plateauLeftX - skirtWidth);
  const maxX = Math.min(worldWidth - 1, anchor.plateauRightX + skirtWidth);

  for (let x = minX; x <= maxX; x += 1) {
    if (x >= anchor.plateauLeftX && x <= anchor.plateauRightX) {
      surfaceProfile[x] = Math.min(surfaceProfile[x], anchor.plateauY);
      continue;
    }

    const isLeftFlank = x < anchor.plateauLeftX;
    const distanceFromEdge = isLeftFlank ? anchor.plateauLeftX - x : x - anchor.plateauRightX;
    const normalizedDistance = clampNumber(distanceFromEdge / skirtWidth, 0, 1);
    const envelopeRamp = Math.sin(normalizedDistance * Math.PI);
    const edgeSmooth = Math.min(1, normalizedDistance * 4.5);
    const steepDrop = Math.pow(normalizedDistance, 1.32) * (worldHeight - anchor.plateauY + 55);
    const terraceCount = isLeftFlank ? leftTerraceSteps : rightTerraceSteps;
    const phaseA = isLeftFlank ? leftPhaseA : rightPhaseA;
    const phaseB = isLeftFlank ? leftPhaseB : rightPhaseB;
    const terraceOffset = Math.sin(normalizedDistance * Math.PI * terraceCount + phaseA) * 15 * edgeSmooth * (1 - normalizedDistance * 0.65);
    const cragOffset = (Math.sin(x * 0.085 + phaseA) * 8 + Math.sin(x * 0.19 + phaseB) * 4.5) * envelopeRamp;
    const candidateY = Math.round(
      Math.max(anchor.plateauY + 2, anchor.plateauY + steepDrop + terraceOffset + cragOffset),
    );

    if (candidateY < surfaceProfile[x]) {
      surfaceProfile[x] = candidateY;
    }
  }
}

function applyMountainPeakToSurfaceProfile(
  surfaceProfile: Int32Array,
  peak: MountainPeakSpec,
  worldWidth: number,
  worldHeight: number,
): void {
  const minX = Math.max(0, peak.centerX - peak.halfWidth);
  const maxX = Math.min(worldWidth - 1, peak.centerX + peak.halfWidth);
  const baseY = worldHeight + 25;

  for (let x = minX; x <= maxX; x += 1) {
    const normalizedOffset = Math.abs(x - peak.centerX) / peak.halfWidth;
    if (normalizedOffset >= 1) {
      continue;
    }

    const ridgeEnvelope = Math.pow(Math.cos(normalizedOffset * Math.PI * 0.5), 1.38);
    const silhouetteHarmonics = (
      Math.sin(x * 0.045 + peak.phasePrimary) * 22
      + Math.sin(x * 0.115 + peak.phaseSecondary) * 11
      + Math.sin(x * 0.24 + peak.phaseTertiary) * 5
    ) * ridgeEnvelope;
    const slopeTerrace = Math.sin(normalizedOffset * Math.PI * 3 + peak.phaseTerrace) * 11 * Math.sin(normalizedOffset * Math.PI);
    const candidateY = Math.round(
      clampNumber(
        baseY - (baseY - peak.topY) * ridgeEnvelope + silhouetteHarmonics + slopeTerrace,
        MIN_MOUNTAIN_CREST_Y,
        worldHeight + 10,
      ),
    );

    if (candidateY < surfaceProfile[x]) {
      surfaceProfile[x] = candidateY;
    }
  }
}

function findOwningPlateau(
  x: number,
  anchors: readonly TerrainIslandAnchor[],
): TerrainIslandAnchor | null {
  for (const anchor of anchors) {
    if (x >= anchor.plateauLeftX && x <= anchor.plateauRightX) {
      return anchor;
    }
  }
  return null;
}

function carveNaturalMountainCaves(
  terrain: DestructibleTerrain,
  peaks: readonly MountainPeakSpec[],
  anchors: readonly TerrainIslandAnchor[],
  rng: DeterministicRandom,
): void {
  for (const peak of peaks) {
    const heightAboveWater = terrain.waterLevelY - peak.topY;
    if (heightAboveWater < 145) {
      continue;
    }

    const caveCenterX = peak.centerX + rng.nextInt(-Math.floor(peak.halfWidth * 0.22), Math.floor(peak.halfWidth * 0.22));
    const isNearPlateau = anchors.some(
      (anchor) => caveCenterX >= anchor.plateauLeftX - 65 && caveCenterX <= anchor.plateauRightX + 65,
    );
    if (isNearPlateau) {
      continue;
    }

    const minCaveY = peak.topY + 80;
    const maxCaveY = terrain.waterLevelY - 45;
    if (minCaveY >= maxCaveY) {
      continue;
    }

    const caveCenterY = rng.nextInt(minCaveY, maxCaveY);
    const chamberRadius = rng.nextInt(18, 28);
    const spanOffsetX = rng.nextInt(14, 24);
    const spanOffsetY = rng.nextInt(-10, 12);

    terrain.carveTunnel(
      caveCenterX - spanOffsetX,
      caveCenterY - spanOffsetY,
      caveCenterX + spanOffsetX,
      caveCenterY + spanOffsetY,
      chamberRadius,
    );
  }
}

function carveCoastalCliffUndercuts(
  terrain: DestructibleTerrain,
  anchors: readonly TerrainIslandAnchor[],
  skirtWidth: number,
  rng: DeterministicRandom,
): void {
  const undercutOffset = Math.max(24, Math.floor(skirtWidth * 0.48));
  for (const anchor of anchors) {
    const leftNotchX = anchor.plateauLeftX - undercutOffset;
    const rightNotchX = anchor.plateauRightX + undercutOffset;
    const notchY = Math.min(terrain.height - 20, terrain.waterLevelY - rng.nextInt(12, 34));
    const notchRadius = rng.nextInt(14, 20);

    if (leftNotchX > notchRadius) {
      terrain.carveCrater(leftNotchX, notchY, notchRadius, true);
    }
    if (rightNotchX < terrain.width - notchRadius) {
      terrain.carveCrater(rightNotchX, notchY, notchRadius, true);
    }
  }
}

export class DestructibleTerrain {
  width: number;
  height: number;
  waterLevelY: number;
  materials: Uint8Array;
  dirtyRects: TerrainDirtyRect[];

  constructor(
    width: number,
    height: number,
    waterLevelY: number,
    materials?: Uint8Array,
  ) {
    this.width = width;
    this.height = height;
    this.waterLevelY = waterLevelY;
    this.materials = materials ?? new Uint8Array(width * height);
    this.dirtyRects = [
      {
        minX: 0,
        minY: 0,
        maxX: Math.max(0, width - 1),
        maxY: Math.max(0, height - 1),
      },
    ];
  }

  static generate(config: TerrainGenerateConfig): TerrainGenerationResult {
    const isFourBastions = config.topology === 'four_bastions';
    const worldWidth = isFourBastions ? BASTION_WORLD_FOUR_WIDTH : BASTION_WORLD_TWO_WIDTH;
    const worldHeight = isFourBastions ? BASTION_WORLD_FOUR_HEIGHT : BASTION_WORLD_TWO_HEIGHT;
    const waterLevelY = isFourBastions ? FOUR_BASTIONS_WATER_LEVEL_Y : TWO_CITADELS_WATER_LEVEL_Y;
    const skirtWidth = isFourBastions ? 64 : 92;

    const rng = new DeterministicRandom(deriveSeed(config.seed, 101));
    const anchors = buildIslandAnchors(config.topology, config.arrangement, rng);
    const spans = buildMountainSpans(
      config.topology,
      config.arrangement,
      config.mountainCount,
      rng,
    );
    const peaks = generateMountainPeaks(
      spans,
      waterLevelY,
      config.mountainHeightRatio ?? 0.55,
      rng,
    );

    const surfaceProfile = new Int32Array(worldWidth);
    surfaceProfile.fill(worldHeight + 10);

    for (const peak of peaks) {
      applyMountainPeakToSurfaceProfile(surfaceProfile, peak, worldWidth, worldHeight);
    }
    for (const anchor of anchors) {
      applyIslandToSurfaceProfile(surfaceProfile, anchor, worldWidth, worldHeight, skirtWidth, rng);
    }
    for (const anchor of anchors) {
      const clampedLeft = Math.max(0, anchor.plateauLeftX);
      const clampedRight = Math.min(worldWidth - 1, anchor.plateauRightX);
      for (let x = clampedLeft; x <= clampedRight; x += 1) {
        surfaceProfile[x] = anchor.plateauY;
      }
    }

    const materials = new Uint8Array(worldWidth * worldHeight);
    for (let x = 0; x < worldWidth; x += 1) {
      const startY = Math.max(0, surfaceProfile[x]);
      if (startY >= worldHeight) {
        continue;
      }

      const owningPlateau = findOwningPlateau(x, anchors);
      for (let y = startY; y < worldHeight; y += 1) {
        const depth = y - startY;
        let material: TerrainMaterial;

        if (owningPlateau !== null) {
          if (depth < PLATEAU_SURFACE_CAP_PX) {
            material = 1;
          } else if (depth < PLATEAU_SURFACE_CAP_PX + PLATEAU_BEDROCK_THICKNESS_PX) {
            material = 3;
          } else if (
            depth < PLATEAU_SURFACE_CAP_PX + PLATEAU_BEDROCK_THICKNESS_PX + SOIL_LAYER_THICKNESS_PX
          ) {
            material = 2;
          } else {
            material = 3;
          }
        } else if (depth < SLOPE_SURFACE_CAP_PX) {
          material = y < waterLevelY - 4 ? 1 : 3;
        } else if (depth < SLOPE_SURFACE_CAP_PX + SOIL_LAYER_THICKNESS_PX) {
          material = 2;
        } else {
          material = 3;
        }

        materials[y * worldWidth + x] = material;
      }
    }

    const terrain = new DestructibleTerrain(worldWidth, worldHeight, waterLevelY, materials);
    carveNaturalMountainCaves(terrain, peaks, anchors, rng);
    carveCoastalCliffUndercuts(terrain, anchors, skirtWidth, rng);
    terrain.markAllDirty();

    return { terrain, anchors };
  }

  isSolid(x: number, y: number): boolean {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) {
      return false;
    }
    return this.materials[iy * this.width + ix] !== 0;
  }

  getMaterial(x: number, y: number): TerrainMaterial {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) {
      return 0;
    }
    return this.materials[iy * this.width + ix] as TerrainMaterial;
  }

  findSurfaceY(x: number, startY = 0): number {
    const ix = Math.floor(x);
    if (ix < 0 || ix >= this.width) {
      return this.height;
    }
    const clampedStartY = clampNumber(Math.floor(startY), 0, this.height);
    for (let y = clampedStartY; y < this.height; y += 1) {
      if (this.materials[y * this.width + ix] !== 0) {
        return y;
      }
    }
    return this.height;
  }

  carveCrater(cx: number, cy: number, radius: number, pierceRock = false): number {
    if (radius <= 0) {
      return 0;
    }

    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(this.height - 1, Math.ceil(cy + radius));
    if (minX > maxX || minY > maxY) {
      return 0;
    }

    const radiusSq = radius * radius;
    const rockRadius = pierceRock ? radius : radius * NON_PIERCING_ROCK_RADIUS_RATIO;
    const rockRadiusSq = rockRadius * rockRadius;

    let removedPixels = 0;
    let dirtyMinX = maxX;
    let dirtyMinY = maxY;
    let dirtyMaxX = minX;
    let dirtyMaxY = minY;

    for (let y = minY; y <= maxY; y += 1) {
      const dy = y - cy;
      const dySq = dy * dy;
      const rowOffset = y * this.width;

      for (let x = minX; x <= maxX; x += 1) {
        const dx = x - cx;
        const distSq = dx * dx + dySq;
        if (distSq > radiusSq) {
          continue;
        }

        const index = rowOffset + x;
        const material = this.materials[index];
        if (material === 0) {
          continue;
        }
        if (material === 3 && distSq > rockRadiusSq) {
          continue;
        }

        this.materials[index] = 0;
        removedPixels += 1;
        if (x < dirtyMinX) {
          dirtyMinX = x;
        }
        if (x > dirtyMaxX) {
          dirtyMaxX = x;
        }
        if (y < dirtyMinY) {
          dirtyMinY = y;
        }
        if (y > dirtyMaxY) {
          dirtyMaxY = y;
        }
      }
    }

    if (removedPixels > 0) {
      this.pushPaddedDirtyRect(dirtyMinX, dirtyMinY, dirtyMaxX, dirtyMaxY);
    }

    return removedPixels;
  }

  carveTunnel(x0: number, y0: number, x1: number, y1: number, radius: number): number {
    if (radius <= 0) {
      return 0;
    }

    const minX = Math.max(0, Math.floor(Math.min(x0, x1) - radius));
    const maxX = Math.min(this.width - 1, Math.ceil(Math.max(x0, x1) + radius));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1) - radius));
    const maxY = Math.min(this.height - 1, Math.ceil(Math.max(y0, y1) + radius));
    if (minX > maxX || minY > maxY) {
      return 0;
    }

    const segDx = x1 - x0;
    const segDy = y1 - y0;
    const segLenSq = segDx * segDx + segDy * segDy;
    const radiusSq = radius * radius;

    let removedPixels = 0;
    let dirtyMinX = maxX;
    let dirtyMinY = maxY;
    let dirtyMaxX = minX;
    let dirtyMaxY = minY;

    for (let y = minY; y <= maxY; y += 1) {
      const rowOffset = y * this.width;
      for (let x = minX; x <= maxX; x += 1) {
        const index = rowOffset + x;
        if (this.materials[index] === 0) {
          continue;
        }

        const projectionRatio = segLenSq > 0
          ? clampNumber(((x - x0) * segDx + (y - y0) * segDy) / segLenSq, 0, 1)
          : 0;
        const closestX = x0 + projectionRatio * segDx;
        const closestY = y0 + projectionRatio * segDy;
        const dx = x - closestX;
        const dy = y - closestY;
        if (dx * dx + dy * dy > radiusSq) {
          continue;
        }

        this.materials[index] = 0;
        removedPixels += 1;
        if (x < dirtyMinX) {
          dirtyMinX = x;
        }
        if (x > dirtyMaxX) {
          dirtyMaxX = x;
        }
        if (y < dirtyMinY) {
          dirtyMinY = y;
        }
        if (y > dirtyMaxY) {
          dirtyMaxY = y;
        }
      }
    }

    if (removedPixels > 0) {
      this.pushPaddedDirtyRect(dirtyMinX, dirtyMinY, dirtyMaxX, dirtyMaxY);
    }

    return removedPixels;
  }

  raiseWater(deltaPx: number): void {
    this.waterLevelY = clampNumber(
      this.waterLevelY - deltaPx,
      MIN_WATER_LEVEL_Y,
      this.height,
    );
  }

  consumeDirtyRects(): TerrainDirtyRect[] {
    const pendingRects = this.dirtyRects;
    this.dirtyRects = [];
    return pendingRects;
  }

  markAllDirty(): void {
    this.dirtyRects = [
      {
        minX: 0,
        minY: 0,
        maxX: Math.max(0, this.width - 1),
        maxY: Math.max(0, this.height - 1),
      },
    ];
  }

  clone(): DestructibleTerrain {
    const clonedTerrain = new DestructibleTerrain(
      this.width,
      this.height,
      this.waterLevelY,
      new Uint8Array(this.materials),
    );
    clonedTerrain.dirtyRects = this.dirtyRects.map((rect) => ({ ...rect }));
    return clonedTerrain;
  }

  private pushPaddedDirtyRect(minX: number, minY: number, maxX: number, maxY: number): void {
    this.dirtyRects.push({
      minX: Math.max(0, minX - 1),
      minY: Math.max(0, minY - 1),
      maxX: Math.min(this.width - 1, maxX + 1),
      maxY: Math.min(this.height - 1, maxY + 1),
    });
  }
}
