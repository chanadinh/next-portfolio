import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { mountFloatingHeader } from '../lib/floating-header';

class Box extends EventTarget {
  dataset: Record<string, string> = {};
  constructor(public top = 0, public height = 80, public queries: Record<string, Box[]> = {}) { super(); }
  getBoundingClientRect() { return { top: this.top, height: this.height, bottom: this.top + this.height }; }
  querySelector(selector: string) { return this.queries[selector]?.[0] ?? null; }
  querySelectorAll(selector: string) { return this.queries[selector] ?? []; }
}

const globals = ['window', 'requestAnimationFrame', 'cancelAnimationFrame'] as const;
const original = new Map(globals.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.(); cleanup = undefined;
  for (const key of globals) {
    const descriptor = original.get(key);
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

function setup() {
  const header = new Box(0, 80);
  const hero = new Box(0, 900); hero.dataset.tone = 'dark';
  const story = new Box(900, 1200); story.dataset.tone = 'light';
  const panel = new Box(1300, 400); panel.dataset.tone = 'dark';
  const root = new Box(0, 0, { '[data-floating-header]': [header], '[data-tone]': [hero, story, panel] });
  const win = Object.assign(new EventTarget(), { scrollY: 0 });
  const frames = new Map<number, () => void>(); let next = 0;
  Object.defineProperty(globalThis, 'window', { value: win, configurable: true });
  Object.defineProperty(globalThis, 'requestAnimationFrame', { value: (callback: () => void) => { frames.set(++next, callback); return next; }, configurable: true });
  Object.defineProperty(globalThis, 'cancelAnimationFrame', { value: (id: number) => frames.delete(id), configurable: true });
  cleanup = mountFloatingHeader(root as unknown as HTMLElement);
  // Scrolling moves the sections, not the sticky header.
  function scrollTo(y: number) {
    const delta = y - win.scrollY;
    win.scrollY = y;
    [hero, story, panel].forEach(section => { section.top -= delta; });
    win.dispatchEvent(new Event('scroll'));
    const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback());
  }
  return { header, scrollTo, frames, win };
}

test('the header sits in place at the top and floats once the page scrolls', () => {
  const { header, scrollTo } = setup();
  assert.equal(header.dataset.floating, 'false');
  assert.equal(header.dataset.tone, 'dark');
  scrollTo(200);
  assert.equal(header.dataset.floating, 'true');
  assert.equal(header.dataset.tone, 'dark');
});

test('the tone follows the section under the header, with nested panels winning', () => {
  const { header, scrollTo } = setup();
  scrollTo(1000);
  assert.equal(header.dataset.tone, 'light');
  scrollTo(1400);
  assert.equal(header.dataset.tone, 'dark');
});

test('reading downward tucks the header away and any upward scroll brings it back', () => {
  const { header, scrollTo } = setup();
  scrollTo(200);
  assert.equal(header.dataset.hidden, 'false');
  scrollTo(600);
  assert.equal(header.dataset.hidden, 'true');
  scrollTo(560);
  assert.equal(header.dataset.hidden, 'false');
  scrollTo(0);
  assert.equal(header.dataset.floating, 'false');
  assert.equal(header.dataset.hidden, 'false');
});

test('scroll work is batched and unmounting restores the static header', () => {
  const { header, frames, win } = setup();
  for (let i = 0; i < 10; i++) win.dispatchEvent(new Event('scroll'));
  assert.equal(frames.size, 1);
  cleanup!(); cleanup = undefined;
  assert.equal(frames.size, 0);
  assert.equal(header.dataset.floating, undefined);
  win.dispatchEvent(new Event('scroll'));
  assert.equal(frames.size, 0);
});

test('pages without the floating header are left alone', () => {
  Object.defineProperty(globalThis, 'window', { value: Object.assign(new EventTarget(), { scrollY: 0 }), configurable: true });
  const unmount = mountFloatingHeader(new Box() as unknown as HTMLElement);
  assert.doesNotThrow(unmount);
});
