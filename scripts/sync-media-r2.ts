#!/usr/bin/env node
/**
 * Sync referenced site images to Cloudflare R2.
 *
 *   npm run media:sync -- [--dry-run] [--force] [--prune] [--delete] [--src <dir>] [--list-keys]
 *
 * - Collects every media key the site references (content YAML + keys built in code).
 * - Finds <MEDIA_SRC>/<key>.webp|.jpg|.jpeg|.png (MEDIA_SRC env/arg, default ../images).
 * - Converts each source to 400/800/1600w WebP (never upscaled) and uploads to
 *   <key>/<hash>/<w>.webp with immutable cache headers.
 * - Writes src/data/media-manifest.json, which src/lib/media.ts reads.
 *
 * Runs on Node >= 22.18 (native TypeScript). See AGENTS.md "Media sync to R2".
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST_PATH = join(ROOT, 'src', 'data', 'media-manifest.json');
const CONTENT_DIR = join(ROOT, 'src', 'content');
const SRC_DIR = join(ROOT, 'src');
const TARGET_WIDTHS = [400, 800, 1600] as const;
const WEBP_QUALITY = 82;
const HASH_LENGTH = 10;
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const CONTENT_TYPE = 'image/webp';
const SOURCE_EXTENSIONS = ['.webp', '.jpg', '.jpeg', '.png'];
const DEFAULT_BUCKET = 'narrenturm-media';

/**
 * Keys referenced by code that is not on main yet, or that a scanner could miss.
 * Harmless once the code lands: duplicates are merged.
 */
const EXTRA_KEYS = [
  'books/hero', // /ksiazki hero (books index redesign)
  'site/battle-fallback',
  'site/place-fallback',
];

const KEY_PREFIXES = ['characters', 'places', 'factions', 'books', 'battles', 'site', 'whos-who', 'map'];
const KEY_RE = new RegExp(`^(?:${KEY_PREFIXES.join('|')})/[a-z0-9][a-z0-9/_-]*$`);

type ManifestEntry = {
  hash: string;
  widths: number[];
  width: number;
  height: number;
};
type Manifest = Record<string, ManifestEntry>;

type Options = {
  dryRun: boolean;
  force: boolean;
  prune: boolean;
  delete: boolean;
  listKeys: boolean;
  src?: string;
};

function parseArgs(argv: string[]): Options {
  const opts: Options = { dryRun: false, force: false, prune: false, delete: false, listKeys: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--prune') opts.prune = true;
    else if (arg === '--delete') opts.delete = true;
    else if (arg === '--list-keys') opts.listKeys = true;
    else if (arg === '--src') opts.src = argv[++i];
    else if (arg.startsWith('--src=')) opts.src = arg.slice('--src='.length);
    else if (arg === '--help' || arg === '-h') {
      console.log(
        [
          'Usage: npm run media:sync -- [options]',
          '  --dry-run     Show what would happen; upload and write nothing.',
          '  --force       Re-convert and re-upload every referenced image.',
          '  --prune       List old hash folders in the bucket that the manifest no longer uses.',
          '  --delete      Together with --prune: actually delete those old objects.',
          '  --src <dir>   Images folder (overrides MEDIA_SRC; default ../images).',
          '  --list-keys   Print every referenced media key and exit.',
        ].join('\n'),
      );
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(1);
    }
  }
  if (opts.delete && !opts.prune) {
    console.error('--delete only works together with --prune.');
    process.exit(1);
  }
  return opts;
}

function loadDotEnv(): void {
  const envPath = join(ROOT, '.env');
  if (!existsSync(envPath)) return;
  try {
    process.loadEnvFile(envPath);
  } catch (error) {
    console.warn(`Could not read .env: ${(error as Error).message}`);
  }
}

/* ------------------------------------------------------------------ */
/* Collect referenced keys                                             */
/* ------------------------------------------------------------------ */

