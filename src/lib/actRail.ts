/**
 * Shared behaviour for the horizontally scrolling act/phase rail
 * (`[data-act-rail]`) on the book and battle detail pages.
 *
 * The book page wraps its rail in a spoiler gate (`[data-act-gate]`,
 * `[data-act-content]`, `[data-act-reveal]`, optional `[data-act-hide]`);
 * the battle page has no gate, so the gate wiring is only applied when present.
 */
export function initActRails(): void {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll<HTMLElement>('[data-act-rail]').forEach((root) => {
    if (root.dataset.actReady === 'true') return;
    root.dataset.actReady = 'true';

    const scroller = root.querySelector<HTMLElement>('[data-act-scroller]');
    const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-act-tab]')];
    const slides = [...root.querySelectorAll<HTMLElement>('[data-act-slide]')];
    const prev = root.querySelector<HTMLButtonElement>('[data-act-prev]');
    const next = root.querySelector<HTMLButtonElement>('[data-act-next]');
    const prog = root.querySelector<HTMLElement>('[data-act-prog]');
    const tablist = root.querySelector<HTMLElement>('[role="tablist"]');
    const gate = root.querySelector<HTMLElement>('[data-act-gate]');
    const content = root.querySelector<HTMLElement>('[data-act-content]');
    const reveal = root.querySelector<HTMLButtonElement>('[data-act-reveal]');
    const hide = root.querySelector<HTMLButtonElement>('[data-act-hide]');
    if (!scroller || slides.length === 0) return;
    if (gate && (!content || !reveal)) return;

    let current = 0;
    let settle: number | undefined;

    const paint = (index: number) => {
      current = index;
      tabs.forEach((tab, i) => {
        const on = i === index;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.tabIndex = on ? 0 : -1;
      });
      slides.forEach((slide, i) => {
        if (i === index) slide.removeAttribute('inert');
        else slide.setAttribute('inert', '');
      });
      if (prog) {
        const width = slides.length > 1 ? (index / (slides.length - 1)) * 100 : 0;
        prog.style.width = `${width}%`;
      }
      if (prev) prev.disabled = index === 0;
      if (next) next.disabled = index === slides.length - 1;
    };

    const go = (index: number, focusTab = false) => {
      const nextIndex = Math.max(0, Math.min(slides.length - 1, index));
      paint(nextIndex);
      scroller.scrollTo({
        left: nextIndex * scroller.clientWidth,
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
      if (focusTab) tabs[nextIndex]?.focus();
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => go(index));
    });

    tablist?.addEventListener('keydown', (event) => {
      const index = tabs.indexOf(document.activeElement as HTMLButtonElement);
      if (index < 0) return;
      let target: number | null = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') target = index + 1;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') target = index - 1;
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = slides.length - 1;
      if (target === null) return;
      event.preventDefault();
      go(target, true);
    });

    prev?.addEventListener('click', () => go(current - 1));
    next?.addEventListener('click', () => go(current + 1));

    scroller.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') {
        go(current + 1);
        event.preventDefault();
      } else if (event.key === 'ArrowLeft') {
        go(current - 1);
        event.preventDefault();
      }
    });

    scroller.addEventListener(
      'scroll',
      () => {
        window.clearTimeout(settle);
        settle = window.setTimeout(() => {
          const index = Math.round(scroller.scrollLeft / Math.max(scroller.clientWidth, 1));
          if (index !== current) paint(Math.max(0, Math.min(slides.length - 1, index)));
        }, 90);
      },
      { passive: true },
    );

    window.addEventListener('resize', () => {
      scroller.style.scrollBehavior = 'auto';
      scroller.scrollLeft = current * scroller.clientWidth;
      scroller.style.scrollBehavior = '';
    });

    if (gate && content && reveal) {
      reveal.addEventListener('click', () => {
        gate.hidden = true;
        content.hidden = false;
        reveal.setAttribute('aria-expanded', 'true');
        window.requestAnimationFrame(() => go(0));
      });

      hide?.addEventListener('click', () => {
        content.hidden = true;
        gate.hidden = false;
        reveal.setAttribute('aria-expanded', 'false');
        paint(0);
        scroller.scrollLeft = 0;
        root.scrollIntoView({
          behavior: reduceMotion ? 'auto' : 'smooth',
        });
        reveal.focus({ preventScroll: true });
      });
    }

    paint(0);
  });
}
