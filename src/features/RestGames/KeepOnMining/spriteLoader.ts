const SPRITE_BASE_PATH = '/games/keep-on-mining/sprites/';

export function getSpriteUrl(key: string): string {
  return `${SPRITE_BASE_PATH}${key}.webp`;
}

export class SpriteCache {
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly loading = new Map<string, Promise<HTMLImageElement | null>>();
  private readonly whiteSilhouettes = new Map<string, HTMLCanvasElement>();

  get(key: string): HTMLImageElement | null {
    const img = this.images.get(key);
    if (img && img.complete && img.naturalWidth > 0) {
      return img;
    }
    if (!this.loading.has(key)) {
      this.load(key);
    }
    return null;
  }

  getWhiteSilhouette(key: string): HTMLCanvasElement | null {
    const cached = this.whiteSilhouettes.get(key);
    if (cached) {
      return cached;
    }
    const img = this.get(key);
    if (!img || typeof document === 'undefined') {
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    this.whiteSilhouettes.set(key, canvas);
    return canvas;
  }

  getCombinedRockSilhouette(primaryKey: string, chunkKey: string | null): HTMLCanvasElement | null {
    if (!chunkKey) {
      return this.getWhiteSilhouette(primaryKey);
    }
    const cacheKey = `${primaryKey}+${chunkKey}`;
    const cached = this.whiteSilhouettes.get(cacheKey);
    if (cached) {
      return cached;
    }
    const primaryImg = this.get(primaryKey);
    const chunkImg = this.get(chunkKey);
    if (!primaryImg || typeof document === 'undefined') {
      return null;
    }
    if (!chunkImg) {
      return this.getWhiteSilhouette(primaryKey);
    }
    const pad = 16;
    const baseW = primaryImg.naturalWidth;
    const baseH = primaryImg.naturalHeight;
    const canvas = document.createElement('canvas');
    canvas.width = baseW + pad * 2;
    canvas.height = baseH + pad * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }
    const cx = canvas.width * 0.5;
    const cy = canvas.height * 0.5;
    ctx.drawImage(primaryImg, cx - baseW * 0.5, cy - baseH * 0.5, baseW, baseH);
    const chunkW = baseW * 0.86 * (chunkImg.naturalWidth / 192);
    const chunkH = baseH * 0.86 * (chunkImg.naturalHeight / 151);
    ctx.drawImage(chunkImg, cx - chunkW * 0.5, cy - chunkH * 0.5, chunkW, chunkH);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    this.whiteSilhouettes.set(cacheKey, canvas);
    return canvas;
  }

  load(key: string): Promise<HTMLImageElement | null> {
    const existing = this.images.get(key);
    if (existing && existing.complete && existing.naturalWidth > 0) {
      return Promise.resolve(existing);
    }
    const inflight = this.loading.get(key);
    if (inflight) {
      return inflight;
    }
    const promise = new Promise<HTMLImageElement | null>((resolve) => {
      if (typeof Image === 'undefined') {
        resolve(null);
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.images.set(key, img);
        this.loading.delete(key);
        resolve(img);
      };
      img.onerror = () => {
        this.loading.delete(key);
        resolve(null);
      };
      img.src = getSpriteUrl(key);
    });
    this.loading.set(key, promise);
    return promise;
  }

  preload(keys: readonly string[]): Promise<void> {
    return Promise.all(keys.map((key) => this.load(key))).then(() => undefined);
  }
}

export const sharedSpriteCache = new SpriteCache();