function walk(dir: string, skipUnderscore = false): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skipUnderscore && entry.name.startsWith('_')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, skipUnderscore));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function collectYamlStrings(value: unknown, out: string[]): void {
  if (typeof value === 'string') out.push(value.trim());
  else if (Array.isArray(value)) for (const item of value) collectYamlStrings(item, out);
  else if (value && typeof value === 'object')
    for (const item of Object.values(value as Record<string, unknown>)) collectYamlStrings(item, out);
}

function readYaml(path: string): Record<string, unknown> {
  const data = parseYaml(readFileSync(path, 'utf8'));
  return data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
}

function slugOf(path: string): string {
  return basename(path, extname(path));
}

function asArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

const TOME_SLOT: Record<string, string> = { I: 'tom-1', II: 'tom-2', III: 'tom-3' };

export function collectReferencedKeys(): { keys: Map<string, Set<string>>; notes: string[] } {
  const keys = new Map<string, Set<string>>();
  const notes: string[] = [];
  const add = (key: string | undefined, why: string) => {
    if (!key || !KEY_RE.test(key)) return;
    if (!keys.has(key)) keys.set(key, new Set());
    keys.get(key)!.add(why);
  };

  // 1. Explicit keys written in content YAML (heroMedia, banner.media, portrait overrides, autor hero...).
  for (const file of walk(CONTENT_DIR).filter((f) => /\.ya?ml$/.test(f))) {
    const strings: string[] = [];
    collectYamlStrings(readYaml(file), strings);
    for (const s of strings) add(s, `yaml:${relative(ROOT, file)}`);
  }

  // 2. Literal keys written in code ('site/home-hero', 'places/region-oder', ...).
  for (const file of walk(SRC_DIR).filter((f) => /\.(astro|ts|tsx|js|mjs)$/.test(f))) {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(/['"`]([a-z0-9][a-z0-9/_-]*)['"`]/g)) {
      add(match[1], `code:${relative(ROOT, file)}`);
    }
  }

  // 3. Keys built in code from slugs and entry order.
  const contentPl = join(CONTENT_DIR, 'pl');
  const entries = (collection: string) =>
    walk(join(contentPl, collection))
      .filter((f) => /\.ya?ml$/.test(f))
      .map((f) => ({ id: slugOf(f), data: readYaml(f) }));

  const roadSlots = (data: Record<string, unknown>) =>
    asArray(data.road)
      .map((tome) => TOME_SLOT[String(tome.tome)])
      .filter((slot): slot is string => Boolean(slot));

  for (const { id, data } of entries('characters')) {
    const base = `characters/${id}`;
    for (const slot of ['hero', 'portrait', 'quote', 'full-body', 'half-body']) add(`${base}/${slot}`, 'characters');
    for (const slot of roadSlots(data)) {
      add(`${base}/${slot}`, 'characters road');
      add(`${base}/${slot}-scene`, 'characters road');
    }
  }

  for (const { id } of entries('whos-who')) add(`characters/${id}/portrait`, 'whos-who');

  // Circle strips on /postacie: ids from the CIRCLES list in that page.
  const postacieIndex = join(SRC_DIR, 'pages', 'postacie', 'index.astro');
  if (existsSync(postacieIndex)) {
    const text = readFileSync(postacieIndex, 'utf8');
    const block = /const CIRCLES[^=]*=\s*\[([\s\S]*?)\n\];/.exec(text)?.[1] ?? '';
    const ids = [...block.matchAll(/id:\s*'([^']+)'/g)].map((m) => m[1]);
    if (ids.length === 0) notes.push('Could not read CIRCLES ids from src/pages/postacie/index.astro.');
    for (const id of ids) add(`characters/circles/${id}`, 'postacie circles');
  }

  for (const { id, data } of entries('places')) {
    const base = `places/${id}`;
    for (const slot of ['hero', 'quote', 'map']) add(`${base}/${slot}`, 'places');
    for (const slot of roadSlots(data)) {
      add(`${base}/${slot}`, 'places road');
      add(`${base}/${slot}-scene`, 'places road');
    }
  }

  for (const { id, data } of entries('factions')) {
    const base = `factions/${id}`;
    for (const slot of ['hero', 'goals', 'arms', 'banner']) add(`${base}/${slot}`, 'factions');
    if (data.quote) add(`${base}/quote`, 'factions');
    for (const slot of roadSlots(data)) {
      add(`${base}/${slot}`, 'factions road');
      add(`${base}/${slot}-scene`, 'factions road');
    }
    asArray(data.branches).forEach((_, index) => {
      add(`${base}/branch-${index + 1}`, 'factions branches');
      add(`${base}/branch-${index + 1}-scene`, 'factions branches');
    });
  }

  for (const { id, data } of entries('battles')) {
    const base = `battles/${id}`;
    add(`${base}/hero`, 'battles');
    asArray(data.phases).forEach((_, index) => add(`${base}/phase-${index + 1}`, 'battles phases'));
    const whoFought = (data.whoFought ?? {}) as Record<string, unknown>;
    asArray(whoFought.sides).forEach((_, index) => add(`${base}/side-${index + 1}`, 'battles sides'));
  }

  for (const { id, data } of entries('books')) {
    const base = `books/${id}`;
    for (const slot of ['hero', 'quote']) add(`${base}/${slot}`, 'books');
    for (const act of asArray(data.plotActs)) {
      if (act.number !== undefined) add(`${base}/act-${act.number}`, 'books acts');
    }
  }

  for (const key of EXTRA_KEYS) add(key, 'extra');
  return { keys, notes };
}

/* ------------------------------------------------------------------ */
/* Local files                                                         */
/* ------------------------------------------------------------------ */

type DiskFile = { key: string; path: string; rel: string };

function scanDisk(srcDir: string): Map<string, DiskFile[]> {
  const byKey = new Map<string, DiskFile[]>();
  for (const path of walk(srcDir, true)) {
    const ext = extname(path).toLowerCase();
    if (!SOURCE_EXTENSIONS.includes(ext)) continue;
    const rel = relative(srcDir, path).split(sep).join('/');
    const key = rel.slice(0, rel.length - extname(rel).length);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key)!.push({ key, path, rel });
  }
  return byKey;
}

