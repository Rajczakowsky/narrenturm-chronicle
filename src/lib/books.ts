export const BOOK_TOMES = {
  narrenturm: "I",
  "bozy-bojownicy": "II",
  "lux-perpetua": "III",
} as const;

export type BookTome = (typeof BOOK_TOMES)[keyof typeof BOOK_TOMES];

/** Media slot suffix for each tome's strip / scene image (`tom-1` … `tom-3`). */
export const tomeSlot = { I: "tom-1", II: "tom-2", III: "tom-3" } as const;

const TOME_ORDER: Record<BookTome, number> = {
  I: 0,
  II: 1,
  III: 2,
};

export function bookTome(slug: string): BookTome {
  const tome = BOOK_TOMES[slug as keyof typeof BOOK_TOMES];
  if (!tome) {
    throw new Error(`Brak numeru tomu dla książki: ${slug}`);
  }
  return tome;
}

export function bookSlugFromMediaKey(mediaKey: string): string | null {
  const match = /^books\/([^/]+)\/hero$/.exec(mediaKey);
  return match?.[1] ?? null;
}

export function sortBooksByTome<T extends { id: string }>(
  books: readonly T[],
): T[] {
  return [...books].sort(
    (left, right) => TOME_ORDER[bookTome(left.id)] - TOME_ORDER[bookTome(right.id)],
  );
}

export function sortForthcomingByTome<T extends { mediaKey: string }>(
  books: readonly T[],
): T[] {
  return [...books].sort((left, right) => {
    const leftSlug = bookSlugFromMediaKey(left.mediaKey);
    const rightSlug = bookSlugFromMediaKey(right.mediaKey);
    return (
      TOME_ORDER[bookTome(leftSlug ?? "")] -
      TOME_ORDER[bookTome(rightSlug ?? "")]
    );
  });
}

/**
 * Maps each tome (I–III) to its book entry. Books are ordered by
 * `firstPublished`, so the first three entries line up with tomes I, II, III.
 */
export function bookByTome<T extends { data: { firstPublished: number } }>(
  books: readonly T[],
): Map<BookTome, T> {
  const ordered = [...books].sort(
    (left, right) => left.data.firstPublished - right.data.firstPublished,
  );
  const tomes = Object.keys(TOME_ORDER) as BookTome[];
  return new Map(ordered.slice(0, tomes.length).map((book, index) => [tomes[index], book]));
}
