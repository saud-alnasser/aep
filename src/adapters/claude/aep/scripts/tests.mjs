// What a repository's own files say of its tests and of what a merge does
// there, for the one question an install or an upgrade asks: which command runs
// after each fix, which once before a change lands, which takes long, and when
// that one runs. Facts and a recommendation; the agent judges, the human picks.
//
//   testsHere(repo, { settings, base })  -> { set, commands, merge, recommend, why, text }
//   (also: aep settings --tests)
//
// Reads files only: package.json, Cargo.toml, pyproject.toml, a Makefile or
// justfile, the CI workflows, and the files a host leaves that deploys from git.

import fs from 'node:fs';
import path from 'node:path';

const read = (file) => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
};

const TESTS = /^(?:test|tests|check|lint|typecheck|type-check|e2e|bench|benchmark|soak|stress|integration|smoke|verify|validate|ci)(?:[:_-].+)?$/i;
/** Names that most often take long. A guess, which the agent times before it is written down. */
const SLOW = /e2e|bench|soak|stress|integration|nightly|full|:all|playthrough|load|fuzz/i;

/** Hosts that deploy from git by themselves once a repository is connected, by the file they read. */
const HOSTS = { 'vercel.json': 'Vercel', 'netlify.toml': 'Netlify', 'render.yaml': 'Render', 'railway.json': 'Railway', 'app.json': null, 'fly.toml': null, 'wrangler.toml': 'Cloudflare', 'wrangler.jsonc': 'Cloudflare', 'wrangler.json': 'Cloudflare', 'amplify.yml': 'AWS Amplify' };

const SHIPS = /\b(?:deploy(?:s|ment)?|publish(?:es)?|vercel|netlify|wrangler|flyctl|kubectl|helm|rsync|scp|gcloud|terraform apply|docker(?:\/build-push-action| push)|(?:npm|pnpm|yarn|cargo|twine) (?:run )?(?:publish|deploy|upload))\b/i;

function commandsOf(repo) {
  const found = [];
  const add = (command, from, name) => found.push({ command, from, ...(SLOW.test(name) ? { slow: true } : {}) });
  let scripts = {};
  try {
    scripts = JSON.parse(read(path.join(repo, 'package.json')) ?? '{}').scripts ?? {};
  } catch {
    // Not JSON today: it says nothing.
  }
  const runner = fs.existsSync(path.join(repo, 'pnpm-lock.yaml')) ? 'pnpm' : fs.existsSync(path.join(repo, 'yarn.lock')) ? 'yarn' : ['bun.lock', 'bun.lockb'].some((name) => fs.existsSync(path.join(repo, name))) ? 'bun run' : 'npm run';
  for (const name of Object.keys(scripts)) if (TESTS.test(name)) add(`${runner} ${name}`, 'package.json', name);
  if (fs.existsSync(path.join(repo, 'Cargo.toml'))) add('cargo test', 'Cargo.toml', 'test');
  if (/\bpytest\b/.test(read(path.join(repo, 'pyproject.toml')) ?? '')) add('pytest', 'pyproject.toml', 'test');
  for (const [file, tool] of [['Makefile', 'make'], ['justfile', 'just']]) {
    for (const [, name] of (read(path.join(repo, file)) ?? '').matchAll(/^([A-Za-z][\w-]*)\s*:(?!=)/gm)) if (TESTS.test(name)) add(`${tool} ${name}`, file, name);
  }
  return found;
}

/** The CI workflows that ship something, each with what starts it: `push`, `tag`, `release`, `hand`, `timer`. */
function shipping(repo, base) {
  const dir = path.join(repo, '.github', 'workflows');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => /\.ya?ml$/.test(name)).sort() : [];
  return files.flatMap((name) => {
    const text = (read(path.join(dir, name)) ?? '').replace(/(^|\s)#.*$/gm, '$1');
    const on = /^(?:on|"on"|'on'):([\s\S]*?)(?=^[A-Za-z"'][\w"'-]*:|(?![\s\S]))/m.exec(text)?.[1] ?? '';
    if (!SHIPS.test(text.replace(on, ''))) return [];
    const push = /\bpush\b(?:[ \t]*:[ \t]*\r?\n((?:[ \t]{3,}.*\r?\n?|\s*\r?\n)*))?/.exec(on);
    const under = push?.[1] ?? '';
    const branches = /\bbranches:/.test(under);
    const starts = [
      push && (branches ? new RegExp(`(?:^|[\\s"'\\[,-])(?:${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|\\*\\*?)(?:$|[\\s"'\\],])`, 'm').test(under) : !/\btags:/.test(under)) ? 'push' : null,
      push && /\btags:/.test(under) ? 'tag' : null,
      /\brelease\b/.test(on) ? 'release' : null, /\bworkflow_dispatch\b/.test(on) ? 'hand' : null, /\bschedule\b/.test(on) ? 'timer' : null,
    ].filter(Boolean);
    return starts.length ? [{ file: `.github/workflows/${name}`, starts }] : [];
  });
}

const STARTS = { push: 'a push to the default branch', tag: 'a tag', release: 'a release', hand: 'somebody who starts it by hand', timer: 'a timer' };

export function testsHere(repo, { settings = {}, base = 'main' } = {}) {
  const commands = commandsOf(repo);
  const ships = shipping(repo, base);
  const hosts = Object.entries(HOSTS).filter(([file, host]) => host && fs.existsSync(path.join(repo, file))).map(([file, host]) => ({ file, host }));
  const live = ships.filter((item) => item.starts.includes('push'));
  const apart = ships.filter((item) => !item.starts.includes('push'));
  const recommend = live.length || hosts.length || !apart.length ? 'landing' : 'nightly';
  const why = live.length ? `a merge may ship: ${live.map((item) => item.file).join(', ')} runs on a push to ${base}, so read what it does there`
    : hosts.length ? `a merge may ship: ${hosts.map((item) => `${item.file} is ${item.host}'s, which deploys what lands where the repository is connected`).join('; ')}. See whether it is`
      : apart.length ? `a merge ships nothing by itself: ${apart.map((item) => `${item.file} starts from ${item.starts.map((one) => STARTS[one]).join(' or ')}`).join('; ')}`
        : 'nothing in the files says what a merge does, so the careful one is recommended until the human says';
  const set = Object.fromEntries(['quick', 'gate', 'long', 'long-when'].map((key) => [key, settings[key] || null]));
  const text = [
    'Set now:', ...Object.entries(set).map(([key, value]) => `  ${`${key}:`.padEnd(11)} ${value ?? 'nothing'}`), '',
    'Commands that look like tests, untimed:', ...(commands.length ? commands.map((item) => `  ${item.command}  (${item.from}${item.slow ? ', its name says it may take long' : ''})`) : ['  none found in the files this reads']), '',
    `What a merge does: ${why}.`, `So for long tests, if there are any: long-when: ${recommend}`, '',
    'To settle it, time each command once, then ask the human one question with your recommendation, in this shape:',
    '  quick: <the part that runs in seconds, after each fix>',
    '  gate:  <what a finished change has to pass, under nine minutes>',
    '  long:  <what takes longer than that, or nothing where nothing does>',
    `  long-when: ${recommend}, because ${why}`,
    '    landing: they pass on a change before it lands. A merge waits for them, and nothing untested ships.',
    '    nightly: they run once a night on what landed. Nothing waits, and a failure names what landed since they last passed.',
    '',
  ].join('\n');
  return { set, commands, ships, hosts, recommend, why, text };
}
