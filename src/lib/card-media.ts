import { getCollection, type CollectionEntry } from 'astro:content';
import { battleMedia, hasMedia, placeMedia } from './media';

export const BATTLE_FALLBACK = 'site/battle-fallback';
export const PLACE_FALLBACK = 'site/place-fallback';

function firstAvailable(...keys: (string | undefined)[]): string | null {
  return keys.find((key): key is string => Boolean(key && hasMedia(key))) ?? null;
}

export function isGenericCardMedia(key: string | null | undefined): boolean {
  return key === BATTLE_FALLBACK || key === PLACE_FALLBACK;
}

export function placeCardMedia(key?: string | null): string | null {
  return firstAvailable(key ?? undefined, PLACE_FALLBACK);
}

/** Battle hero, then the hero of its linked place, then the generic battle image. */
export async function battleCardMediaResolver() {
  const places = new Map((await getCollection('places')).map((place) => [place.id, place]));
  return (battle: CollectionEntry<'battles'> | null | undefined): string | null => {
    if (battle) {
      const own = battleMedia(battle.id, 'hero');
      if (hasMedia(own)) return own;
      const place = battle.data.banner.place ? places.get(battle.data.banner.place) : undefined;
      if (place) return firstAvailable(placeMedia(place.id, 'hero'), BATTLE_FALLBACK);
    }
    return firstAvailable(BATTLE_FALLBACK);
  };
}
