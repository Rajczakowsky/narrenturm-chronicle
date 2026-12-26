import { getCollection, getEntry, type CollectionEntry } from 'astro:content';

export const COLLECTIONS = [
  'books',
  'characters',
  'whos-who',
  'places',
  'battles',
  'factions',
] as const;

export type CollectionName = (typeof COLLECTIONS)[number];

const COLLECTION_PATH: Record<CollectionName, string> = {
  books: '/ksiazki',
  characters: '/postacie',
  'whos-who': '/kto-jest-kim',
  places: '/miejsca',
  battles: '/bitwy',
  factions: '/frakcje',
};

export type ContentRef = { collection: CollectionName; id: string };

export function hrefFor(collection: CollectionName, id: string): string {
  // Who's Who is one page; each entry is a card anchor on /kto-jest-kim.
  if (collection === 'whos-who') return `${COLLECTION_PATH[collection]}#${id}`;
  return `${COLLECTION_PATH[collection]}/${id}`;
}

export function asRef(value: unknown): ContentRef | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as { collection?: unknown; id?: unknown };
  if (typeof candidate.collection !== 'string' || typeof candidate.id !== 'string') return null;
  if (!COLLECTIONS.includes(candidate.collection as CollectionName)) return null;
  return { collection: candidate.collection as CollectionName, id: candidate.id };
}

/** Slug from a bare string or from `{ collection, id }`. */
export function refId(value: unknown): string | null {
  if (typeof value === 'string') {
    const id = value.trim();
    return id.length > 0 ? id : null;
  }
  return asRef(value)?.id ?? null;
}

const knownIds = new Map<CollectionName, Set<string>>();

async function collectionHas(collection: CollectionName, id: string): Promise<boolean> {
  let ids = knownIds.get(collection);
  if (!ids) {
    const entries = await getCollection(collection);
    ids = new Set(entries.map((entry) => entry.id));
    knownIds.set(collection, ids);
  }
  return ids.has(id);
}

/**
 * Resolve a slug at render time.
 * Pass the collection a bare slug belongs to. A field that spans several
 * collections takes that list; `{ collection, id }` uses its own collection.
 * `getEntry` loads a hit. A missing slug is not passed to `getEntry`, because
 * Astro warns on every absent id, and the caller renders plain text instead.
 */
export async function resolveRef(
  value: unknown,
  hint: CollectionName | readonly CollectionName[],
): Promise<CollectionEntry<CollectionName> | null> {
  const explicit = asRef(value);
  const id = explicit?.id ?? refId(value);
  if (!id) return null;

  const order = explicit ? [explicit.collection] : typeof hint === 'string' ? [hint] : [...hint];
  for (const collection of order) {
    if (!(await collectionHas(collection, id))) continue;
    const entry = await getEntry(collection, id);
    if (entry) return entry as CollectionEntry<CollectionName>;
  }
  return null;
}

export function entryTitle(entry: CollectionEntry<CollectionName>): string {
  switch (entry.collection) {
    case 'books':
      return entry.data.title;
    case 'characters':
      return entry.data.banner.name;
    case 'whos-who':
      return entry.data.name;
    case 'places':
      return entry.data.banner.name;
    case 'battles':
      return entry.data.banner.name;
    case 'factions':
      return entry.data.banner.name;
  }
}

export function entryHref(entry: CollectionEntry<CollectionName>): string {
  return hrefFor(entry.collection, entry.id);
}

export function paragraphs(text: string | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}
