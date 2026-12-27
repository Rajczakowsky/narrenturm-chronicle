/**
 * Atlas grouping for /miejsca, after places-panels.html.
 *
 * The prototype has five regions and a "Reszta atlasu" list of minor places without
 * pages. Every place in `src/content/pl/places` now has its own page, so each one is
 * placed in a region here; Kulmbach (Upper Franconia) gets a sixth region because it
 * lies outside the prototype's five.
 */

export type Tome = 'I' | 'II' | 'III';
export const TOMES: Tome[] = ['I', 'II', 'III'];

export type PlaceRegionId = 'oder' | 'west' | 'frank' | 'duchies' | 'bohemia' | 'franconia';

export interface PlaceRegion {
  id: PlaceRegionId;
  /** Featured place, shown as the large card on the right of the band. */
  featured: string;
  /** Other places in the region, in display order. */
  others: string[];
  /** Preferred background art keys; the featured place hero is the last fallback. */
  background: string[];
}

export const PLACE_REGIONS: PlaceRegion[] = [
  {
    id: 'oder',
    featured: 'wroclaw',
    others: ['olesnica'],
    background: ['places/region-oder'],
  },
  {
    id: 'west',
    featured: 'sensenberg',
    others: ['swidnica', 'strzegom', 'jawor'],
    background: ['places/region-west'],
  },
  {
    id: 'frank',
    featured: 'narrenturm',
    others: ['frankenstein', 'stolz', 'kromolin', 'gora-grochowa', 'zamek-bodak', 'bardo'],
    background: ['places/region-frank'],
  },
  {
    id: 'duchies',
    featured: 'ziebice',
    others: ['strzelin', 'bialy-kosciol'],
    background: ['places/region-duchies'],
  },
  {
    id: 'bohemia',
    featured: 'praga',
    others: ['zamek-troski', 'kolin', 'odry', 'lipany'],
    background: ['places/region-bohemia'],
  },
  {
    id: 'franconia',
    featured: 'kulmbach-i-zamek-plassenburg',
    others: [],
    background: ['places/region-franconia'],
  },
];

export type PlaceKind = 'city' | 'castle' | 'monastery' | 'wild';

/** Kind from the `summary.atlas` prefix ("miasto · …", "zamek · …"). */
export function placeKind(atlas: string): PlaceKind {
  const prefix = atlas.split('·')[0]?.trim().toLowerCase() ?? '';
  if (prefix.startsWith('zamek')) return 'castle';
  if (prefix.startsWith('klasztor')) return 'monastery';
  if (prefix.startsWith('dzikie')) return 'wild';
  return 'city';
}

const TOME_ABBR: Record<Tome, string> = { I: 'N', II: 'BB', III: 'LP' };
const ROMAN: Record<string, Tome> = { I: 'I', II: 'II', III: 'III', N: 'I', BB: 'II', LP: 'III' };

export interface TomeChapters {
  /** Chapter list as written, e.g. "rozdz. 1–3, 7, 19". */
  chapters: string;
  /** First chapter number in that tome (prologue counts as 0); null when none is given. */
  first: number | null;
  onScene: boolean;
}

/**
 * Split `summary.tomes` into per-tome chapter lists.
 * Handles the forms used across the files, e.g.
 *   "I (rozdz. 11, 21 — na scenie), II (rozdz. 5 — wspomniane)"
 *   "N rozdz. 6–8 (na scenie), BB rozdz. 5 (wspomniane)"
 *   "I (nie występuje), …"
 */
export function tomeChapters(tomes: string): Partial<Record<Tome, TomeChapters>> {
  const out: Partial<Record<Tome, TomeChapters>> = {};
  const marker = /(?:^|[\s,;(])(III|II|I|BB|LP|N)(?=[\s(])/g;
  const hits = [...tomes.matchAll(marker)].map((m) => ({
    tome: ROMAN[m[1]],
    start: (m.index ?? 0) + m[0].length,
    at: m.index ?? 0,
  }));
  hits.forEach((hit, index) => {
    if (!hit.tome) return;
    const end = index + 1 < hits.length ? hits[index + 1].at : tomes.length;
    let body = tomes.slice(hit.start, end).trim().replace(/[,;.]\s*$/, '').trim();
    if (/nie występuje/i.test(body)) return;
    // Presence may sit inside the parentheses or after them.
    const onScene = /na scenie/i.test(body);
    body = body.replace(/^\(|\)$/g, '').trim();
    const chapters = body
      .replace(/\s*[—,]?\s*(na scenie|wspomniane|wspomn\.)(\s+i\b)?\s*/gi, ' ')
      .replace(/\(\s*\)/g, '')
      .replace(/[()]/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^[,\s]+|[,\s]+$/g, '')
      .trim();
    const numbers = [...chapters.matchAll(/\d+/g)].map((m) => Number(m[0]));
    const prologue = /prolog/i.test(chapters.split(/\d/)[0] ?? '');
    const first = prologue ? 0 : numbers.length > 0 ? Math.min(...numbers) : null;
    out[hit.tome] = { chapters, first, onScene };
  });
  return out;
}

export function chapterRef(tome: Tome, chapters: string | undefined): string {
  if (!chapters) return TOME_ABBR[tome];
  return `${TOME_ABBR[tome]} ${chapters}`;
}
