// Turns the portfolio header into a floating glass bar once the page scrolls.
// The header keeps its box size, so nothing below it shifts; only a backdrop
// layer and the text tone change. Without this script the header stays static.
export type HeaderTone = 'dark' | 'light';
export type NavSpan = { id: string; top: number; bottom: number };

/**
 * The nav link whose stretch of page holds the reading line, or null between
 * them (the hero, the contact form). Spans come in page order.
 */
export function pickActive(spans: NavSpan[], line: number): string | null {
  for (const span of spans) if (span.top <= line && span.bottom > line) return span.id;
  return null;
}

const FLOAT_AFTER = 24;
const HIDE_AFTER = 320;
const DIRECTION_SLACK = 6;

export function mountFloatingHeader(root: HTMLElement) {
  const header = root.querySelector<HTMLElement>('[data-floating-header]');
  if (!header) return () => {};
  const bar = header;
  const sections = Array.from(root.querySelectorAll<HTMLElement>('[data-tone]'));
  let frame = 0;
  let lastY = window.scrollY;
  let hidden = false;

  // The nav lens: a glass pill that slides under the link for the part of the
  // page being read. A link's stretch runs from its section to the next link's,
  // so About covers the background and the experience after it.
  const lens = bar.querySelector<HTMLElement>('[data-nav-lens]');
  const links = Array.from(bar.querySelectorAll<HTMLAnchorElement>('[data-nav-link]'))
    .map(link => ({ link, id: (link.getAttribute('href') ?? '').split('#')[1] ?? '' }))
    .map(entry => ({ ...entry, target: /^[\w-]+$/.test(entry.id) ? root.querySelector<HTMLElement>(`#${entry.id}`) : null }))
    .filter((entry): entry is { link: HTMLAnchorElement; id: string; target: HTMLElement } => entry.target !== null);
  let active: string | null = null;
  let resized = false;
  let squish: ReturnType<typeof setTimeout> | undefined;

  function spans(): NavSpan[] {
    return links.map((entry, index) => {
      const rect = entry.target.getBoundingClientRect();
      const next = links[index + 1]?.target.getBoundingClientRect();
      return { id: entry.id, top: rect.top, bottom: next ? next.top : rect.bottom };
    });
  }

  function placeLens(id: string | null, resized = false) {
    if (!lens || (id === active && !resized)) return;
    const from = active;
    active = id;
    for (const entry of links) {
      if (entry.id === id) entry.link.setAttribute('aria-current', 'location');
      else entry.link.removeAttribute('aria-current');
    }
    const entry = links.find(item => item.id === id);
    if (!entry) { lens.dataset.placed = 'false'; return; }
    // Appearing from nothing, the lens starts under its link rather than
    // sliding in from wherever it was last.
    const jump = from === null || resized;
    if (jump) lens.dataset.instant = 'true';
    lens.style.setProperty('--nav-x', `${entry.link.offsetLeft}px`);
    lens.style.setProperty('--nav-w', `${entry.link.offsetWidth}px`);
    lens.dataset.placed = 'true';
    if (jump) { void lens.offsetWidth; delete lens.dataset.instant; return; }
    lens.dataset.moving = 'true';
    clearTimeout(squish);
    squish = setTimeout(() => { lens.dataset.moving = 'false'; }, 200);
  }

  // Sections can nest (a dark panel inside a light chapter); the innermost,
  // which comes last in document order, decides the tone.
  function toneAt(y: number): HeaderTone {
    let tone: HeaderTone = 'dark';
    for (const section of sections) {
      const rect = section.getBoundingClientRect();
      if (rect.top <= y && rect.bottom > y) tone = section.dataset.tone === 'light' ? 'light' : 'dark';
    }
    return tone;
  }

  function update() {
    frame = 0;
    const y = window.scrollY;
    const floating = y > FLOAT_AFTER;
    // Direction only matters on small screens, where CSS tucks the bar away
    // while reading downward and brings it back on the first upward scroll.
    if (!floating) hidden = false;
    else if (y > lastY + DIRECTION_SLACK && y > HIDE_AFTER) hidden = true;
    else if (y < lastY - DIRECTION_SLACK) hidden = false;
    if (Math.abs(y - lastY) > DIRECTION_SLACK || !floating) lastY = y;
    const rect = bar.getBoundingClientRect();
    bar.dataset.floating = String(floating);
    bar.dataset.hidden = String(hidden);
    bar.dataset.tone = toneAt(rect.top + rect.height / 2);
    if (links.length) placeLens(pickActive(spans(), window.innerHeight * 0.4), resized);
    resized = false;
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  function onResize() { resized = true; schedule(); }

  update();
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', onResize);
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(squish);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', onResize);
    for (const entry of links) entry.link.removeAttribute('aria-current');
    if (lens) delete lens.dataset.placed;
    delete bar.dataset.floating;
    delete bar.dataset.hidden;
    delete bar.dataset.tone;
  };
}
