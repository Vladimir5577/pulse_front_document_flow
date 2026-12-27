const SPRITE_BASE_PATH = '/games/keep-on-mining/sprites/';

export function getSpriteUrl(key: string): string {
  return `${SPRITE_BASE_PATH}${key}.webp`;
}

export class SpriteCache {
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly loading = new Map<string, Promise<HTMLImageElement | null>>();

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
