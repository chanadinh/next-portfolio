// Shared by the React island and the portable preview. Content is visible until
// this enhancement is mounted; native links, details, and skill radios stand alone.
const INTRO_KEY = 'portfolio-intro-seen';
// Matches the lights-out timeline in portfolio.module.css: the last hero
// entrance finishes a little after 3.2s.
const INTRO_MS = 3400;
const LAP_TICK_MS = 100;

export function formatLap(ms: number) {
  const tenths = Math.floor(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor(tenths / 10) % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths % 10}`;
}

export function mountPortfolioMotion(root: HTMLElement) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const toggles = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-motion-toggle]'));
  const reveals = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
  const zones = Array.from(root.querySelectorAll<HTMLElement>('[data-motion-zone]'));
  const progress = root.querySelector<HTMLElement>('[data-scroll-progress]');
  const sectors = Array.from(root.querySelectorAll<HTMLElement>('[data-sector]'));
  const sectorFills = Array.from(root.querySelectorAll<HTMLElement>('[data-sector-fill]'));
  const sectorMarks = Array.from(root.querySelectorAll<HTMLElement>('[data-sector-mark]'));
  const lapTime = root.querySelector<HTMLElement>('[data-lap-time]');
  const lapLabel = root.querySelector<HTMLElement>('[data-lap-label]');
  const lapChip = lapTime?.parentElement ?? null;
  const footer = root.querySelector<HTMLElement>('footer');
  let paused = false;
  try { paused = localStorage.getItem('portfolio-motion-paused') === 'true'; } catch { /* Storage is optional. */ }
  let running = false;
  let frame = 0;
  let tiltTarget: HTMLElement | null = null;
  let pointer: { x: number; y: number } | null = null;
  let revealObserver: IntersectionObserver | undefined;
  let zoneObserver: IntersectionObserver | undefined;
  let introTimer: ReturnType<typeof setTimeout> | undefined;
  let lapTimer: ReturnType<typeof setInterval> | undefined;
  let lapElapsed = 0;
  let lapTick = 0;
  let lapState: 'idle' | 'running' | 'finished' = 'idle';
  const sectorsCleared = new Set<number>();

  function resetTilt() {
    if (tiltTarget) {
      ['--tilt-x', '--tilt-y', '--pointer-x', '--pointer-y'].forEach(name => tiltTarget!.style.removeProperty(name));
    }
    tiltTarget = null;
    pointer = null;
  }
  function draw() {
    frame = 0;
    if (!running || document.hidden) return;
    const distance = document.documentElement.scrollHeight - window.innerHeight;
    const scrolled = String(distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0);
    progress?.style.setProperty('--scroll-progress', scrolled);
    // The background light drifts with the page, so each chapter sits in its own glow.
    root.style.setProperty('--page-progress', scrolled);
    drawSectors();
    if (tiltTarget && pointer) {
      const rect = tiltTarget.getBoundingClientRect();
      if (rect.width && rect.height) {
        const x = Math.min(1, Math.max(0, (pointer.x - rect.left) / rect.width));
        const y = Math.min(1, Math.max(0, (pointer.y - rect.top) / rect.height));
        tiltTarget.style.setProperty('--tilt-x', `${(0.5 - y) * 9}deg`);
        tiltTarget.style.setProperty('--tilt-y', `${(x - 0.5) * 9}deg`);
        tiltTarget.style.setProperty('--pointer-x', `${x * 100}%`);
        tiltTarget.style.setProperty('--pointer-y', `${y * 100}%`);
      }
    }
  }
  // Each chapter is one sector of the lap. A sector fills while its section
  // crosses the middle of the viewport and is cleared once it has passed.
  function drawSectors() {
    if (!sectors.length) return;
    const middle = window.innerHeight / 2;
    sectors.forEach((section, index) => {
      const rect = section.getBoundingClientRect();
      const value = rect.height > 0 ? Math.min(1, Math.max(0, (middle - rect.top) / rect.height)) : 0;
      const fill = sectorFills[index];
      if (fill) {
        fill.style.setProperty('--sector-progress', value.toFixed(3));
        fill.dataset.state = value >= 1 ? 'done' : value > 0 ? 'active' : 'idle';
      }
      if (value > 0 && lapState === 'idle') startLap();
      if (value >= 1 && lapState === 'running' && !sectorsCleared.has(index)) {
        sectorsCleared.add(index);
        if (sectorMarks[index]) sectorMarks[index].dataset.state = 'done';
      }
    });
    if (lapState === 'running' && sectorsCleared.size === sectors.length) finishLap();
    // Lift the chip above the footer so it never covers its links.
    if (lapChip && footer) lapChip.style.setProperty('--lap-lift', `${Math.max(0, Math.round(window.innerHeight - footer.getBoundingClientRect().top))}px`);
  }
  function renderLap() { if (lapTime) lapTime.textContent = formatLap(lapElapsed); }
  function tickLap() {
    const now = performance.now();
    if (running && !document.hidden) lapElapsed += now - lapTick;
    lapTick = now;
    renderLap();
  }
  function startLap() {
    lapState = 'running';
    root.dataset.lap = 'running';
    lapTick = performance.now();
    renderLap();
    lapTimer = setInterval(tickLap, LAP_TICK_MS);
  }
  function finishLap() {
    tickLap();
    clearInterval(lapTimer); lapTimer = undefined;
    lapState = 'finished';
    root.dataset.lap = 'finished';
    if (lapLabel) lapLabel.textContent = 'Fastest lap';
  }
  function endIntro() {
    clearTimeout(introTimer); introTimer = undefined;
    if (root.dataset.intro === 'lights') root.dataset.intro = 'done';
    ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(type => window.removeEventListener(type, endIntro));
  }
  function schedule() { if (running && !document.hidden && !frame) frame = requestAnimationFrame(draw); }
  function sync() {
    running = !paused && !reduce.matches;
    root.dataset.motion = running ? 'running' : 'paused';
    root.dataset.motionVisible = String(!document.hidden);
    toggles.forEach(button => {
      button.hidden = false;
      button.disabled = reduce.matches;
      button.setAttribute('aria-pressed', String(!running));
      button.setAttribute('aria-label', reduce.matches ? 'Animations disabled by your reduced-motion preference' : running ? 'Pause animations' : 'Resume animations');
      const label = button.querySelector('[data-motion-label]');
      if (label) label.textContent = running ? 'Motion on' : 'Motion off';
    });
    if (!running) {
      endIntro();
      cancelAnimationFrame(frame); frame = 0; resetTilt();
      reveals.forEach(element => { element.dataset.revealState = 'seen'; });
      revealObserver?.disconnect();
    } else schedule();
  }
  function toggle() {
    if (reduce.matches) return;
    paused = !paused;
    try { localStorage.setItem('portfolio-motion-paused', String(paused)); } catch { /* Storage is optional. */ }
    sync();
  }
  function onPointer(event: PointerEvent) {
    if (!running || !finePointer.matches || event.pointerType === 'touch' || !(event.target instanceof Element)) return;
    const target = event.target.closest<HTMLElement>('[data-tilt]');
    if (target !== tiltTarget) { resetTilt(); tiltTarget = target; }
    if (target) { pointer = { x: event.clientX, y: event.clientY }; schedule(); }
  }
  function onFocus(event: FocusEvent) {
    if (!(event.target instanceof Element)) return;
    const target = event.target.closest<HTMLElement>('[data-reveal]');
    if (target) { target.dataset.revealState = 'seen'; revealObserver?.unobserve(target); }
  }

  // Lights out: the first visit in a session opens with the start sequence.
  // Any key, click, or scroll skips straight to the race.
  let introSeen = true;
  try { introSeen = sessionStorage.getItem(INTRO_KEY) === 'true'; sessionStorage.setItem(INTRO_KEY, 'true'); } catch { /* Without storage, skip the intro. */ }
  if (!introSeen && !paused && !reduce.matches) {
    root.dataset.intro = 'lights';
    introTimer = setTimeout(endIntro, INTRO_MS);
    ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(type => window.addEventListener(type, endIntro, { passive: true }));
  }

  sync();
  if ('IntersectionObserver' in window) {
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        (entry.target as HTMLElement).dataset.revealState = 'seen';
        revealObserver?.unobserve(entry.target);
      });
    }, { threshold: 0.08 });
    reveals.forEach(element => {
      const rect = element.getBoundingClientRect();
      if (running && rect.top >= window.innerHeight * 0.95) {
        element.dataset.revealState = 'pending';
        revealObserver!.observe(element);
      } else element.dataset.revealState = 'seen';
    });
    zoneObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => { (entry.target as HTMLElement).dataset.inView = String(entry.isIntersecting); });
    }, { rootMargin: '60px' });
    zones.forEach(element => zoneObserver!.observe(element));
  } else {
    reveals.forEach(element => { element.dataset.revealState = 'seen'; });
    zones.forEach(element => { element.dataset.inView = 'true'; });
  }

  toggles.forEach(button => button.addEventListener('click', toggle));
  reduce.addEventListener('change', sync);
  finePointer.addEventListener('change', resetTilt);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  document.addEventListener('visibilitychange', sync);
  root.addEventListener('pointermove', onPointer, { passive: true });
  root.addEventListener('pointerleave', resetTilt);
  root.addEventListener('focusin', onFocus);
  return () => {
    cancelAnimationFrame(frame);
    endIntro(); delete root.dataset.intro;
    clearInterval(lapTimer); lapTimer = undefined; delete root.dataset.lap;
    revealObserver?.disconnect(); zoneObserver?.disconnect(); resetTilt();
    toggles.forEach(button => { button.removeEventListener('click', toggle); button.hidden = true; });
    reduce.removeEventListener('change', sync);
    finePointer.removeEventListener('change', resetTilt);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    document.removeEventListener('visibilitychange', sync);
    root.removeEventListener('pointermove', onPointer);
    root.removeEventListener('pointerleave', resetTilt);
    root.removeEventListener('focusin', onFocus);
    root.dataset.motion = 'paused';
    reveals.forEach(element => { delete element.dataset.revealState; });
  };
}
