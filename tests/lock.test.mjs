import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { toy } from './toy.mjs';

/** A stand-in for GitHub: it keeps what it is given, and notes each change. */
const HUB = `import fs from 'node:fs';
const file = new URL('./hub.json', import.meta.url);
const all = JSON.parse(fs.readFileSync(file, 'utf8'));
const [, what, ...more] = process.argv.slice(2);
const way = more.includes('-X') ? more[more.indexOf('-X') + 1] : 'GET';
const body = more.includes('--input') ? JSON.parse(fs.readFileSync(0, 'utf8')) : null;
const say = (it) => console.log(JSON.stringify(it));
if (way === 'GET') { const got = what === 'repos/ana/shop/rulesets' ? all.sets.map(({ id, name }) => ({ id, name })) : /rulesets\\/\\d/.test(what) ? all.sets.find((one) => one.id === Number(what.split('/').at(-1))) : all.gets[what.split('?')[0]]; if (got === undefined) { console.error('gh: Not Found (HTTP 404)'); process.exit(1); } say(got); }
else {
  all.did.push([way, what, body]);
  if (all.refuse) { console.error('gh: Upgrade to GitHub Pro (HTTP 403)'); process.exit(1); }
  if (what.endsWith('immutable-releases')) all.gets[what] = { enabled: true };
  else if (way === 'POST') all.sets.push({ id: all.sets.length + 1, ...body }); else all.sets = all.sets.map((one) => (one.id === Number(what.split('/').at(-1)) ? { id: one.id, ...body } : one));
  fs.writeFileSync(file, JSON.stringify(all)); say({});
}
`;
const run = (name, conclusion = 'success', id = 15368) => ({ name, conclusion, app: { id } });

function hub(t, { runs = [[run('test'), run('lint'), run('bot', 'success', 7)], [run('test'), run('docs')], []], admin = true, more = {} } = {}) {
  const at = toy();
  t.after(at.away);
  const file = path.join(at.top, 'hub.json');
  const gets = { 'repos/ana/shop': { full_name: 'ana/shop', default_branch: 'main', permissions: { admin } }, 'repos/ana/shop/pulls': runs.map((_, i) => ({ head: { sha: `c${i}` } })), ...Object.fromEntries(runs.map((its, i) => [`repos/ana/shop/commits/c${i}/check-runs`, { check_runs: its }])) };
  fs.writeFileSync(at.env.AEP_GH, HUB);
  fs.writeFileSync(file, JSON.stringify({ sets: [], did: [], gets, ...more }));
  const now = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  return { at, now, set: (how) => { const all = now(); how(all); fs.writeFileSync(file, JSON.stringify(all)); }, go: (...args) => at.run('setup.mjs', {}, ['--lock', at.root, ...args]) };
}

test('it shows first, puts on what is missing, and once more changes nothing', (t) => {
  const { at, go, now, set } = hub(t);
  const said = go();
  assert.equal(said.code, 0, said.err);
  assert.match(said.out, /Nothing was changed[\s\S]*MISSING: main[\s\S]*checks passed on it: test\.[\s\S]*MISSING: only the owner[\s\S]*signed in as the owner[\s\S]*with --put/);
  assert.deepEqual(now().did, []);
  assert.match(go('--put').out, /The lock is on/);
  const did = now().did;
  assert.deepEqual(did.map(([way, what]) => `${way} ${what}`), ['POST repos/ana/shop/rulesets', 'POST repos/ana/shop/rulesets', 'PUT repos/ana/shop/immutable-releases']);
  assert.deepEqual(did[0][2].rules.map((one) => one.type), ['deletion', 'non_fast_forward', 'required_status_checks']);
  assert.deepEqual(did[0][2].rules[2].parameters.required_status_checks, [{ context: 'test', integration_id: 15368 }]);
  assert.match(go('--put').out, /nothing to change/);
  assert.equal(now().did.length, 3);
  assert.match(go().out, /Nothing is missing/);
  // Somebody turned one off: it is seen, and mended in its place.
  set((all) => { all.sets[1].enforcement = 'disabled'; });
  assert.match(go().out, /it is off/);
  go('--put');
  assert.equal(now().did.at(-1).slice(0, 2).join(' '), 'PUT repos/ana/shop/rulesets/2');
  assert.equal(at.git('status', '--porcelain'), '');
});

test('no check, no right, no answer', (t) => {
  const none = hub(t, { runs: [[]] });
  assert.match(none.go().out, /waits for no check/);
  none.go('--put');
  assert.deepEqual(none.now().did[0][2].rules.map((one) => one.type), ['deletion', 'non_fast_forward']);
  const other = hub(t, { admin: false });
  assert.match(other.go('--put').err, /not the person's own/);
  assert.deepEqual(other.now().did, []);
  const poor = hub(t, { more: { refuse: true } });
  const its = poor.go('--put');
  assert.equal(its.code, 1);
  assert.match(its.err, /Upgrade to GitHub Pro/);
});

test('putting it on waits for their yes, and so does changing the rules by hand', (t) => {
  const { at } = hub(t);
  const line = `node setup.mjs --lock "${at.root.replaceAll('\\', '/')}"`;
  assert.equal(at.wall(line), null);
  const no = at.wall(`${line} --put`);
  assert.match(no, /puts rules on ana\/shop on GitHub/);
  assert.match(at.wall('gh api -X PUT repos/ana/shop/rulesets/2 --input x.json'), /AEP held/);
  assert.match(at.wall('gh api -X DELETE repos/ana/shop/branches/main/protection'), /AEP held/);
  assert.equal(at.wall('gh api repos/ana/shop/rulesets'), null);
  at.chat.person('Put the lock on.');
  assert.equal(at.wall(`${line} --put # ordered: "put the lock on"`), null);
});
