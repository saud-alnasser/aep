import assert from 'node:assert/strict';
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
  assert.deepEqual(JSON.parse(now['.claude/settings.json']), { enabledPlugins: { 'aep@aep-marketplace': false } });
  assert.match(said, /plugin is switched off for this project alone, in \.claude\/settings\.json[\s\S]*started anew/);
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

test('version 5\'s plugin goes off in this project alone, and comes back as it was', (t) => {
  const home = '{ "enabledPlugins": { "aep@aep-marketplace": true } }\n';
  const cases = {
    'other settings': '{\r\n\t"model": "opus",\r\n\t"permissions": { "allow": ["Bash(npm test)", "Read"] }\r\n}\r\n',
    'other plugins': '{\n    "enabledPlugins": {\n        "lint@tools": true\n    },\n    "model": "opus"\n}',
    'on by name': '{ "enabledPlugins": { "aep@aep-marketplace" : true, "lint@tools": false } }',
    'an empty list': '{\n  "enabledPlugins": {}\n}\n',
    'nothing in it': '{}\n',
    'off already': '{ "enabledPlugins": { "aep@aep-marketplace": false } }\n',
  };
  for (const [name, text] of Object.entries(cases)) {
    const at = toy({ files: { ...FIVE, '.claude/settings.json': text } });
    t.after(at.away);
    const own = '{ "enabledPlugins": { "aep@aep-marketplace": true }, "env": { "TOKEN": "theirs" } }\n';
    at.put({ '.claude/settings.local.json': own });
    fs.mkdirSync(at.env.CLAUDE_CONFIG_DIR, { recursive: true });
    fs.writeFileSync(path.join(at.env.CLAUDE_CONFIG_DIR, 'settings.json'), home);
    const file = (one) => fs.readFileSync(path.join(at.root, one), 'utf8');
    const parsed = (one) => JSON.parse(file(one));
    const go = (how, ...more) => { const its = at.run('setup.mjs', {}, [how, at.root, ...more]); assert.equal(its.code, 0, its.err); return its.out; };
    const before = all(at.root);
    go('--from-5', '--go');
    const now = parsed('.claude/settings.json');
    assert.equal(now.enabledPlugins['aep@aep-marketplace'], false, name);
    const { enabledPlugins: { 'aep@aep-marketplace': gone, ...plugins }, ...rest } = now;
    const { enabledPlugins: { 'aep@aep-marketplace': was, ...others } = {}, ...more } = JSON.parse(text);
    assert.deepEqual([plugins, rest], [others, more], name);
    assert.equal(parsed('.claude/settings.local.json').enabledPlugins['aep@aep-marketplace'], false, name); // it would win over the other
    assert.doesNotMatch(file('.aep/from-5.json'), /theirs/); // that list is committed
    const once = all(at.root);
    assert.doesNotMatch(go('--from-5'), /plugin/);
    assert.deepEqual(all(at.root), once, name);
    go('--to-5');
    assert.deepEqual(all(at.root), before, name);
    assert.equal(fs.readFileSync(path.join(at.env.CLAUDE_CONFIG_DIR, 'settings.json'), 'utf8'), home);
  }
  // Settings that can't be read stay, and it is said. A project moved by an earlier release: once more switches the plugin off.
  const at = toy({ files: { ...FIVE, '.claude/settings.json': '{ "model": ' } });
  t.after(at.away);
  const go = (how) => at.run('setup.mjs', {}, [how, at.root, ...(how === '--from-5' ? ['--go'] : [])]).out;
  assert.match(go('--from-5'), /settings\.json can't be changed safely[\s\S]*by hand/);
  assert.equal(fs.readFileSync(path.join(at.root, '.claude/settings.json'), 'utf8'), '{ "model": ');
  at.put({ '.claude/settings.json': '{ "model": "opus" }\n' });
  assert.match(go('--from-5'), /version 6 already\.[\s\S]*switched off/);
  // Moved in a work folder: the project's own personal settings still say "on", and that is told and mended after the merge.
  const own = toy({ files: FIVE });
  t.after(own.away);
  own.put({ '.claude/settings.local.json': '{ "enabledPlugins": { "aep@aep-marketplace": true } }\n' });
  const folder = path.join(own.root, '.aep/worktrees/move');
  own.git('worktree', 'add', '-q', '-b', 'move', folder);
  assert.match(own.run('setup.mjs', {}, ['--from-5', folder, '--go']).out, /shop\/\.claude\/settings\.local\.json still says that the plugin is on[\s\S]*run --from-5 for \S+shop once more/);
  own.git('-C', folder, 'add', '-A'); own.git('-C', folder, 'commit', '-qm', 'to version 6'); own.git('merge', '-q', 'move');
  own.run('setup.mjs', {}, ['--from-5', own.root]);
  assert.equal(JSON.parse(fs.readFileSync(path.join(own.root, '.claude/settings.local.json'), 'utf8')).enabledPlugins['aep@aep-marketplace'], false);
  // Somebody wrote into it since: their lines stay.
  at.put({ '.claude/settings.json': '{ "model": "opus", "enabledPlugins": { "aep@aep-marketplace": false, "lint@tools": true } }\n' });
  go('--to-5');
  assert.equal(fs.readFileSync(path.join(at.root, '.claude/settings.json'), 'utf8'), '{ "model": "opus", "enabledPlugins": { "aep@aep-marketplace": true, "lint@tools": true } }\n');
});
