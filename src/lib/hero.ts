/** Smaller hero type for longer detail-page titles; shorter titles keep the default size. */
export function heroTitleSize(title: string): 'long' | undefined {
  return Array.from(title.trim()).length >= 23 ? 'long' : undefined;
}
