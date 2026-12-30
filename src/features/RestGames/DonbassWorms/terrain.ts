import { getDonbassMapSpec } from './maps';
import { SeededRandom } from './prng';
import {
  BASE_WATER_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type DonbassMapId,
  type TerrainOperation,
} from './types';

export interface RaycastHit {
  hit: boolean;
  x: number;
  y: number;
  distance: number;
}

export class DestructibleTerrain {
  readonly width = WORLD_WIDTH;
  readonly height = WORLD_HEIGHT;
  readonly solidMask: Uint8Array;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private mapId: DonbassMapId = 'donetsk_city';

  constructor() {
    this.solidMask = new Uint8Array(this.width * this.height);
    const isJsdomEnvironment =
      typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
    if (typeof document !== 'undefined' && !isJsdomEnvironment) {
      const element = document.createElement('canvas');
      element.width = this.width;
      element.height = this.height;
      const context = element.getContext('2d');
      if (context) {
        context.imageSmoothingEnabled = false;
        this.canvas = element;
        this.ctx = context;
      }
    }
  }

  getCanvas(): HTMLCanvasElement | null {
    return this.canvas;
  }

  buildProceduralFallback(mapId: DonbassMapId, seed: number): void {
    this.mapId = mapId;
    this.solidMask.fill(0);
    const mapSpec = getDonbassMapSpec(mapId);
    const rng = new SeededRandom(seed ^ 0x51a9c3);
    const marginLeft = 110;
    const marginRight = this.width - 110;
    const heights = new Int32Array(this.width);

    for (let x = 0; x < this.width; x += 1) {
      if (x < marginLeft || x > marginRight) {
        heights[x] = this.height + 20;
        continue;
      }
      const normX = (x - marginLeft) / (marginRight - marginLeft);
      const edgeTaper = Math.min(1, Math.min(normX * 10, (1 - normX) * 10));
      let surfaceY = 480;

      if (mapId === 'donetsk_city') {
        const leftPlaza = normX < 0.28 ? -110 : 0;
        const ravine = normX > 0.36 && normX < 0.62 ? 90 : 0;
        const rightTower = normX > 0.7 ? -95 : 0;
        surfaceY = 490 + leftPlaza + ravine + rightTower + Math.sin(normX * 14) * 22;
      } else if (mapId === 'donbass_arena') {
        const bowl = Math.cos((normX - 0.5) * Math.PI * 1.9) * 115;
        const sideStands = Math.abs(normX - 0.5) > 0.25 && Math.abs(normX - 0.5) < 0.38 ? -80 : 0;
        surfaceY = 460 + bowl + sideStands + Math.sin(normX * 20) * 12;
      } else if (mapId === 'makeyevka') {
        const terrikon = normX < 0.32 ? -Math.sin((normX / 0.32) * Math.PI) * 210 : 0;
        const plantBlock = normX > 0.58 && normX < 0.85 ? -75 : 0;
        surfaceY = 510 + terrikon + plantBlock + Math.sin(normX * 18) * 18;
      } else if (mapId === 'gorlovka') {
        const mineTower = normX > 0.12 && normX < 0.26 ? -150 : 0;
        const midHill = Math.sin(normX * Math.PI * 3) * 58;
        surfaceY = 495 + mineTower + midHill;
      } else if (mapId === 'mariupol') {
        const containers =
          (normX > 0.16 && normX < 0.3 ? -85 : 0)
          + (normX > 0.36 && normX < 0.5 ? -55 : 0)
          + (normX > 0.76 && normX < 0.88 ? -145 : 0);
        surfaceY = 545 + containers + Math.sin(normX * 10) * 14;
      } else {
        const mound = -Math.exp(-Math.pow((normX - 0.5) * 3.1, 2)) * 220;
        const steps = Math.round(mound / 24) * 24;
        surfaceY = 545 + steps + Math.sin(normX * 22) * 10;
      }

      const noise = (rng.next() - 0.5) * 5;
      const clampedY = Math.max(
        220,
        Math.min(BASE_WATER_Y - 35, Math.round(surfaceY + noise + (1 - edgeTaper) * 220)),
      );
      heights[x] = clampedY;

      for (let y = clampedY; y < BASE_WATER_Y + 25; y += 1) {
        if (y >= 0 && y < this.height) {
          this.solidMask[y * this.width + x] = 1;
        }
      }
    }

    if (mapId === 'donetsk_city' || mapId === 'makeyevka' || mapId === 'mariupol') {
      this.fillMaskRect(580, 420, 440, 22);
    }
    if (mapId === 'donbass_arena') {
      this.fillMaskRect(460, 320, 680, 22);
      this.carveMaskCircle(800, 480, 88);
    }
    if (mapId === 'gorlovka') {
      this.carveMaskCircle(760, 580, 64);
      this.carveMaskCircle(860, 580, 64);
    }

    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
      const imageData = this.ctx.createImageData(this.width, this.height);
      const pixels = imageData.data;
      const primaryRgb = parseHexRgb(mapSpec.soilPrimaryColor);
      const accentRgb = parseHexRgb(mapSpec.soilAccentColor);
      const crustRgb = parseHexRgb(mapSpec.crustColor);

      for (let y = 0; y < this.height; y += 1) {
        for (let x = 0; x < this.width; x += 1) {
          const index = y * this.width + x;
          if (this.solidMask[index] !== 1) {
            continue;
          }
          const isCrust = y < 14 || this.solidMask[(y - 10) * this.width + x] === 0;
          const isHighlightEdge = y < 4 || this.solidMask[(y - 3) * this.width + x] === 0;
          const checker = (((x >> 2) + (y >> 2)) & 3) === 0;
          const strata = ((y + Math.floor(Math.sin(x * 0.03) * 12)) & 24) < 8;

          let rgb = primaryRgb;
          if (isCrust) {
            rgb = crustRgb;
          } else if (strata || checker) {
            rgb = accentRgb;
          }

          const shade = isHighlightEdge ? 1.15 : Math.max(0.68, 1 - (y - 350) / 1400);
          const offset = index * 4;
          pixels[offset] = Math.min(255, Math.round(rgb[0] * shade));
          pixels[offset + 1] = Math.min(255, Math.round(rgb[1] * shade));
          pixels[offset + 2] = Math.min(255, Math.round(rgb[2] * shade));
          pixels[offset + 3] = 255;
        }
      }

      this.ctx.putImageData(imageData, 0, 0);
    }
  }

  loadFromImage(mapId: DonbassMapId, terrainImage: HTMLImageElement): boolean {
    if (
      !this.ctx
      || typeof document === 'undefined'
      || !terrainImage.complete
      || terrainImage.naturalWidth <= 0
    ) {
      return false;
    }

    const scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = this.width;
    scratchCanvas.height = this.height;
    const scratchContext = scratchCanvas.getContext('2d', { willReadFrequently: true });
    if (!scratchContext) {
      return false;
    }
    scratchContext.imageSmoothingEnabled = false;

    const targetWidth = Math.round(this.width * 0.88);
    const aspect = terrainImage.naturalHeight / terrainImage.naturalWidth;
    const targetHeight = Math.min(this.height - 60, Math.round(targetWidth * aspect));
    const offsetX = Math.round((this.width - targetWidth) / 2);
    const offsetY = Math.max(54, BASE_WATER_Y + 18 - targetHeight);

    scratchContext.drawImage(terrainImage, offsetX, offsetY, targetWidth, targetHeight);
    const imageData = scratchContext.getImageData(0, 0, this.width, this.height);
    const pixels = imageData.data;

    let solidCount = 0;
    for (let i = 0; i < this.solidMask.length; i += 1) {
      if (pixels[i * 4 + 3] >= 110) {
        solidCount += 1;
      }
    }

    if (solidCount < 15000) {
      return false;
    }

    this.mapId = mapId;
    this.solidMask.fill(0);
    for (let i = 0; i < this.solidMask.length; i += 1) {
      const alphaOffset = i * 4 + 3;
      if (pixels[alphaOffset] >= 110) {
        this.solidMask[i] = 1;
        pixels[alphaOffset] = 255;
      } else {
        pixels[alphaOffset] = 0;
      }
    }

    this.ctx.clearRect(0, 0, this.width, this.height);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.putImageData(imageData, 0, 0);
    return true;
  }

  isSolid(x: number, y: number): boolean {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) {
      return false;
    }
    return this.solidMask[iy * this.width + ix] === 1;
  }

  isCircleColliding(cx: number, cy: number, radius: number): boolean {
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(this.height - 1, Math.ceil(cy + radius));
    const radiusSq = radius * radius;

    for (let y = minY; y <= maxY; y += 2) {
      const dy = y - cy;
      const dySq = dy * dy;
      const rowOffset = y * this.width;
      for (let x = minX; x <= maxX; x += 2) {
        const dx = x - cx;
        if (dx * dx + dySq <= radiusSq && this.solidMask[rowOffset + x] === 1) {
          return true;
        }
      }
    }

    return false;
  }

  carveCrater(cx: number, cy: number, radius: number): void {
    const rimRadius = radius + 4;
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(this.height - 1, Math.ceil(cy + radius));
    const radiusSq = radius * radius;

    for (let y = minY; y <= maxY; y += 1) {
      const dy = y - cy;
      const dySq = dy * dy;
      const rowOffset = y * this.width;
      for (let x = minX; x <= maxX; x += 1) {
        const dx = x - cx;
        if (dx * dx + dySq <= radiusSq) {
          this.solidMask[rowOffset + x] = 0;
        }
      }
    }

    if (this.ctx) {
      const mapSpec = getDonbassMapSpec(this.mapId);
      this.ctx.save();
      this.ctx.globalCompositeOperation = 'source-atop';
      this.ctx.fillStyle = mapSpec.craterRimColor;
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, rimRadius, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.globalCompositeOperation = 'destination-out';
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    }
  }

  carveTunnel(cx: number, cy: number, radius: number): void {
    this.carveCrater(cx, cy, radius);
  }

  placeGirder(cx: number, cy: number, width: number, height: number, angleRad: number): void {
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const halfW = width / 2;
    const halfH = height / 2;
    const extent = Math.ceil(Math.hypot(halfW, halfH)) + 2;
    const minX = Math.max(0, Math.floor(cx - extent));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + extent));
    const minY = Math.max(0, Math.floor(cy - extent));
    const maxY = Math.min(this.height - 1, Math.ceil(cy + extent));

    for (let y = minY; y <= maxY; y += 1) {
      const dy = y - cy;
      const rowOffset = y * this.width;
      for (let x = minX; x <= maxX; x += 1) {
        const dx = x - cx;
        const localX = dx * cos + dy * sin;
        const localY = -dx * sin + dy * cos;
        if (Math.abs(localX) <= halfW && Math.abs(localY) <= halfH) {
          this.solidMask[rowOffset + x] = 1;
        }
      }
    }

    if (this.ctx) {
      this.ctx.save();
      this.ctx.translate(cx, cy);
      this.ctx.rotate(angleRad);
      this.ctx.fillStyle = '#475569';
      this.ctx.fillRect(-halfW, -halfH, width, height);
      this.ctx.fillStyle = '#94a3b8';
      this.ctx.fillRect(-halfW, -halfH, width, 3);
      this.ctx.fillStyle = '#1e293b';
      this.ctx.fillRect(-halfW, halfH - 3, width, 3);
      this.ctx.strokeStyle = '#cbd5e1';
      this.ctx.lineWidth = 1.5;
      for (let x = -halfW + 8; x < halfW - 6; x += 14) {
        this.ctx.beginPath();
        this.ctx.moveTo(x, -halfH + 3);
        this.ctx.lineTo(x + 10, halfH - 3);
        this.ctx.moveTo(x + 10, -halfH + 3);
        this.ctx.lineTo(x, halfH - 3);
        this.ctx.stroke();
      }
      this.ctx.restore();
    }
  }

  applyOperations(operations: readonly TerrainOperation[]): void {
    for (const op of operations) {
      if (op.kind === 'crater') {
        this.carveCrater(op.x, op.y, op.radius);
      } else if (op.kind === 'tunnel') {
        this.carveTunnel(op.x, op.y, op.radius);
      } else if (op.kind === 'girder') {
        this.placeGirder(op.x, op.y, op.width, op.height, op.angleRad);
      }
    }
  }

  findSurfaceY(x: number, startY = 40, endY = BASE_WATER_Y - 14): number | null {
    const ix = Math.max(20, Math.min(this.width - 21, Math.floor(x)));
    const topY = Math.max(10, Math.floor(startY));
    const bottomY = Math.min(this.height - 2, Math.floor(endY));

    for (let y = topY; y <= bottomY; y += 1) {
      if (this.solidMask[y * this.width + ix] === 1) {
        let hasClearHeadroom = true;
        for (let checkY = Math.max(0, y - 28); checkY < y - 1; checkY += 3) {
          if (this.solidMask[checkY * this.width + ix] === 1) {
            hasClearHeadroom = false;
            break;
          }
        }
        if (hasClearHeadroom) {
          return y;
        }
      }
    }
    return null;
  }

  findSpawnPositions(count: number, seed: number): Array<{ x: number; y: number }> {
    const candidates: Array<{ x: number; y: number }> = [];
    for (let x = 130; x <= this.width - 130; x += 18) {
      const surfaceY = this.findSurfaceY(x, 30, BASE_WATER_Y - 36);
      if (surfaceY !== null && surfaceY > 85) {
        const leftY = this.findSurfaceY(x - 10, Math.max(20, surfaceY - 30), surfaceY + 25);
        const rightY = this.findSurfaceY(x + 10, Math.max(20, surfaceY - 30), surfaceY + 25);
        if (leftY !== null && rightY !== null && Math.abs(leftY - rightY) <= 18) {
          candidates.push({ x, y: surfaceY - 16 });
        }
      }
    }

    const rng = new SeededRandom(seed ^ 0x9e3779b9);
    const chosen: Array<{ x: number; y: number }> = [];

    if (candidates.length === 0) {
      for (let i = 0; i < count; i += 1) {
        const ratio = (i + 1) / (count + 1);
        chosen.push({ x: Math.round(240 + ratio * (this.width - 480)), y: 340 });
      }
      return chosen;
    }

    const shuffled = [...candidates];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const swapIndex = rng.int(0, i);
      const current = shuffled[i];
      shuffled[i] = shuffled[swapIndex];
      shuffled[swapIndex] = current;
    }

    const minSpacing = Math.max(46, Math.floor((this.width - 360) / Math.max(4, count + 2)));
    for (const candidate of shuffled) {
      const isFarEnough = chosen.every((point) => Math.hypot(point.x - candidate.x, point.y - candidate.y) >= minSpacing);
      if (isFarEnough) {
        chosen.push(candidate);
        if (chosen.length >= count) {
          break;
        }
      }
    }

    let cursor = 0;
    while (chosen.length < count && cursor < shuffled.length) {
      const fallback = shuffled[cursor];
      cursor += 1;
      if (!chosen.includes(fallback)) {
        chosen.push(fallback);
      }
    }

    return chosen;
  }

  raycast(x0: number, y0: number, x1: number, y1: number, stepPx = 2): RaycastHit {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const totalDist = Math.hypot(dx, dy);
    if (totalDist < 0.001) {
      return { hit: false, x: x1, y: y1, distance: 0 };
    }
    const steps = Math.ceil(totalDist / stepPx);
    const stepX = dx / steps;
    const stepY = dy / steps;

    for (let i = 1; i <= steps; i += 1) {
      const px = x0 + stepX * i;
      const py = y0 + stepY * i;
      if (this.isSolid(px, py)) {
        return {
          hit: true,
          x: px,
          y: py,
          distance: (totalDist * i) / steps,
        };
      }
    }

    return { hit: false, x: x1, y: y1, distance: totalDist };
  }

  private fillMaskRect(startX: number, startY: number, width: number, height: number): void {
    const x0 = Math.max(0, Math.floor(startX));
    const y0 = Math.max(0, Math.floor(startY));
    const x1 = Math.min(this.width - 1, Math.floor(startX + width));
    const y1 = Math.min(this.height - 1, Math.floor(startY + height));
    for (let y = y0; y <= y1; y += 1) {
      const rowOffset = y * this.width;
      for (let x = x0; x <= x1; x += 1) {
        this.solidMask[rowOffset + x] = 1;
      }
    }
  }

  private carveMaskCircle(cx: number, cy: number, radius: number): void {
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(this.height - 1, Math.ceil(cy + radius));
    const radiusSq = radius * radius;
    for (let y = minY; y <= maxY; y += 1) {
      const dy = y - cy;
      const dySq = dy * dy;
      const rowOffset = y * this.width;
      for (let x = minX; x <= maxX; x += 1) {
        const dx = x - cx;
        if (dx * dx + dySq <= radiusSq) {
          this.solidMask[rowOffset + x] = 0;
        }
      }
    }
  }
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const numeric = Number.parseInt(clean, 16);
  return [(numeric >> 16) & 255, (numeric >> 8) & 255, numeric & 255];
}
