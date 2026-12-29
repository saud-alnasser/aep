import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { toy } from './toy.mjs';

const FIVE = {
  'AGENTS.md': '# Shop\n\nRead `.aep/protocol.md`.\n',
  '.github/workflows/checks.yml': 'jobs:\n  aep:\n    steps:\n      - run: node .aep/scripts/aep.mjs check\n      - run: npm test\n',
  '.husky/pre-push': 'npm test\nnode ./.aep/scripts/aep.mjs status\n',
  'README.md': 'It runs on .aep/protocol.md.\n',
  '.aep/.gitignore': 'scratch/\nworktrees/\n*.local.md\n',
  '.aep/protocol.md': '---\nversion: 5.14.0\n---\n# Protocol\n',
  '.aep/product.md': '---\nuse-when: "a vision starts"\n---\n\n# Product\n\nA till for small shops.\nIt adds up.\n\n# Pillars\n\n- Fast.\n',
  '.aep/settings.md': '---\n# How a change is checked.\ngate: "npm test"   # quick enough\nquick: ""\nbase: dev\nsetup: npm ci\ntracker: github\n---\n\n# Settings\n\nWords.\n\n- 2026-01-02: Prices are whole cents.\n  Always.\n- Totals are shown twice.\n',
  '.aep/rules/money.md': '---\npaths:\n  - src/total.mjs\n  - src/tax/**\nuse-when: "changing: a price"\n---\n# Money\n\nRound last.\n',
  '.aep/rules/words.md': '# Words\n\nSay customer.\n',
  '.aep/contexts/till.md': '---\nuse-when: "touching the till"\n---\n\n# The till\n\nSee [[references/npm]] and `.aep/contexts/desk/parts.md`.\n',
  '.aep/contexts/desk/parts.md': '---\nuse-when: "a part of the desk"\n---\n# Parts\n',
  '.aep/contexts/npm.md': '---\nuse-when: "why npm"\n---\n# Why npm\n',
  '.aep/references/npm.md': '---\nversion: 11.2.0\ntool: npm\nsource: https://docs.npmjs.com\nuse-when: "adding a package"\n---\n# npm\r\n\r\nUse ci.\r\n',
  '.aep/contexts/Git.md': '# Git here\n',
  '.aep/references/git.md': '# git\n',
  '.aep/contexts/npm-tool.md': '# Another\n',
  '.aep/jobs/old.md': 'theirs\n',
  '.aep/notes/own.md': 'theirs\n',
  '.aep/efforts/1-tax/spec.md': '---\nstatus: implemented\n---\n# Tax\n',
  '.aep/efforts/2-euro/spec.md': '---\nstatus: accepted\n---\n# Euro\n',
};
const all = (folder) => Object.fromEntries(fs.readdirSync(folder, { recursive: true }).filter((one) => fs.statSync(path.join(folder, one)).isFile()).map((one) => [one.replaceAll('\\', '/'), fs.readFileSync(path.join(folder, one), 'latin1')]));

