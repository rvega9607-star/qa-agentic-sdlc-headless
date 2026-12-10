import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const pin = git('ls-files', '--stage', 'core').split(' ')[1];
const upstream = 'https://github.com/rvega9607-star/qa-agentic-sdlc/blob/';

test('readers can reach all first-party guides and follow local and pinned core file links', () => {
  const pages = git('ls-files', '-z', '--cached', '--others', '--exclude-standard', '*.md').split('\0').filter(Boolean);
  const visited = new Set();
  function visit(page) {
    if (visited.has(page)) return;
    visited.add(page);
    for (const [, href] of read(page).matchAll(/\[[^\]\n]*\]\(([^)\s]+)\)/g)) {
      const path = href.split('#')[0];
      if (!path) continue;
      if (path.startsWith(upstream)) {
        assert.ok(path.startsWith(upstream + pin + '/'), page + ' references a different core revision: ' + path);
        assert.ok(existsSync(join(root, 'core', path.slice((upstream + pin + '/').length))), page + ': ' + path);
      } else if (!/^[a-z][a-z\d+.\-]*:/i.test(path)) {
        const target = relative(root, resolve(root, dirname(page), decodeURIComponent(path)))
          .split(sep)
          .join('/');
        assert.ok(!target.startsWith('../') && existsSync(join(root, target)), page + ': ' + path);
        if (pages.includes(target)) visit(target);
      }
    }
  }
  visit('README.md');
  assert.deepEqual(
    pages.filter((page) => !visited.has(page)),
    [],
    'Link new guides from the README or a linked guide',
  );
});

test('each pinned role card has an entry in the reuse guide', () => {
  const catalog = read('docs/reuse-agents.md');
  for (const dir of readdirSync(join(root, 'core/agents'), { withFileTypes: true })) {
    if (dir.isDirectory() && existsSync(join(root, 'core/agents', dir.name, 'SKILL.md'))) {
      assert.ok(catalog.includes(upstream + pin + '/agents/' + dir.name + '/SKILL.md'), dir.name);
    }
  }
});

test('the documented case-plan example detects an uncovered criterion', (t) => {
  const sample = 'core/examples/story.json';
  const command = (path) =>
    spawnSync(process.execPath, ['examples/check-case-plan.mjs', path], { cwd: root, encoding: 'utf8' });
  const good = command(sample);
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /DRAFT-17: 3 cases cover 2 criteria/);
  const story = JSON.parse(read(sample));
  story.criteria.push({ id: 'AC3', behavior: 'Another editor can view the saved title.' });
  const dir = mkdtempSync(join(tmpdir(), 'qa-doc-example-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'story.json');
  writeFileSync(file, JSON.stringify(story));
  const rejected = command(file);
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /Uncovered acceptance criterion/);
});
