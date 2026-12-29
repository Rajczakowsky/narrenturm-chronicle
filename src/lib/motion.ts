/**
 * Shared motion preferences.
 *
 * Every check reads the media query at the moment of the action, so a change to
 * the OS "reduce motion" setting after page load is respected without a reload.
 */
const QUERY = '(prefers-reduced-motion: reduce)';

/** True when the user currently asks for reduced motion. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(QUERY).matches;
}

/** Scroll behaviour for programmatic scrolling: instant when reduced motion is on. */
export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? 'auto' : 'smooth';
}

/** Calls `listener` whenever the reduced-motion preference changes. */
export function onReducedMotionChange(listener: (reduced: boolean) => void): void {
  if (typeof window === 'undefined') return;
  window.matchMedia(QUERY).addEventListener('change', (event) => listener(event.matches));
}