/** Same alias as src/lib/media.ts: books/narrenturm-hero also matches books/narrenturm/hero.*. */
function aliasOf(key: string): string | null {
  const match = /^(.*)-([^/]+)$/.exec(key);
  return match ? `${match[1]}/${match[2]}` : null;
}

function pickFile(files: DiskFile[]): { file: DiskFile; duplicates: DiskFile[] } {
  const sorted = [...files].sort(
    (a, b) => SOURCE_EXTENSIONS.indexOf(extname(a.path).toLowerCase()) - SOURCE_EXTENSIONS.indexOf(extname(b.path).toLowerCase()),
  );
  return { file: sorted[0], duplicates: sorted.slice(1) };
}

/* ------------------------------------------------------------------ */
/* Manifest                                                            */
/* ------------------------------------------------------------------ */

function readManifest(): { manifest: Manifest; legacy: boolean } {
  if (!existsSync(MANIFEST_PATH)) return { manifest: {}, legacy: false };
  const raw = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as Record<string, unknown>;
  if (Array.isArray(raw.keys)) return { manifest: {}, legacy: (raw.keys as unknown[]).length > 0 };
  const manifest: Manifest = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value && typeof value === 'object' && typeof (value as ManifestEntry).hash === 'string') {
      manifest[key] = value as ManifestEntry;
    }
  }
  return { manifest, legacy: false };
}

function serializeManifest(manifest: Manifest): string {
  const sorted: Manifest = {};
  for (const key of Object.keys(manifest).sort()) {
    const e = manifest[key];
    sorted[key] = { hash: e.hash, widths: [...e.widths].sort((a, b) => a - b), width: e.width, height: e.height };
  }
  return JSON.stringify(sorted, null, 2) + '\n';
}

/* ------------------------------------------------------------------ */
/* Conversion                                                          */
/* ------------------------------------------------------------------ */

type Variant = { width: number; body: Buffer };

