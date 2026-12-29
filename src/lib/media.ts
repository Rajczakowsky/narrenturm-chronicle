import { existsSync } from 'node:fs';
import { join } from 'node:path';
import manifestJson from '../data/media-manifest.json';

const EXTENSIONS = ['.webp', '.jpg', '.png'] as const;

/** One synced image, written by `npm run media:sync`. */
export type MediaManifestEntry = {
  /** Short content hash of the source file; part of the R2 path, so a changed image gets a new URL. */
  hash: string;
  /** Widths (px) of the uploaded WebP variants, ascending. */
  widths: number[];
  /** Source image size in px. */
  width: number;
  height: number;
};

type MediaManifest = Record<string, MediaManifestEntry> & {
  /** Legacy format `{ "keys": [] }`, still treated as an empty manifest. */
  keys?: string[];
};

const manifest = manifestJson as MediaManifest;

const manifestEntries: Record<string, MediaManifestEntry> = Object.fromEntries(
  Object.entries(manifest).filter(
    ([key, value]) => key !== 'keys' && value !== null && typeof value === 'object' && 'hash' in (value as object),
  ),
) as Record<string, MediaManifestEntry>;

const legacyKeys = Array.isArray(manifest.keys) ? manifest.keys : [];
const manifestEmpty = Object.keys(manifestEntries).length === 0 && legacyKeys.length === 0;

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

function mediaBase(): string {
  return String(import.meta.env.PUBLIC_MEDIA_BASE ?? '').replace(/\/$/, '');
}

/** Production URL of one variant: `PUBLIC_MEDIA_BASE/<key>/<hash>/<w>.webp`. */
function variantUrl(key: string, entry: MediaManifestEntry, width: number): string | null {
  const base = mediaBase();
  if (!base) return null;
  return `${base}/${key}/${entry.hash}/${width}.webp`;
}

/** The uploaded width used as the default `src`: 800 when present, otherwise the largest. */
function defaultWidth(entry: MediaManifestEntry): number {
  if (entry.widths.includes(800)) return 800;
  return Math.max(...entry.widths);
}

/**
 * Resolve a logical media key to a URL.
 * An empty manifest in dev probes `public/dev-media/<key>.webp|.jpg|.png`.
 * A hyphenated role (`books/narrenturm-hero`) also probes `books/narrenturm/hero.*`,
 * which is how the local paintings are filed.
 * Production uses `PUBLIC_MEDIA_BASE/<key>/<hash>/<w>.webp` for keys listed in the manifest
 * (or `PUBLIC_MEDIA_BASE/<key>/800.webp` while the manifest is empty, or in the legacy format).
 * Anything unresolved returns null so the frame can show a placeholder.
 */
export function resolveMediaSrc(key: string): string | null {
  if (!manifestEmpty && !(key in manifestEntries) && !legacyKeys.includes(key)) return null;

  if (import.meta.env.DEV && manifestEmpty) {
    return findDevFile(key);
  }

  if (import.meta.env.DEV) {
    return findDevFile(key) ?? `/dev-media/${key}.webp`;
  }

  const entry = manifestEntries[key];
  if (entry) return variantUrl(key, entry, defaultWidth(entry));

  const base = mediaBase();
  if (!base) return null;
  return `${base}/${key}/800.webp`;
}

/**
 * Responsive sources for a key, for `srcset`.
 * Returns null when the key is not in the manifest (dev files, empty manifest, or missing image).
 */
export function getMediaSources(
  key: string,
): { src: string; srcset: string; widths: number[]; width: number; height: number } | null {
  const entry = manifestEntries[key];
  if (!entry || entry.widths.length === 0) return null;
  const src = variantUrl(key, entry, defaultWidth(entry));
  if (!src) return null;
  const widths = [...entry.widths].sort((a, b) => a - b);
  const srcset = widths.map((w) => `${variantUrl(key, entry, w)} ${w}w`).join(', ');
  return { src, srcset, widths, width: entry.width, height: entry.height };
}

/** Whether an optional image, such as a battle side flag, is actually available. */
export function hasMedia(key: string): boolean {
  if (!resolveMediaSrc(key)) return false;

  // An empty manifest makes production resolveMediaSrc return a URL for any key.
  // Keep checking the local file, as before, until media has been synced.
  if (manifestEmpty) {
    return EXTENSIONS.some((ext) =>
      existsSync(join(process.cwd(), 'public', 'dev-media', `${key}${ext}`)),
    );
  }

  if (import.meta.env.DEV) return findDevFile(key) !== null;

  return Object.hasOwn(manifestEntries, key) || legacyKeys.includes(key);
}

/** Manifest entry for a key, or null when the key has not been synced. */
export function getMediaEntry(key: string): MediaManifestEntry | null {
  return manifestEntries[key] ?? null;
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
