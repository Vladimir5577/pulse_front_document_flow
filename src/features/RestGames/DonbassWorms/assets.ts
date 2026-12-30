import { IT_CHARACTER_CLASSES } from './characters';
import { getDonbassMapSpec } from './maps';
import type { DonbassMapId, ItCharacterClassId } from './types';

export interface WormsAssetBundle {
  background: HTMLImageElement | null;
  terrain: HTMLImageElement | null;
  characters: Partial<Record<ItCharacterClassId, HTMLImageElement>>;
  gravestone: HTMLImageElement | null;
  crateWeapon: HTMLImageElement | null;
  crateMedkit: HTMLImageElement | null;
  barrel: HTMLImageElement | null;
  mine: HTMLImageElement | null;
}

const IMAGE_CACHE = new Map<string, HTMLImageElement>();

function loadCachedImage(path: string, onLoaded: () => void): HTMLImageElement | null {
  if (typeof Image === 'undefined') {
    return null;
  }
  const existing = IMAGE_CACHE.get(path);
  if (existing) {
    if (!existing.complete) {
      existing.addEventListener('load', onLoaded, { once: true });
    }
    return existing;
  }
  const image = new Image();
  image.decoding = 'async';
  image.addEventListener('load', onLoaded, { once: true });
  image.src = path;
  IMAGE_CACHE.set(path, image);
  return image;
}

export function loadWormsAssetBundle(
  mapId: DonbassMapId,
  onAssetReady: () => void,
): WormsAssetBundle {
  const mapSpec = getDonbassMapSpec(mapId);
  const characters: Partial<Record<ItCharacterClassId, HTMLImageElement>> = {};
  for (const characterClass of IT_CHARACTER_CLASSES) {
    const sprite = loadCachedImage(characterClass.spritePath, onAssetReady);
    if (sprite) {
      characters[characterClass.id] = sprite;
    }
  }

  return {
    background: loadCachedImage(mapSpec.backgroundPath, onAssetReady),
    terrain: loadCachedImage(mapSpec.terrainPath, onAssetReady),
    characters,
    gravestone: loadCachedImage('/games/donbass-worms/sprites/prop_gravestone.png', onAssetReady),
    crateWeapon: loadCachedImage('/games/donbass-worms/sprites/prop_crate_weapon.png', onAssetReady),
    crateMedkit: loadCachedImage('/games/donbass-worms/sprites/prop_crate_medkit.png', onAssetReady),
    barrel: loadCachedImage('/games/donbass-worms/sprites/prop_barrel.png', onAssetReady),
    mine: loadCachedImage('/games/donbass-worms/sprites/prop_mine.png', onAssetReady),
  };
}