async function convert(path: string): Promise<{ hash: string; width: number; height: number; variants: Variant[] }> {
  const source = readFileSync(path);
  const hash = createHash('sha256').update(source).digest('hex').slice(0, HASH_LENGTH);
  const meta = await sharp(source).rotate().metadata();
  const swapped = (meta.orientation ?? 1) >= 5;
  const width = (swapped ? meta.height : meta.width) ?? 0;
  const height = (swapped ? meta.width : meta.height) ?? 0;
  if (!width || !height) throw new Error(`Could not read image size: ${path}`);

  const targets = TARGET_WIDTHS.filter((w) => w < width);
  const widths = [...targets, Math.min(width, TARGET_WIDTHS[TARGET_WIDTHS.length - 1])];
  // Sources narrower than 400 get a single variant at their own width; wider ones are capped at 1600.
  const unique = [...new Set(widths)].sort((a, b) => a - b);

  const variants: Variant[] = [];
  for (const w of unique) {
    const body = await sharp(source)
      .rotate()
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();
    const info = await sharp(body).metadata();
    variants.push({ width: info.width ?? w, body });
  }
  return { hash, width, height, variants };
}

/* ------------------------------------------------------------------ */
/* R2                                                                  */
/* ------------------------------------------------------------------ */

type Store = {
  put(key: string, body: Buffer): Promise<void>;
  list(): Promise<string[]>;
  remove(keys: string[]): Promise<void>;
};

