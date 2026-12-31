import { getCollection } from 'astro:content';
import { allAliasNames } from './aliases';
import { characterMedia, hasMedia, resolveMediaSrc } from './media';

export const PORTRAIT_FALLBACK = 'site/portrait-fallback';
export const PORTRAIT_FALLBACK_GROUP = 'site/portrait-fallback-group';

export type PersonKind = 'person' | 'group';

export interface PortraitSubject {
  /** Explicit classification on the card itself; overrides the linked entry. */
  kind?: PersonKind;
  id?: string | null;
  href?: string;
  name?: string;
}

type PortraitInput = string | null | undefined | readonly (string | null | undefined)[];

const normalise = (value: string) => value.trim().toLocaleLowerCase('pl');

async function readIndex() {
  const [characters, who] = await Promise.all([getCollection('characters'), getCollection('whos-who')]);
  const byId = new Map<string, PersonKind>();
  const byMedia = new Map<string, PersonKind>();
  const byName = new Map<string, PersonKind>();

  const add = (id: string, key: string, names: string[], kind: PersonKind) => {
    byId.set(id, kind);
    byMedia.set(key, kind);
    byMedia.set(characterMedia(id, 'portrait'), kind);
    for (const name of names) byName.set(normalise(name), kind);
  };

  for (const entry of who) {
    const d = entry.data;
    add(entry.id, d.portrait ?? characterMedia(entry.id, 'portrait'), [d.name, ...allAliasNames(d.otherNames)], d.kind ?? 'person');
  }
  // Full character pages win over Who's Who cards with the same slug.
  for (const entry of characters) {
    const d = entry.data;
    add(entry.id, characterMedia(entry.id, 'portrait'), [d.banner.name, ...allAliasNames(d.banner.otherNames)], d.kind ?? 'person');
  }
  return { byId, byMedia, byName };
}

let cached: ReturnType<typeof readIndex> | undefined;

/** Determine whether a person or card represents a collective entry. */
export async function portraitKind(subject: PortraitSubject, keys: readonly string[] = []): Promise<PersonKind> {
  if (subject.kind) return subject.kind;
  const index = await (import.meta.env.DEV ? readIndex() : (cached ??= readIndex()));

  if (subject.id && index.byId.has(subject.id)) return index.byId.get(subject.id)!;

  const linked = subject.href?.match(/^\/(?:postacie\/|kto-jest-kim#)([^/?#]+)/);
  if (linked && index.byId.has(linked[1])) return index.byId.get(linked[1])!;

  for (const key of keys) {
    const kind = index.byMedia.get(key);
    if (kind) return kind;
  }
  return (subject.name && index.byName.get(normalise(subject.name))) || 'person';
}

export function portraitCandidates(portrait: PortraitInput): string[] {
  if (!portrait) return [];
  if (typeof portrait === 'string') return [portrait];
  return portrait.filter((key): key is string => Boolean(key));
}

/**
 * The entry's own portrait when available, otherwise the painted fallback for a person or a group.
 * A null key means neither image exists: render the previous placeholder.
 */
export function portraitKey(
  portrait: PortraitInput,
  isGroup = false,
  strict = false,
): { key: string | null; fallback: boolean } {
  for (const key of portraitCandidates(portrait)) {
    if (strict ? hasMedia(key) : Boolean(resolveMediaSrc(key))) return { key, fallback: false };
  }
  const fallback = isGroup ? PORTRAIT_FALLBACK_GROUP : PORTRAIT_FALLBACK;
  if (hasMedia(fallback)) return { key: fallback, fallback: true };
  return { key: null, fallback: false };
}

export async function resolvePortrait(portrait: PortraitInput, subject: PortraitSubject = {}, strict = false) {
  const own = portraitKey(portrait, false, strict);
  if (own.key && !own.fallback) return own;
  const kind = await portraitKind(subject, portraitCandidates(portrait));
  return portraitKey(portrait, kind === 'group', strict);
}
