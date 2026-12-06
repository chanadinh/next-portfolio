import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { mountFloatingHeader, pickActive } from '../lib/floating-header';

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

test('the nav follows the stretch of page under the reading line, and nothing between stretches', () => {
  const spans = [{ id: 'story', top: 900, bottom: 2400 }, { id: 'work', top: 2400, bottom: 4000 }, { id: 'now', top: 4000, bottom: 4600 }];
  assert.equal(pickActive(spans, 300), null);
  assert.equal(pickActive(spans, 900), 'story');
  assert.equal(pickActive(spans, 2399), 'story');
  assert.equal(pickActive(spans, 2400), 'work');
  assert.equal(pickActive(spans, 4599), 'now');
  assert.equal(pickActive(spans, 4600), null);
  assert.equal(pickActive([], 0), null);
});

test('the nav lens moves under the link for the section being read', () => {
  class Link extends Box {
    attributes = new Map<string, string>();
    style = { setProperty: (key: string, value: string) => { this.vars[key] = value; } };
    vars: Record<string, string> = {};
    constructor(public href: string, public offsetLeft: number, public offsetWidth = 80) { super(); }
    getAttribute(name: string) { return name === 'href' ? this.href : this.attributes.get(name) ?? null; }
    setAttribute(name: string, value: string) { this.attributes.set(name, value); }
    removeAttribute(name: string) { this.attributes.delete(name); }
  }
  const lens = new Link('', 0);
  const about = new Link('/#story', 10), projects = new Link('/#work', 100), now = new Link('/#now', 200);
  const header = new Box(0, 80, { '[data-nav-lens]': [lens], '[data-nav-link]': [about, projects, now] });
  const story = new Box(900, 1500), work = new Box(2400, 1600), nowSection = new Box(4000, 600);
  const root = new Box(0, 0, { '[data-floating-header]': [header], '[data-tone]': [], '#story': [story], '#work': [work], '#now': [nowSection] });
  const win = Object.assign(new EventTarget(), { scrollY: 0, innerHeight: 1000 });
  Object.defineProperty(globalThis, 'window', { value: win, configurable: true });
  Object.defineProperty(globalThis, 'requestAnimationFrame', { value: (callback: () => void) => { callback(); return 0; }, configurable: true });
  Object.defineProperty(globalThis, 'cancelAnimationFrame', { value: () => {}, configurable: true });
  cleanup = mountFloatingHeader(root as unknown as HTMLElement);
  function scrollTo(y: number) {
    const delta = y - win.scrollY; win.scrollY = y;
    [story, work, nowSection].forEach(section => { section.top -= delta; });
    win.dispatchEvent(new Event('scroll'));
  }
  // In the hero the reading line (400px) is above every section.
  assert.equal(lens.dataset.placed, undefined);
  assert.equal(about.getAttribute('aria-current'), null);
  scrollTo(600);
  assert.equal(lens.dataset.placed, 'true');
  assert.equal(lens.vars['--nav-x'], '10px');
  assert.equal(about.getAttribute('aria-current'), 'location');
  scrollTo(2100);
  assert.equal(lens.vars['--nav-x'], '100px');
  assert.equal(lens.dataset.moving, 'true');
  assert.equal(about.getAttribute('aria-current'), null);
  assert.equal(projects.getAttribute('aria-current'), 'location');
  // Past the last section (the contact form) the lens fades out.
  scrollTo(4300);
  assert.equal(lens.dataset.placed, 'false');
  assert.equal(now.getAttribute('aria-current'), null);
  cleanup!(); cleanup = undefined;
  assert.equal(lens.dataset.placed, undefined);
});
