// Turns the portfolio header into a floating glass bar once the page scrolls.
// The header keeps its box size, so nothing below it shifts; only a backdrop
// layer and the text tone change. Without this script the header stays static.
export type HeaderTone = 'dark' | 'light';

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
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }

  update();
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    delete bar.dataset.floating;
    delete bar.dataset.hidden;
    delete bar.dataset.tone;
  };
}
