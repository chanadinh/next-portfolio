import test from 'node:test';
import assert from 'node:assert/strict';
import { complete, HOME, resolve, run } from '../lib/portfolio-shell';

const texts = (input: string, cwd = HOME) => run(input, cwd).lines.map(line => line.text);

test('help lists every command', () => {
  const output = texts('help').join('\n');
  for (const name of ['whoami', 'ls', 'cd', 'cat', 'open', 'nmap', 'motion', 'clear']) assert.match(output, new RegExp(`\\b${name}\\b`));
});

test('ls lists the home directory and subdirectories', () => {
  assert.deepEqual(texts('ls'), ['about.md  background.log  experience/  projects/  skills/  now.txt  contact.sh  resume.pdf']);
  assert.deepEqual(texts('ls projects'), ['escape-room  paemon']);
  assert.equal(run('ls nope', HOME).lines[0].tone, 'err');
});

test('paths resolve relative, absolute and with ..', () => {
  assert.equal(resolve('~/projects', '..')?.path, HOME);
  assert.equal(resolve('~/projects', '~/skills/ai')?.path, '~/skills/ai');
  assert.equal(resolve(HOME, './projects/../experience/01')?.path, '~/experience/01');
  assert.equal(resolve(HOME, 'projects/missing'), null);
});

test('cd changes directory and scrolls to its section', () => {
  assert.deepEqual(run('cd projects', HOME), { lines: [], cwd: '~/projects', action: { type: 'scroll', id: 'work' } });
  assert.equal(run('cd', '~/projects').cwd, HOME);
  assert.match(texts('cd about.md')[0], /Not a directory/);
});

test('cat prints files and refuses directories', () => {
  assert.match(texts('cat about.md')[0], /Computer Science at UCF/);
  assert.match(texts('cat escape-room', '~/projects').join(' '), /4,600 requests/);
  assert.match(texts('cat projects')[0], /Is a directory/);
  assert.match(texts('cat')[0], /which file/);
});

test('open returns a link action, including for project files', () => {
  assert.deepEqual(run('open github', HOME).action, { type: 'open', href: 'https://github.com/chanadinh' });
  assert.deepEqual(run('open resume.pdf', HOME).action, { type: 'open', href: '/resume' });
  assert.equal(run('open nowhere', HOME).action, undefined);
});

test('motion, clear and unknown commands', () => {
  assert.deepEqual(run('motion off', HOME).action, { type: 'motion', on: false });
  assert.equal(run('motion maybe', HOME).action, undefined);
  assert.deepEqual(run('clear', HOME).action, { type: 'clear' });
  assert.match(texts('hack')[0], /command not found/);
  assert.deepEqual(run('   ', HOME).lines, []);
});

test('history numbers past commands', () => {
  assert.deepEqual(run('history', HOME, ['ls', 'whoami']).lines.map(line => line.text), ['   1  ls', '   2  whoami']);
});

test('tab completes commands, paths and open targets', () => {
  assert.equal(complete('wh', HOME), 'whoami ');
  assert.equal(complete('c', HOME), 'c');
  assert.equal(complete('cd pro', HOME), 'cd projects/');
  assert.equal(complete('cat projects/es', HOME), 'cat projects/escape-room');
  assert.equal(complete('cat ab', HOME), 'cat about.md');
  assert.equal(complete('open lin', HOME), 'open linkedin');
  assert.equal(complete('motion of', HOME), 'motion off');
});