async function createStore(): Promise<Store> {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET || DEFAULT_BUCKET;
  const missing = [
    !accountId && 'R2_ACCOUNT_ID',
    !accessKeyId && 'R2_ACCESS_KEY_ID',
    !secretAccessKey && 'R2_SECRET_ACCESS_KEY',
  ].filter(Boolean);
  if (missing.length) {
    throw new Error(`Missing ${missing.join(', ')} in the environment or .env (not needed for --dry-run).`);
  }
  const { S3Client, PutObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } = await import('@aws-sdk/client-s3');
  const client = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT || `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: accessKeyId!, secretAccessKey: secretAccessKey! },
  });
  return {
    async put(key, body) {
      await client.send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: CONTENT_TYPE, CacheControl: CACHE_CONTROL }),
      );
    },
    async list() {
      const keys: string[] = [];
      let token: string | undefined;
      do {
        const page = await client.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }));
        for (const obj of page.Contents ?? []) if (obj.Key) keys.push(obj.Key);
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token);
      return keys;
    },
    async remove(keys) {
      for (let i = 0; i < keys.length; i += 1000) {
        await client.send(
          new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })) } }),
        );
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

function printList(title: string, items: string[]): void {
  console.log(`\n${title} (${items.length})`);
  for (const item of items) console.log(`  ${item}`);
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  loadDotEnv();

  const { keys: referenced, notes } = collectReferencedKeys();
  const referencedKeys = [...referenced.keys()].sort();

  if (opts.listKeys) {
    for (const key of referencedKeys) console.log(`${key}\t${[...referenced.get(key)!].join(', ')}`);
    console.error(`${referencedKeys.length} referenced keys`);
    return;
  }

  const srcDir = resolve(ROOT, opts.src ?? process.env.MEDIA_SRC ?? '../images');
  if (!existsSync(srcDir) || !statSync(srcDir).isDirectory()) {
    console.error(`Images folder not found: ${srcDir}\nSet MEDIA_SRC or pass --src <dir>.`);
    process.exit(1);
  }

  const disk = scanDisk(srcDir);
  const { manifest: previous, legacy } = readManifest();
  if (legacy) console.warn('Existing manifest uses the old { "keys": [...] } format; it will be replaced.');

  console.log(`Images folder: ${srcDir}`);
  console.log(`Referenced keys: ${referencedKeys.length}${opts.dryRun ? '  (dry run: nothing will be uploaded or written)' : ''}`);

  const next: Manifest = {};
  const uploaded: string[] = [];
  const unchanged: string[] = [];
  const missing: string[] = [];
  const keptStale: string[] = [];
  const warnings: string[] = [...notes];
  const usedFiles = new Set<string>();
  let store: Store | null = null;
  const getStore = async () => (store ??= await createStore());

  for (const key of referencedKeys) {
    let candidates = disk.get(key);
    let aliasUsed: string | null = null;
    if (!candidates) {
      const alias = aliasOf(key);
      if (alias && disk.has(alias)) {
        candidates = disk.get(alias);
        aliasUsed = alias;
      }
    }
    if (!candidates) {
      missing.push(key);
      if (previous[key]) {
        next[key] = previous[key];
        keptStale.push(key);
      }
      continue;
    }
    const { file, duplicates } = pickFile(candidates);
    usedFiles.add(file.rel);
    for (const dup of duplicates) usedFiles.add(dup.rel);
    if (duplicates.length) {
      warnings.push(`${key}: several files (${candidates.map((c) => c.rel).join(', ')}); using ${file.rel}`);
    }
    if (aliasUsed) warnings.push(`${key}: using ${file.rel} (hyphen alias, same rule as dev-media)`);

    const converted = await convert(file.path);
    const entry: ManifestEntry = {
      hash: converted.hash,
      widths: converted.variants.map((v) => v.width),
      width: converted.width,
      height: converted.height,
    };
    const before = previous[key];
    const same =
      before &&
      before.hash === entry.hash &&
      JSON.stringify([...before.widths].sort((a, b) => a - b)) === JSON.stringify(entry.widths);
    if (same && !opts.force) {
      next[key] = before;
      unchanged.push(key);
      continue;
    }

    const label = `${key}  ->  ${key}/${entry.hash}/{[${entry.widths.join(',')}]}.webp  (${file.rel}, ${entry.width}x${entry.height})`;
    if (!opts.dryRun) {
      const s3 = await getStore();
      for (const variant of converted.variants) await s3.put(`${key}/${entry.hash}/${variant.width}.webp`, variant.body);
    }
    next[key] = entry;
    uploaded.push(label);
  }

  const unused = [...disk.values()]
    .flat()
    .filter((f) => !usedFiles.has(f.rel))
    .map((f) => f.rel)
    .sort();

  const serialized = serializeManifest(next);
  const currentText = existsSync(MANIFEST_PATH) ? readFileSync(MANIFEST_PATH, 'utf8') : '';
  const manifestChanged = serialized !== currentText;
  if (!opts.dryRun && manifestChanged) writeFileSync(MANIFEST_PATH, serialized);

  printList(opts.dryRun ? 'Would upload' : 'Uploaded', uploaded);
  printList('Unchanged (skipped)', unchanged);
  printList('Referenced keys with no image', missing);
  if (keptStale.length) printList('Missing locally but kept from the previous manifest', keptStale);
  printList('Files on disk that nothing references', unused);
  if (warnings.length) printList('Notes', warnings);

  if (opts.prune) {
    const s3 = await getStore();
    const objects = await s3.list();
    const live = new Set<string>();
    for (const [key, entry] of Object.entries(next)) for (const w of entry.widths) live.add(`${key}/${entry.hash}/${w}.webp`);
    const stale = objects.filter((obj) => /\/[0-9a-f]{6,}\/\d+\.webp$/.test(obj) && !live.has(obj)).sort();
    printList('Old objects in the bucket not used by the new manifest', stale);
    if (stale.length && opts.delete) {
      if (opts.dryRun) console.log('\nDry run: nothing deleted.');
      else {
        await s3.remove(stale);
        console.log(`\nDeleted ${stale.length} old objects.`);
      }
    } else if (stale.length) {
      console.log('\nNothing deleted. Re-run with --prune --delete to remove them.');
    }
  }

  console.log(
    `\nManifest: ${Object.keys(next).length} keys, ${manifestChanged ? (opts.dryRun ? 'would be updated' : 'updated') : 'unchanged'} (${relative(ROOT, MANIFEST_PATH)})`,
  );
  if (!opts.dryRun && manifestChanged) console.log('Commit src/data/media-manifest.json so the deployed site uses the new URLs.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
