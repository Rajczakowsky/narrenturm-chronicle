/**
 * Chronological order and index-page presentation for battles.
 * Grouping, band-vs-row choice, rail labels and side pennants live here (same
 * pattern as ORDER/LOOKS on /frakcje) so the battle YAML schema stays clean.
 */

export const BATTLE_ORDER = [
  'radkow-i-bardo',
  'oblezenie-kolina',
  'bitwa-pod-nysa',
  'oblezenie-klodzka',
  'szturm-frankensteinu',
  'szturm-chojnowa',
  'bitwa-pod-starym-wielislawiem',
  'oblezenie-boleslawca',
  'wielka-rejza',
  'bitwa-pod-lipanami',
] as const;

/**
 * Sort battles into the canonical chronological order.
 * Battles not yet in the map go last, ordered by filename (id).
 */
export function sortBattlesChronologically<T extends { id: string }>(entries: readonly T[]): T[] {
  const order: readonly string[] = BATTLE_ORDER;
  const rank = (id: string) => {
    const index = order.indexOf(id);
    return index === -1 ? order.length : index;
  };
  return [...entries].sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id, 'pl'));
}

export type BattleGroupId = 'I' | 'II' | 'III' | 'IV' | 'V';

export interface BattleGroup {
  id: BattleGroupId;
  battles: string[];
}

export const BATTLE_GROUPS: BattleGroup[] = [
  { id: 'I', battles: ['radkow-i-bardo'] },
  { id: 'II', battles: ['oblezenie-kolina'] },
  {
    id: 'III',
    battles: [
      'bitwa-pod-nysa',
      'oblezenie-klodzka',
      'szturm-frankensteinu',
      'szturm-chojnowa',
      'bitwa-pod-starym-wielislawiem',
      'oblezenie-boleslawca',
    ],
  },
  { id: 'IV', battles: ['wielka-rejza'] },
  { id: 'V', battles: ['bitwa-pod-lipanami'] },
];

/** Headline battles rendered as large bands; every other battle is a compact linked row. */
export const FEATURED_BATTLES = new Set<string>([
  'radkow-i-bardo',
  'oblezenie-kolina',
  'bitwa-pod-nysa',
  'bitwa-pod-starym-wielislawiem',
  'wielka-rejza',
  'bitwa-pod-lipanami',
]);

export interface RailMeta {
  /** Short name shown in the rail readout. */
  label: string;
  /** Year shown under the rail segment. */
  year: string;
}

export const BATTLE_RAIL: Record<string, RailMeta> = {
  'radkow-i-bardo': { label: 'Radków i Bardo', year: '1425' },
  'oblezenie-kolina': { label: 'Kolin', year: '1427' },
  'bitwa-pod-nysa': { label: 'Nysa', year: '1428' },
  'oblezenie-klodzka': { label: 'Kłodzko', year: '1428' },
  'szturm-frankensteinu': { label: 'Frankenstein', year: '1428' },
  'szturm-chojnowa': { label: 'Chojnów', year: '1428' },
  'bitwa-pod-starym-wielislawiem': { label: 'Stary Wielisław', year: '1428' },
  'oblezenie-boleslawca': { label: 'Bolesławiec', year: '1429' },
  'wielka-rejza': { label: 'Wielka Rejza', year: '1429–30' },
  'bitwa-pod-lipanami': { label: 'Lipany', year: '1434' },
};

/* Pennants reuse the /frakcje crest language (same colours and glyphs). */

export interface PennantLook {
  flag: [string, string, string];
  solid?: boolean;
  glyph: string;
}

const GLYPH = {
  chalice:
    '<path d="M25 15H75Q75 52 50 54Q25 52 25 15Z"/><rect x="45" y="54" width="10" height="20"/><path d="M30 88Q50 70 70 88Z"/>',
  mitre:
    '<path d="M28 82V50Q28 18 50 8Q72 18 72 50V82Z"/><path d="M50 14V82" stroke="#100a06" stroke-width="4" fill="none"/><path d="M28 62H72" stroke="#100a06" stroke-width="4" fill="none"/>',
  cross: '<path d="M42 8H58V36H86V52H58V92H42V52H14V36H42Z"/>',
  eagle: '<path d="M6 34L36 30L50 14L64 30L94 34L72 50L82 70L58 62L50 90L42 62L18 70L28 50Z"/>',
  shield: '<path d="M18 12H82V54Q82 82 50 94Q18 82 18 54Z"/>',
};

export const PENNANTS = {
  husyci: { flag: ['#e8e0cc', '#d9b44a', '#8a2a12'], solid: true, glyph: GLYPH.chalice },
  kosciol: { flag: ['#6d3a5c', '#d9b44a', '#2a1a22'], glyph: GLYPH.mitre },
  katolicy: { flag: ['#8a2a12', '#e8e0cc', '#2a1a22'], glyph: GLYPH.cross },
  slask: { flag: ['#d9b44a', '#2a1a22', '#b6b0a0'], solid: true, glyph: GLYPH.eagle },
  miasto: { flag: ['#3a3a40', '#6b6a66', '#2a1a22'], glyph: GLYPH.shield },
} satisfies Record<string, PennantLook>;

export type PennantId = keyof typeof PENNANTS;