test('from version 5 and back, each twice', (t) => {
  const at = toy({ files: FIVE });
  t.after(at.away);
  const aep = path.join(at.root, '.aep');
  at.put({ '.aep/settings.local.md': '- 2026-02-03: Show me each screen.\n' });
  fs.mkdirSync(at.env.AEP_HOME, { recursive: true });
  fs.writeFileSync(path.join(at.env.AEP_HOME, 'settings.md'), '# Settings\n\n- 2026-01-01: Short answers.\n');
  const before = all(at.root);
  const go = (how, ...more) => { const its = at.run('setup.mjs', {}, [how, at.root, ...more]); assert.equal(its.code, 0, its.err); return its.out; };

  at.put({ '.git/hooks/pre-commit': '#!/bin/sh\nnode .aep/scripts/aep.mjs check\n' });
  before['.git/hooks/pre-commit'] = '#!/bin/sh\nnode .aep/scripts/aep.mjs check\n';
  // What would break outside is named before anything moves, and changed by nobody.
  const outside = ['.github/workflows/checks.yml:4: - run: node .aep/scripts/aep.mjs check', '.husky/pre-push:2: node ./.aep/scripts/aep.mjs status', '.git/hooks/pre-commit:2: node .aep/scripts/aep.mjs check', 'AGENTS.md:3: Read `.aep/protocol.md`.'].map((one) => `- ${one}`).join('\n');
  const first = go('--from-5');
  assert.match(first, /Nothing was moved yet/);
  assert.ok(first.includes(`${outside}\n\n`), first);
  assert.deepEqual(all(at.root), before);

  const said = go('--from-5', '--go');
  assert.ok(said.includes(`none was changed:\n${outside}\n\n`), said);
  const now = all(at.root);
  for (const [name, text] of Object.entries(before)) if (name !== '.aep/protocol.md' && !name.startsWith('.git/')) assert.equal(now[name], text, name);
  assert.equal(now['.aep/protocol-5.md'], before['.aep/protocol.md']);
  assert.match(now['.aep/project.md'], /- format: 1\n- what: A till for small shops\. It adds up\.\n[\s\S]*- base: work starts from `dev` and goes into it\n- setup: `npm ci`, in each new work folder\n- check: `npm test`\n$/);
  assert.match(now['.aep/rules.md'], /Prices are whole cents\. Always\.[\s\S]*`\.aep\/rules\/money\.md`: changing: a price; in src\/total\.mjs, src\/tax\/\*\*\n- `\.aep\/rules\/words\.md`: always\n$/);
  assert.match(now['.aep/notes/till.md'], /^---\nwhen: touching the till\nchecked: \d{4}-\d\d-\d\d\n---\n# The till\n\nSee \[\[notes\/npm-2\]\] and `\.aep\/notes\/desk\/parts\.md`\.\n$/);
  assert.match(now['.aep/notes/npm-2.md'], /version: 11\.2\.0\nsource: https:\/\/docs\.npmjs\.com\n---\n# npm\n\nUse ci\./);
  assert.match(now['.aep/notes/npm-tool.md'], /# Another/);
  assert.match(now['.aep/notes/Git.md'], /# Git here/);
  assert.match(now['.aep/notes/git-tool.md'], /# git\n/);
  assert.match(said, /not taken over[\s\S]*- tracker: github\nWords\.\n- Totals are shown twice\.\n/);
  assert.match(said, /counts as live[\s\S]*Still open in version 5: 2-euro\.[\s\S]*Short answers[\s\S]*Show me each screen/);
  assert.equal(fs.existsSync(path.join(at.env.AEP_HOME, 'wishes.md')), false); // theirs to say
  assert.match(at.start('rules'), /Prices are whole cents/);
  assert.match(at.start('notes'), /`\.aep\/notes\/npm-2\.md`: adding a package/);
  assert.match(go('--from-5'), /version 6 already/);

  at.put({ '.aep/notes/new.md': 'new\n', '.aep/jobs/a.md': '# A\n', '.aep/notes/till.md': 'changed\n' });
  const back = go('--to-5');
  assert.deepEqual(all(at.root), before);
  assert.equal(fs.existsSync(path.join(aep, 'notes/desk')), false);
  const kept = /kept in (\S+): /.exec(back)[1];
  assert.deepEqual(all(kept), { 'jobs/a.md': '# A\n', 'notes/new.md': 'new\n', 'notes/till.md': 'changed\n' });
  assert.match(go('--to-5'), /version 5 already/);

  // It broke off before the last step: once more ends it.
  go('--from-5', '--go');
  fs.renameSync(path.join(aep, 'protocol-5.md'), path.join(aep, 'protocol.md'));
  fs.rmSync(path.join(aep, 'notes/till.md'));
  go('--from-5');
  assert.deepEqual(all(at.root), now);
  // Its list is broken: the way back says so, the way over makes it again.
  fs.writeFileSync(path.join(aep, 'from-5.json'), '{ "files": {');
  assert.match(at.run('setup.mjs', {}, ['--to-5', at.root]).err, /can't be read[\s\S]*Nothing was changed/);
  assert.match(go('--from-5'), /made again/);
  // A newer version 5 was put in meanwhile: it stays, and the older page is kept.
  at.put({ '.aep/protocol.md': 'newer\n' });
  assert.match(go('--to-5'), /protocol-5\.md/);
  assert.equal(all(at.root)['.aep/protocol.md'], 'newer\n');
  assert.equal(all(at.root)['.aep/protocol-5.md'], undefined);
});

test('it writes over nothing, and stops where there is no version 5', (t) => {
  const at = toy({ files: { ...FIVE, '.aep/rules.md': 'theirs\n' } });
  t.after(at.away);
  const before = all(at.root);
  assert.equal(at.run('setup.mjs', {}, ['--from-5', at.root]).code, 1);
  assert.equal(at.run('setup.mjs', {}, ['--from-5', at.top]).code, 1);
  assert.equal(at.run('setup.mjs', {}, ['--to-5', at.top]).code, 1);
  assert.deepEqual(all(at.root), before);
  for (const name of ['.aep/rules.md', '.aep/product.md', '.aep/settings.md']) fs.rmSync(path.join(at.root, name));
  // A project that itself lies in a work folder is read as any other.
  const deep = path.join(at.top, 'worktrees/deep');
  fs.cpSync(at.root, deep, { recursive: true });
  assert.match(at.run('setup.mjs', {}, ['--from-5', deep]).out, /Nothing was moved yet[\s\S]*AGENTS\.md:3/);
  assert.equal(at.run('setup.mjs', {}, ['--from-5', at.root, '--go']).code, 0); // half a version 5 goes too
});
