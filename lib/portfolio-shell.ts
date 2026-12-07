// The homepage shell: a tiny pretend file system over the real content, and the
// commands a visitor can type. Pure functions, so the component only renders
// lines and carries out the action a command asks for (scroll, open, clear...).
import { portfolio } from '../content/portfolio';
import { story } from '../content/story';

export type Tone = 'out' | 'ok' | 'err' | 'dim' | 'head';
export type Line = { text: string; tone?: Tone; href?: string };
export type Action =
  | { type: 'scroll'; id: string }
  | { type: 'open'; href: string }
  | { type: 'clear' }
  | { type: 'motion'; on: boolean };
/** Which network nodes a command touches, for the hero's 3D map. */
export type Signal = { nodes: string[]; tone: 'ok' | 'err' };
export type Result = { lines: Line[]; cwd?: string; action?: Action; signal?: Signal };

// Each top-level file or folder lives on one node of the hero network.
const NODE_FOR: Record<string, string> = {
  'about.md': 'hub', 'background.log': 'log', experience: 'soc', projects: 'app',
  skills: 'db', 'now.txt': 'edge', 'contact.sh': 'gw', 'resume.pdf': 'gw',
};
/** The window event the hero network listens for: which nodes a command touched. */
export const SIGNAL_EVENT = 'portfolio:signal';
export const SCAN_ORDER = ['gw', 'edge', 'fw', 'app', 'db', 'log', 'soc'];
const nodeFor = (path: string) => NODE_FOR[path.replace(/^~\/?/, '').split('/')[0]] ?? 'hub';
const blocked: Signal = { nodes: ['fw'], tone: 'err' };

type File = { kind: 'file'; read: () => Line[]; section?: string; href?: string };
type Dir = { kind: 'dir'; children: Record<string, Node>; section?: string };
type Node = File | Dir;

const text = (...lines: string[]): Line[] => lines.map(value => ({ text: value }));
const file = (read: () => Line[], extra: Partial<File> = {}): File => ({ kind: 'file', read, ...extra });

const links = {
  github: 'https://github.com/chanadinh',
  linkedin: '/linkedin',
  resume: '/resume',
  play: '/play',
  site: 'https://github.com/chanadinh/next-portfolio',
  email: `mailto:${portfolio.email}`,
};

const tree: Dir = {
  kind: 'dir',
  children: {
    'about.md': file(() => text(story.introduction), { section: 'main-content' }),
    'background.log': file(() => story.foundation.map(line => ({ text: line })), { section: 'story' }),
    experience: {
      kind: 'dir',
      section: 'experience',
      children: Object.fromEntries(story.experience.map((item, index) => [`0${index + 1}`, file(() => [
        { text: `${item.title}`, tone: 'head' },
        { text: `${item.role} · Siemens Energy · ${item.date}`, tone: 'dim' },
        { text: item.body },
        { text: item.tools.join(' · '), tone: 'ok' },
      ], { section: 'experience' })])),
    },
    projects: {
      kind: 'dir',
      section: 'work',
      children: Object.fromEntries(story.projects.map(project => [project.id, file(() => [
        { text: project.title, tone: 'head' },
        { text: `${project.name} · ${project.date}`, tone: 'dim' },
        { text: project.summary },
        { text: project.contribution },
        { text: `[ OK ] ${project.evidence}`, tone: 'ok' },
        { text: project.source.label, href: project.source.href },
      ], { section: project.id, href: project.source.href })])),
    },
    skills: {
      kind: 'dir',
      section: 'skills',
      children: Object.fromEntries(story.toolkit.map(area => [area.id, file(() => [
        { text: area.title, tone: 'head' },
        { text: area.description },
        ...area.groups.map(group => ({ text: `${group.label.padEnd(20)} ${group.tools.join(', ')}` })),
      ], { section: 'skills' })])),
    },
    'now.txt': file(() => text(portfolio.now.description), { section: 'now' }),
    'contact.sh': file(() => [
      { text: portfolio.email, href: links.email },
      { text: 'github.com/chanadinh', href: links.github },
      { text: 'LinkedIn', href: links.linkedin },
    ], { section: 'contact' }),
    'resume.pdf': file(() => [{ text: 'Binary file. Try: open resume', tone: 'dim' }], { href: links.resume }),
  },
};

