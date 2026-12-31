/** Polish plural: 1 → one, 2–4 (except 12–14) → few, otherwise many. */
export function pluralPl(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/** "3 odłamy": the number followed by the right plural form. */
export function counted(n: number, one: string, few: string, many: string): string {
  return `${n} ${pluralPl(n, one, few, many)}`;
}

const TOME_ORDER = ['I', 'II', 'III'] as const;
type Tome = (typeof TOME_ORDER)[number];

/** "Tom II", "Tomy II–III", "Tomy I i III" for a set of tomes, in order. */
export function tomesLabel(tomes: readonly string[]): string {
  const present = TOME_ORDER.filter((tome) => tomes.includes(tome)) as Tome[];
  if (present.length === 0) return '';
  if (present.length === 1) return `Tom ${present[0]}`;
  const first = TOME_ORDER.indexOf(present[0]);
  const last = TOME_ORDER.indexOf(present[present.length - 1]);
  const contiguous = last - first + 1 === present.length;
  if (contiguous) return `Tomy ${present[0]}–${present[present.length - 1]}`;
  return `Tomy ${present.slice(0, -1).join(', ')} i ${present[present.length - 1]}`;
}
