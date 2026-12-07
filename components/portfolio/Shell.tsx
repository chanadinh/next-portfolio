'use client';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { complete, HOME, run, SIGNAL_EVENT, type Line, type Signal } from '../../lib/portfolio-shell';
import styles from './shell.module.css';

type Entry = { id: number; prompt?: { cwd: string; input: string }; line?: Line; node?: ReactNode };

const SUGGESTIONS = ['help', 'ls', 'cat about.md', 'cd projects', 'nmap', 'open resume'];
const MAX_ENTRIES = 240;
// cd waits for the probe to land on the map before the page moves.
const SCROLL_DELAY = 750;

function prompt(cwd: string) {
  return <span className={styles.prompt} aria-hidden="true"><b>chan@ucf</b>:<i>{cwd}</i>$</span>;
}

/**
 * The hero's terminal. It opens on `whoami`, answered by the introduction, and
 * runs the commands in lib/portfolio-shell: each one lights the nodes it
 * touches on the 3D network beside it, cd scrolls to the matching section,
 * open follows a link and motion flips the page's animation switch.
 */
export default function Shell({ intro }: { intro?: ReactNode }) {
  const nextId = useRef(1);
  const [entries, setEntries] = useState<Entry[]>(() => [
    { id: -2, prompt: { cwd: HOME, input: 'whoami' } },
    intro ? { id: -1, node: intro } : { id: -1, line: run('whoami', HOME).lines[0] },
  ]);
  const [cwd, setCwd] = useState(HOME);
  const [value, setValue] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const scrollTimer = useRef(0);

  useEffect(() => {
    const element = log.current;
    if (element && nextId.current > 1) element.scrollTop = element.scrollHeight;
  }, [entries]);
  useEffect(() => () => window.clearTimeout(scrollTimer.current), []);

  function append(...items: Omit<Entry, 'id'>[]) {
    setEntries(current => [...current, ...items.map(item => ({ ...item, id: nextId.current++ }))].slice(-MAX_ENTRIES));
  }

  function signal(detail: Signal) {
    window.dispatchEvent(new CustomEvent<Signal>(SIGNAL_EVENT, { detail }));
  }

  function execute(command: string) {
    const trimmed = command.trim();
    const nextHistory = trimmed ? [...history, trimmed].slice(-50) : history;
    const result = run(trimmed, cwd, nextHistory);
    setHistory(nextHistory);
    setCursor(null);
    setValue('');
    if (result.signal) signal(result.signal);
    if (result.action?.type === 'clear') { setEntries([]); return; }
    append({ prompt: { cwd, input: command } }, ...result.lines.map(line => ({ line })));
    if (result.cwd) setCwd(result.cwd);
    const action = result.action;
    if (!action) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('[data-motion=paused]') !== null;
    if (action.type === 'scroll') {
      window.clearTimeout(scrollTimer.current);
      scrollTimer.current = window.setTimeout(() => {
        document.getElementById(action.id)?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
      }, still ? 0 : SCROLL_DELAY);
    } else if (action.type === 'open') {
      if (action.href.startsWith('mailto:') || action.href === '/play') window.location.assign(action.href);
      else if (!window.open(action.href, '_blank', 'noopener,noreferrer')) append({ line: { text: 'Your browser blocked the new tab. Here’s the link:', tone: 'dim' } }, { line: { text: action.href, href: action.href } });
    } else if (action.type === 'motion') {
      const toggle = document.querySelector<HTMLButtonElement>('[data-motion-toggle]');
      if (!toggle) return;
      if (toggle.disabled) { append({ line: { text: 'Your system asks for reduced motion, so animations stay off.', tone: 'dim' } }); return; }
      const paused = toggle.getAttribute('aria-pressed') === 'true';
      if (paused === action.on) toggle.click();
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    execute(value);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Tab' && value.trim()) {
      event.preventDefault();
      setValue(complete(value, cwd));
    } else if (event.key === 'ArrowUp' && history.length) {
      event.preventDefault();
      const next = cursor === null ? history.length - 1 : Math.max(0, cursor - 1);
      setCursor(next); setValue(history[next]);
    } else if (event.key === 'ArrowDown' && cursor !== null) {
      event.preventDefault();
      const next = cursor + 1;
      if (next >= history.length) { setCursor(null); setValue(''); } else { setCursor(next); setValue(history[next]); }
    } else if (event.key === 'l' && event.ctrlKey) {
      event.preventDefault();
      setEntries([]);
    }
  }

  function focusInput(event: React.MouseEvent) {
    if (event.target instanceof Element && event.target.closest('a, button')) return;
    if (!window.getSelection()?.toString()) input.current?.focus({ preventScroll: true });
  }

  return <div className={styles.shell}>
    {/* Clicking the screen puts the cursor in the prompt, like a real terminal. The input itself stays the keyboard control. */}
    {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
    <div className={styles.screen} onClick={focusInput}>
      <div ref={log} className={styles.log} role="log" aria-live="polite" aria-label="Terminal output">
        {entries.map(entry => entry.node ? <div key={entry.id} className={styles.intro}>{entry.node}</div>
          : entry.prompt
            ? <p key={entry.id} className={styles.command}>{prompt(entry.prompt.cwd)} <span className={styles.srOnly}>Command: </span>{entry.prompt.input}</p>
            : entry.line && <p key={entry.id} className={styles[entry.line.tone || 'out']}>
              {entry.line.href ? <a href={entry.line.href} target={entry.line.href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer">{entry.line.text}</a> : entry.line.text || ' '}
            </p>)}
      </div>
      <form className={styles.inputRow} onSubmit={onSubmit}>
        <label htmlFor="shell-input">{prompt(cwd)}<span className={styles.srOnly}>Type a command, for example help</span></label>
        <input
          ref={input}
          id="shell-input"
          className={styles.input}
          value={value}
          placeholder="help"
          onChange={event => { setValue(event.target.value); setCursor(null); }}
          onKeyDown={onKeyDown}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          maxLength={120}
        />
      </form>
    </div>
    <div className={styles.suggestions} aria-label="Example commands" role="group">
      {SUGGESTIONS.map(command => <button key={command} type="button" onClick={() => { execute(command); input.current?.focus({ preventScroll: true }); }}>{command}</button>)}
    </div>
  </div>;
}