export const HOME = '~';

/** Resolves a path typed by the visitor against the current directory. */
export function resolve(cwd: string, path = ''): { path: string; node: Node } | null {
  const parts = (path.startsWith('~') || path.startsWith('/') ? path.replace(/^~?\/?/, '') : `${cwd.replace(/^~\/?/, '')}/${path}`)
    .split('/').filter(Boolean);
  const stack: string[] = [];
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') { stack.pop(); continue; }
    stack.push(part);
  }
  let node: Node = tree;
  for (const part of stack) {
    if (node.kind !== 'dir' || !(part in node.children)) return null;
    node = node.children[part];
  }
  return { path: stack.length ? `~/${stack.join('/')}` : HOME, node };
}

function list(dir: Dir): Line[] {
  return [{ text: Object.entries(dir.children).map(([name, node]) => node.kind === 'dir' ? `${name}/` : name).join('  ') }];
}

const openable: Record<string, string> = { ...links, 'résumé': links.resume, cv: links.resume, playground: links.play, mail: links.email };
for (const project of story.projects) openable[project.id] = project.source.href;

export const COMMANDS: Record<string, string> = {
  help: 'list these commands',
  whoami: 'who I am, in one line',
  ls: 'list files: ls, ls projects',
  cd: 'move around; also scrolls the page: cd projects',
  cat: 'print a file: cat about.md',
  open: 'open a link: open github | linkedin | resume | play | email',
  pwd: 'print the current directory',
  nmap: 'scan this site',
  motion: 'turn animations on or off: motion off',
  history: 'commands you typed',
  clear: 'clear the screen',
};

export function run(input: string, cwd: string, history: string[] = []): Result {
  const result = execute(input, cwd, history);
  if (result.signal || !input.trim() || result.action?.type === 'clear') return result;
  if (result.lines.some(line => line.tone === 'err')) return { ...result, signal: blocked };
  return { ...result, signal: { nodes: ['hub'], tone: 'ok' } };
}

