import { existsSync } from 'node:fs';
import { join } from 'node:path';
import manifestJson from '../data/media-manifest.json';

const EXTENSIONS = ['.webp', '.jpg', '.png'] as const;

type MediaManifest = { keys?: string[] };

const manifest = manifestJson as MediaManifest;

/** Logical key for `images/characters/<slug>/<slot>`, without an extension. */
export function characterMedia(slug: string, slot: string): string {
  return `characters/${slug}/${slot}`;
}

/** Logical key for `images/places/<slug>/<slot>`, without an extension. */
export function placeMedia(slug: string, slot: string): string {
  return `places/${slug}/${slot}`;
}

/** Logical key for `images/factions/<slug>/<slot>`, without an extension. */
export function factionMedia(slug: string, slot: string): string {
  return `factions/${slug}/${slot}`;
}

/** Logical key for `images/books/<slug>/<slot>`, without an extension. */
export function bookMedia(slug: string, slot: string): string {
  return `books/${slug}/${slot}`;
}

/** Logical key for `images/battles/<slug>/<slot>`, without an extension. */
export function battleMedia(slug: string, slot: string): string {
  return `battles/${slug}/${slot}`;
}

/**
 * Resolve a logical media key to a URL.
 * An empty manifest in dev probes `public/dev-media/<key>.webp|.jpg|.png`.
 * A hyphenated role (`books/narrenturm-hero`) also probes `books/narrenturm/hero.*`,
 * which is how the local paintings are filed.
 * Production uses `PUBLIC_MEDIA_BASE/<key>/800.webp` for keys listed in the manifest.
 * Anything unresolved returns null so the frame can show a placeholder.
 */
export function resolveMediaSrc(key: string): string | null {
  const keys = manifest.keys ?? [];
  const manifestEmpty = keys.length === 0;
  if (!manifestEmpty && !keys.includes(key)) return null;

  if (import.meta.env.DEV && manifestEmpty) {
    return findDevFile(key);
  }

  if (import.meta.env.DEV) {
    return findDevFile(key) ?? `/dev-media/${key}.webp`;
  }

  const base = String(import.meta.env.PUBLIC_MEDIA_BASE ?? '').replace(/\/$/, '');
  if (!base) return null;
  return `${base}/${key}/800.webp`;
}

function findDevFile(key: string): string | null {
  const candidates = [key];
  const hyphenatedRole = key.match(/^(.*)-([^/]+)$/);
  if (hyphenatedRole) candidates.push(`${hyphenatedRole[1]}/${hyphenatedRole[2]}`);

  for (const candidate of candidates) {
    for (const ext of EXTENSIONS) {
      const relative = `${candidate}${ext}`;
      const absolute = join(process.cwd(), 'public', 'dev-media', relative);
      if (existsSync(absolute)) return `/dev-media/${relative}`;
    }
  }
  return null;
}
