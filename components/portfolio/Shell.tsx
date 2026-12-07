'use client';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { complete, HOME, run, type Line } from '../../lib/portfolio-shell';
import styles from './shell.module.css';

type Entry = { id: number; prompt?: { cwd: string; input: string }; line?: Line };

const SUGGESTIONS = ['help', 'ls', 'cat about.md', 'cd projects', 'nmap', 'open resume'];
const MAX_ENTRIES = 240;

function prompt(cwd: string) {
  return <span className={styles.prompt} aria-hidden="true"><b>chan@ucf</b>:<i>{cwd}</i>$</span>;
}

/**
 * A small shell over the page. Commands come from lib/portfolio-shell; this
 * renders the log, keeps history, completes on Tab and carries out actions:
 * cd scrolls to the matching section, open follows a link, motion flips the
 * page's animation switch.
 */
export default function Shell() {
  const nextId = useRef(2);
  const [entries, setEntries] = useState<Entry[]>(() => [
    { id: 0, prompt: { cwd: HOME, input: 'whoami' } },
    ...run('whoami', HOME).lines.map((line, index) => ({ id: 0.1 + index / 100, line })),
    { id: 1, line: { text: 'Type help and press Enter.', tone: 'dim' } },
  ]);
  const [cwd, setCwd] = useState(HOME);
  const [value, setValue] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = log.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [entries]);

  function append(...items: Omit<Entry, 'id'>[]) {
    setEntries(current => [...current, ...items.map(item => ({ ...item, id: nextId.current++ }))].slice(-MAX_ENTRIES));
  }

  function execute(command: string) {
    const trimmed = command.trim();
    const nextHistory = trimmed ? [...history, trimmed].slice(-50) : history;
    const result = run(trimmed, cwd, nextHistory);
    setHistory(nextHistory);
    setCursor(null);
    setValue('');
    if (result.action?.type === 'clear') { setEntries([]); return; }
    append({ prompt: { cwd, input: command } }, ...result.lines.map(line => ({ line })));
    if (result.cwd) setCwd(result.cwd);
    const action = result.action;
    if (!action) return;
    if (action.type === 'scroll') {
      const target = document.getElementById(action.id);
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      target?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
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

  function focusInput() {
    if (!window.getSelection()?.toString()) input.current?.focus({ preventScroll: true });
  }

  return <div className={styles.shell}>
    {/* Clicking anywhere on the screen puts the cursor in the prompt, like a real terminal. The input itself stays the keyboard control. */}
    {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
    <div className={styles.screen} onClick={focusInput}>
      <div ref={log} className={styles.log} role="log" aria-live="polite" aria-label="Shell output">
        {entries.map(entry => entry.prompt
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
    <div className={styles.suggestions}>
      <span aria-hidden="true">try</span>
      {SUGGESTIONS.map(command => <button key={command} type="button" onClick={() => { execute(command); input.current?.focus({ preventScroll: true }); }}>{command}</button>)}
    </div>
  </div>;
}