function execute(input: string, cwd: string, history: string[]): Result {
  const [command = '', ...args] = input.trim().split(/\s+/);
  const arg = args.join(' ');
  switch (command.toLowerCase()) {
    case '':
      return { lines: [] };
    case 'help':
      return { lines: [{ text: 'Commands:', tone: 'dim' }, ...Object.entries(COMMANDS).map(([name, about]) => ({ text: `  ${name.padEnd(9)} ${about}` })), { text: 'Tab completes, ↑ ↓ go through history.', tone: 'dim' }] };
    case 'whoami':
      return { lines: [{ text: `${portfolio.name}: CS student at UCF, cybersecurity intern at Siemens Energy.` }] };
    case 'pwd':
      return { lines: [{ text: cwd === HOME ? '/home/chan' : `/home/chan/${cwd.slice(2)}` }] };
    case 'ls': {
      const found = resolve(cwd, arg);
      if (!found) return { lines: [{ text: `ls: ${arg}: No such file or directory`, tone: 'err' }] };
      const nodes = found.path === HOME ? SCAN_ORDER : [nodeFor(found.path)];
      return { lines: found.node.kind === 'dir' ? list(found.node) : [{ text: arg }], signal: { nodes, tone: 'ok' } };
    }
    case 'cd': {
      const found = resolve(cwd, arg || HOME);
      if (!found) return { lines: [{ text: `cd: ${arg}: No such file or directory`, tone: 'err' }] };
      if (found.node.kind !== 'dir') return { lines: [{ text: `cd: ${arg}: Not a directory`, tone: 'err' }] };
      return { lines: [], cwd: found.path, action: found.node.section ? { type: 'scroll', id: found.node.section } : undefined, signal: { nodes: [nodeFor(found.path)], tone: 'ok' } };
    }
    case 'cat': {
      if (!arg) return { lines: [{ text: 'cat: which file? Try: ls', tone: 'err' }] };
      const found = resolve(cwd, arg);
      if (!found) return { lines: [{ text: `cat: ${arg}: No such file or directory`, tone: 'err' }] };
      if (found.node.kind === 'dir') return { lines: [{ text: `cat: ${arg}: Is a directory`, tone: 'err' }] };
      return { lines: found.node.read(), signal: { nodes: [nodeFor(found.path)], tone: 'ok' } };
    }
    case 'open': {
      const key = arg.toLowerCase();
      if (openable[key]) return { lines: [{ text: `Opening ${key}…`, tone: 'dim' }], action: { type: 'open', href: openable[key] }, signal: { nodes: ['fw', 'edge', 'gw'], tone: 'ok' } };
      const found = arg ? resolve(cwd, arg) : null;
      if (found?.node.kind === 'file' && found.node.href) return { lines: [{ text: `Opening ${arg}…`, tone: 'dim' }], action: { type: 'open', href: found.node.href }, signal: { nodes: ['fw', 'edge', 'gw'], tone: 'ok' } };
      return { lines: [{ text: `open: try one of: ${['github', 'linkedin', 'resume', 'play', 'email'].join(', ')}`, tone: 'err' }] };
    }
    case 'nmap':
      return { lines: [
        { text: `Nmap scan report for chandinh.dev`, tone: 'dim' },
        { text: 'PORT      STATE  SERVICE' , tone: 'dim' },
        { text: '22/tcp    closed ssh  (nice try)' },
        { text: '80/tcp    open   http → redirects to 443', tone: 'ok' },
        { text: '443/tcp   open   https  portfolio, playground, résumé', tone: 'ok' },
        { text: 'Nothing else is listening. Try: ls', tone: 'dim' },
      ], signal: { nodes: SCAN_ORDER, tone: 'ok' } };
    case 'motion': {
      const value = arg.toLowerCase();
      if (value !== 'on' && value !== 'off') return { lines: [{ text: 'motion: say on or off', tone: 'err' }] };
      return { lines: [{ text: `Animations ${value}.`, tone: 'ok' }], action: { type: 'motion', on: value === 'on' } };
    }
    case 'history':
      return { lines: history.map((entry, index) => ({ text: `${String(index + 1).padStart(4)}  ${entry}` })) };
    case 'clear':
      return { lines: [], action: { type: 'clear' } };
    case 'sudo':
      return { lines: [{ text: 'chan is not in the sudoers file. This incident will be reported.', tone: 'err' }] };
    case 'rm':
      return { lines: [{ text: 'rm: read-only file system. The site is safe.', tone: 'err' }] };
    case 'echo':
      return { lines: [{ text: arg }] };
    case 'exit':
      return { lines: [{ text: 'There’s nowhere to go. Try: open email', tone: 'dim' }] };
    default:
      return { lines: [{ text: `${command}: command not found. Type help.`, tone: 'err' }] };
  }
}

/** Tab completion: finishes a command name, a path, or an open target. */
export function complete(input: string, cwd: string): string {
  const match = /^(\s*)(\S*)(\s+)?(.*)$/.exec(input);
  if (!match) return input;
  const [, lead, command, space, rest] = match;
  if (!space) {
    const options = Object.keys(COMMANDS).filter(name => name.startsWith(command));
    return options.length === 1 ? `${lead}${options[0]} ` : input;
  }
  if (command === 'open' || command === 'motion') {
    const pool = command === 'open' ? ['github', 'linkedin', 'resume', 'play', 'email', ...story.projects.map(project => project.id)] : ['on', 'off'];
    const options = pool.filter(name => name.startsWith(rest));
    return options.length === 1 ? `${lead}${command} ${options[0]}` : input;
  }
  const slash = rest.lastIndexOf('/');
  const base = slash >= 0 ? rest.slice(0, slash + 1) : '';
  const stem = rest.slice(slash + 1);
  const found = resolve(cwd, base || '.');
  if (!found || found.node.kind !== 'dir') return input;
  const options = Object.entries(found.node.children).filter(([name]) => name.startsWith(stem));
  if (options.length !== 1) return input;
  const [name, node] = options[0];
  return `${lead}${command} ${base}${name}${node.kind === 'dir' ? '/' : ''}`;
}
