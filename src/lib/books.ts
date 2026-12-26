export const BOOK_TOMES = {
  narrenturm: "I",
  "bozy-bojownicy": "II",
  "lux-perpetua": "III",
} as const;

export type BookTome = (typeof BOOK_TOMES)[keyof typeof BOOK_TOMES];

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
