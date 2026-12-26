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

/** Other entries that point at this id. Dangling references still match on id. */
export async function backlinks(id: string): Promise<CollectionEntry<CollectionName>[]> {
  const found: CollectionEntry<CollectionName>[] = [];
  const seen = new Set<string>();

  const add = (entry: CollectionEntry<CollectionName>) => {
    const key = `${entry.collection}:${entry.id}`;
    if (entry.id === id || seen.has(key)) return;
    seen.add(key);
    found.push(entry);
  };

  const pointsAt = (value: unknown) => refId(value) === id;

  for (const book of await getCollection('books')) {
    const data = book.data;
    const hit =
      data.inThisBook.characters.some((item) => pointsAt(item.character)) ||
      data.inThisBook.places.some((item) => pointsAt(item.place)) ||
      data.inThisBook.battles.some((item) => pointsAt(item.battle)) ||
      data.inThisBook.factions.some((item) => pointsAt(item.faction)) ||
      (data.nextVolume ? pointsAt(data.nextVolume.book) : false);
    if (hit) add(book);
  }

  for (const place of await getCollection('places')) {
    if (place.data.whoYoullMeet?.some((item) => pointsAt(item.character))) add(place);
  }

  for (const battle of await getCollection('battles')) {
    if (pointsAt(battle.data.banner.place)) add(battle);
  }

  for (const faction of await getCollection('factions')) {
    const hit =
      faction.data.whoYoullMeet?.some((item) => pointsAt(item.person)) ||
      faction.data.relations?.some((item) => pointsAt(item.faction));
    if (hit) add(faction);
  }

  for (const card of await getCollection('whos-who')) {
    if (card.data.related?.some((item) => pointsAt(item))) add(card);
  }

  for (const character of await getCollection('characters')) {
    if (character.data.relations?.some((item) => pointsAt(item.faction))) add(character);
  }

  return found;
}

export function paragraphs(text: string | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}