const MONTH_FORMS = [
  ['styczeń', 'stycznia', 'I'],
  ['luty', 'lutego', 'II'],
  ['marzec', 'marca', 'III'],
  ['kwiecień', 'kwietnia', 'IV'],
  ['maj', 'maja', 'V'],
  ['czerwiec', 'czerwca', 'VI'],
  ['lipiec', 'lipca', 'VII'],
  ['sierpień', 'sierpnia', 'VIII'],
  ['wrzesień', 'września', 'IX'],
  ['październik', 'października', 'X'],
  ['listopad', 'listopada', 'XI'],
  ['grudzień', 'grudnia', 'XII'],
] as const;

/** Compact index date; the full descriptive date remains on the battle page. */
export function compactBattleDate(date: string, fallbackYear: string, numeric = false): string {
  const text = date.toLocaleLowerCase('pl');
  const years = Array.from(text.matchAll(/[0-9]{4}/g));
  if (years.length === 0) return fallbackYear;
  let start = 0;
  const dates = years.map((match) => {
    const index = match.index ?? 0;
    const tokens = text.slice(start, index).match(/[\p{L}0-9]+/gu) ?? [];
    start = index + match[0].length;
    const at = tokens.findIndex((token) => MONTH_FORMS.some((month) => month[0] === token || month[1] === token));
    if (at < 0) return match[0];
    const month = MONTH_FORMS.find((entry) => entry[0] === tokens[at] || entry[1] === tokens[at])!;
    const previous = tokens[at - 1] ?? '';
    const day = years.length === 1 && /^[0-9]{1,2}$/.test(previous) && Number(previous) >= 1 && Number(previous) <= 31
      ? previous
      : '';
    const monthName = numeric ? month[2] : day ? month[1] : month[0];
    return [day, monthName, match[0]].filter(Boolean).join(' ');
  });
  return Array.from(new Set(dates)).join(' – ');
}

/** Pennant for each side (in YAML order) of each battle. */
export const BATTLE_SIDES: Record<string, [PennantId, PennantId]> = {
  'radkow-i-bardo': ['husyci', 'slask'],
  'oblezenie-kolina': ['husyci', 'miasto'],
  'bitwa-pod-nysa': ['husyci', 'kosciol'],
  'oblezenie-klodzka': ['husyci', 'miasto'],
  'szturm-frankensteinu': ['husyci', 'miasto'],
  'szturm-chojnowa': ['husyci', 'miasto'],
  'bitwa-pod-starym-wielislawiem': ['husyci', 'slask'],
  'oblezenie-boleslawca': ['husyci', 'miasto'],
  'wielka-rejza': ['husyci', 'miasto'],
  'bitwa-pod-lipanami': ['husyci', 'katolicy'],
};

export function sidePennant(battleId: string, sideIndex: number): PennantLook {
  const id = BATTLE_SIDES[battleId]?.[sideIndex] ?? (sideIndex === 0 ? 'husyci' : 'miasto');
  return PENNANTS[id];
}

/** Lowercase, strip diacritics and punctuation, collapse spaces. */
export function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/gi, 'l')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Drop parenthetical aliases: "Reynevan (Reinmar z Bielawy)" -> "Reynevan". */
export function stripParenthetical(value: string): string {
  return value.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
}

interface NamedBattle {
  id: string;
  data: { banner: { name: string }; nextBattle?: string };
}

/**
 * Resolve the "next battle" link on a battle page.
 * Accepts a battle slug (after the data cleanup) or the older prose form
 * ("Oblężenie Bolesławca, czerwiec 1429, …"): a slug or name inside the text
 * wins, otherwise the chronologically next battle. "Brak …" means none.
 */
export function resolveNextBattle<T extends NamedBattle>(
  current: T,
  ordered: readonly T[],
): T | undefined {
  const text = current.data.nextBattle?.trim();
  if (!text) return undefined;
  const others = ordered.filter((item) => item.id !== current.id);

  const exact = others.find((item) => item.id === text || item.data.banner.name === text);
  if (exact) return exact;

  const folded = normalizeName(text);
  if (/^brak\b/.test(folded)) return undefined;

  const slugHit = others.find((item) => folded === normalizeName(item.id));
  if (slugHit) return slugHit;

  const haystack = ` ${folded} `;
  const named = others
    .map((item) => ({ item, keys: [normalizeName(item.data.banner.name), normalizeName(item.id.replace(/-/g, ' '))] }))
    .filter(({ keys }) => keys.some((key) => key.length > 0 && haystack.includes(` ${key} `)))
    .sort((a, b) => Math.max(...b.keys.map((k) => k.length)) - Math.max(...a.keys.map((k) => k.length)));
  if (named[0]) return named[0].item;

  // Place-name hints such as "Kłodzko, połowa Wielkiego Postu 1428".
  const stop = new Set(['bitwa', 'pod', 'oblezenie', 'szturm', 'i']);
  const hinted = others.filter((item) =>
    item.id
      .split('-')
      .filter((token) => token.length >= 4 && !stop.has(token))
      .some((token) => haystack.includes(` ${token} `) || haystack.includes(` ${token}a `) || haystack.includes(` ${token.slice(0, -1)}a `)),
  );
  if (hinted.length === 1) return hinted[0];

  const index = ordered.findIndex((item) => item.id === current.id);
  return index >= 0 ? ordered[index + 1] : undefined;
}
