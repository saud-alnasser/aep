// Who decides about a merge: whose project it is, then whether it is live and whether others use it, then the risk. Worked out here,
// so that no agent asks out of caution. The start of each chat says what comes of it.
//   node merge.mjs [<folder>]                 what goes into main by itself here, and what asks
//   node merge.mjs <folder> <low|medium|high>  one line: "goes in" or "asks, because …"
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { own } from './finish.mjs';
import { ask, project } from './git.mjs';
import { whose } from './pages.mjs';

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
const RISKS = ['low', 'medium', 'high'];
const SENDS = /\b(npm|pnpm|yarn|bun|cargo|poetry|uv|gem) (?:\S+ )*?publish\b|\btwine upload\b|\bdotnet nuget push\b|vsce publish|gh-action-pypi-publish|JS-DevTools\/npm-publish|docker\/build-push-action|docker push|\bgh release create\b|action-gh-release|action-electron-builder|\bsemantic-release\b|ncipollo\/release-action|actions\/create-release/;
const DEPLOYS = /\bdeploy(s|ment)?\b|wrangler|vercel|netlify|flyctl|\brsync\b|\bssh\b|kubectl|terraform apply|eas (build|submit|update)|\brun [\w:-]*(release|publish|ship)\b|\buses:\s*["']?(?![^\s@]*(test-?result|drafter|notes|changelog))[^\s@]*\b(release|publish)/i;
const COLLECTS = /changesets\/action|release-please|\bknope\b/;
/** Hosts that take main themselves, with no workflow that says so, and the word by which a workflow shows that it does it instead. */
const HOSTS = { 'vercel.json': 'vercel', 'netlify.toml': 'netlify', 'wrangler.toml': 'wrangler', 'wrangler.jsonc': 'wrangler', 'fly.toml': 'fly', 'render.yaml': 'render', 'railway.json': 'railway', 'app.yaml': 'gcloud', Procfile: 'heroku', 'amplify.yml': 'amplify' };

/** A condition that waits for a release, a tag or a new version, in each of its ways; one that says the opposite, or lets main through as well, doesn't. */
const waits = (text) => [...text.matchAll(/(?:^|\n)[ \t]*(?:- )?if:([^\n]*)/g)].some(([, one]) => !/!=|!\s*(startsWith|contains|\()/.test(one) && one.split('||').every((way) => /refs\/tags|ref_type|\brelease|published|outputs\.[\w-]*(version|publish|tag)|steps\.[\w-]*version/i.test(way)));

/** The part of a workflow that sends or deploys whenever it starts: `{ sends }`, or null where each such part waits. */
function unguarded(text, root, deep = 0) {
  const wide = /\n([ \t]+)[\w-]+:/.exec(text)?.[1] ?? '  ';
  let found = null;
  for (const job of text.split(new RegExp(`\\n(?=${wide}[\\w"'-]+:)`)).slice(1)) {
    const at = job.search(/\n[ \t]+steps:/);
    const head = at < 0 ? job : job.slice(0, at);
    if (waits(head)) continue;
    // Another workflow of this project that the job calls: what stands in there happens here.
    const called = deep < 3 && /\n[ \t]+uses:\s*["']?\.\/(\.github\/workflows\/[\w.-]+)/.exec(head)?.[1];
    const inner = called ? unguarded(jobsIn(read(path.join(root, called))), root, deep + 1) : null;
    // A tool that collects merges into a release pull request sends only once that one is in. What stands beside it in the job doesn't wait for that.
    const steps = at < 0 ? [] : job.slice(at).split(/\n(?=[ \t]+- )/).slice(1).filter((one) => !COLLECTS.test(one)).map((one) => { const own = /\buses:\s*["']?\.\/([\w./-]+)/.exec(one)?.[1]; return own ? `${one}\n${read(path.join(root, own, 'action.yml')) || read(path.join(root, own, 'action.yaml'))}` : one; });
    const acts = steps.filter((one) => SENDS.test(one) || DEPLOYS.test(one));
    const loose = acts.filter((one) => !waits(one));
    const top = !COLLECTS.test(head) && (!called || !inner) ? head : '';
    if (!inner && !loose.length && (acts.length || !(SENDS.test(top) || DEPLOYS.test(top)))) continue;
    const sends = Boolean(inner?.sends) || loose.some((one) => SENDS.test(one)) || SENDS.test(top);
    if (!found || sends) found = { sends };
  }
  return found;
}
const jobsIn = (text) => { const its = text.replace(/\r\n/g, '\n').replace(/^\s*#.*$/gm, ''); return its.slice(Math.max(0, its.search(/^jobs:/m))); };

/** What brings main to people. `each`: every merge does; `own`: a release step of its own; `none`: nothing that can be seen; `unclear`.
 * `lasts`: what goes out can't be taken back, such as a version of a package. */
export function release(root, said = '') {
  // What stands behind the first words says which step it is: "own step: the merge that raises the version".
  const from = /^[^:,]*[:,] *(.+)$/.exec(said)?.[1] ?? 'its project.md';
  if (/^every|^each/i.test(said)) return { how: 'each', from, lasts: /publish|package/i.test(said) };
  if (/^(own|separate|by hand|manual|an? (tag|button|release)\b|tags?\b)/i.test(said)) return { how: 'own', from, lasts: true };
  if (/^(none|nothing)/i.test(said)) return { how: 'none', from };
  const folder = path.join(root, '.github/workflows');
  let names = []; try { names = fs.readdirSync(folder).filter((one) => /\.ya?ml$/.test(one)).sort(); } catch { /* none */ }
  let found = null;
  let dark = null;
  for (const name of names) {
    const text = read(path.join(folder, name)).replace(/^\s*#.*$/gm, '');
    const jobs = jobsIn(text);
    // What starts it: the block under `on:`, in any of its three forms.
    const on = /^["']?on["']?:([^\n]*(?:\n(?:[ \t][^\n]*|(?=\n)))*)/m.exec(text)?.[1] ?? '';
    const starts = (what) => new RegExp(`(^|[\\s\\[,])${what}\\s*(:|,|\\]|$)`, 'm').test(on);
    const push = /(?:^|\n)([ \t]*)push:([^\n]*(?:\n\1[ \t]+[^\n]*)*)/.exec(on)?.[2];
    const main = push === undefined ? starts('push') : /\bbranches:[\s\S]*?\b(main|master|trunk)\b|\bbranches:\s*\[?\s*["']?\*/.test(push) || (/branches-ignore:/.test(push) ? !/branches-ignore:[\s\S]*?\b(main|master|trunk)\b/.test(push) : !/\b(branches|tags(-ignore)?):/.test(push));
    const from = `.github/workflows/${name}`;
    // One that follows another workflow, a merged pull request or the clock takes what is in main as well.
    const follows = starts('workflow_run') || starts('schedule') || (/pull_request/.test(on) && /\bclosed\b/.test(on));
    const open = main || follows ? unguarded(jobs, root) : null;
    if (open) return { how: 'each', from, lasts: open.sends };
    // A step of its own is one that is seen to start by itself: at a tag, a release, a button, or from a tool that collects. A preview of a pull request is none, and with a button beside it nobody can tell.
    const sends = SENDS.test(jobs);
    const collects = COLLECTS.test(jobs);
    if (!sends && !DEPLOYS.test(jobs) && !collects) continue;
    const sure = main || push !== undefined || ['release', 'create'].some(starts);
    if (!sure && !['workflow_dispatch', 'repository_dispatch'].some(starts)) continue;
    if (!sure && starts('pull_request(_target)?')) { dark ??= from; continue; }
    found ??= { from, lasts: sends || collects, text: '' };
    found.text += jobs;
  }
  // A host that takes main by itself hides behind no other step, unless that step is its own.
  const host = Object.entries(HOSTS).find(([one, word]) => fs.existsSync(path.join(root, one)) && !(found && new RegExp(word, 'i').test(found.text)))?.[0];
  if (host || (dark && !found)) return { how: 'unclear', from: host ?? dark };
  return found ? { how: 'own', from: found.from, lasts: found.lasts } : { how: 'none' };
}

/** Main as the others have it, else as it is here; null where there is none. */
const mains = (root) => {
  const all = (ask(root, 'for-each-ref', '--format=%(refname)', 'refs/remotes', 'refs/heads/main', 'refs/heads/master', 'refs/heads/trunk') ?? '').split('\n').filter((ref) => /^refs\/(heads|remotes\/[^/]+)\/(main|master|trunk)$/.test(ref));
  const first = (test) => all.filter(test).slice(0, 1);
  const far = all.filter((ref) => ref.startsWith('refs/remotes/'));
  return [...(far.some((ref) => ref.startsWith('refs/remotes/origin/')) ? first((ref) => ref.startsWith('refs/remotes/origin/')) : far.slice(0, 1)), ...first((ref) => ref.startsWith('refs/heads/'))];
};

/** What holds in a project: `{ own, live, used, upTo, why, goes, missing }`. `upTo` is the highest risk that goes in by itself, or null. */
export function rule(root) {
  const its = whose(root);
  const main = its?.own === false ? null : its?.main;
  const page = read(own(root, 'project.md') ?? '');
  // A branch doesn't say about itself that nobody uses the project: where main has the line, main's counts.
  const held = main ? mains(root) : [];
  const there = held.map((ref) => ask(root, 'show', `${ref}:.aep/project.md`)).filter(Boolean);
  const line = (name, from = [...there, page]) => from.map((one) => new RegExp(`^(?:- *)?${name}: *(.+)$`, 'mi').exec(one)?.[1].trim()).find(Boolean);
  const [stage, users, allowed] = [line('stage'), line('users'), (/^(?:- *)?auto-merge: *none\b/mi.test(page) ? 'none' : line('auto-merge', held.length ? there : [page]))?.toLowerCase().match(/^(none|low|medium|high)\b/)?.[1]];
  let goes = release(root, line('release'));
  if (allowed === 'none') return { own: Boolean(main), upTo: null, goes, missing: [], why: '`auto-merge: none` stands in its project.md' };
  // In somebody else's project only its own word counts, as it stands in their main.
  if (!main) {
    const theirs = /^(?:- *)?auto-merge: *(low|medium|high)\b/mi.exec([...new Set(['upstream', 'origin', ...Object.keys(project(root)?.remotes ?? {})])].flatMap((from) => ['HEAD', 'main', 'master'].map((one) => `refs/remotes/${from}/${one}`)).filter((ref) => ask(root, 'rev-parse', '--verify', '-q', ref) !== null).slice(0, 1).map((ref) => ask(root, 'show', `${ref}:.aep/project.md`))[0] ?? '')?.[1].toLowerCase();
    return { own: false, upTo: theirs ?? null, goes, missing: [], why: theirs ? `it is not theirs, and its own rules let ${theirs} risk in` : 'it is not their project' };
  }
  // Written nowhere, what can be seen here counts: a version that is out, or a way to people.
  const signs = [goes.from, (ask(root, 'tag', '--list') ?? '').trim() && 'its version tags'].filter(Boolean);
  const live = stage ? !/^((pre-)?alpha|beta|prototype|draft|paused)\b/i.test(stage) : signs.length > 0;
  const used = users ? !/^(none|nobody|no one|no users?\b|(only|just) (them|the person|me|myself)\b|(me|myself)\b|0\b)/i.test(users) || /\b(and|but|except|plus|besides?|with)\b|[&+]/i.test(users) : signs.length > 0;
  if (signs.includes('its version tags') && goes.how === 'none' && !goes.from && !(stage && users)) goes = { how: 'own', from: 'its version tags' };
  // Something live reaches people somehow. Nothing shows how: that isn't "main only collects".
  if (live && used && goes.how === 'none' && !goes.from) goes = { how: 'unclear' };
  const missing = [!stage && 'stage', !users && 'users', goes.how === 'unclear' && stage && users && 'release'].filter(Boolean);
  const collects = goes.how === 'own' || goes.how === 'none';
  // Live and used, and main only collects: low risk goes in, since nobody meets it before the release, and that one asks.
  const table = live ? (!used || collects ? 'low' : null) : used ? 'medium' : 'high';
  // Where a merge goes out at once it is a release, and no line lets more of that in.
  const out = live && used && !collects;
  // Their own line counts where it is stricter than the table, and where it lets in more of a project that is live.
  const upTo = !out && allowed && (live || RISKS.indexOf(allowed) < RISKS.indexOf(table)) ? allowed : table;
  const seen = (known, text) => (known ? text : `${text} as far as can be seen here (${signs.join(', ') || 'no version is out, and nothing puts one out'})`);
  return { own: true, live, used, upTo, out, goes, missing, why: `it is theirs, ${seen(stage, `it is ${live ? 'live' : 'not live'}`)}, and ${seen(users, used ? 'others use it' : 'nobody else uses it')}${upTo !== table ? `, and its project.md allows \`auto-merge: ${allowed}\`` : ''}` };
}

/** Whether a branch changes nothing but files under `.aep/`, which reach nobody. Its rules and the lines that decide here are none of them: those count by their risk. */
function unseenBy(root) {
  const main = mains(root)[0];
  const its = main && ask(root, 'diff', '--name-only', '--no-renames', `${main}...HEAD`);
  const open = ask(root, 'status', '--porcelain', '--no-renames', '-uall');
  if (typeof its !== 'string' || open === null) return false;
  const all = [...its.split('\n'), ...open.split('\n').map((one) => one.slice(3))].filter(Boolean);
  return all.length > 0 && all.every((one) => /^"?\.aep\/(?!project\.md|rules(\.md|\/))/.test(one));
}

const atOnce = ({ goes }) => (goes.how === 'each' ? `each merge goes out to people at once (${goes.from}), so it is a release` : `nothing shows that main only collects${goes.from ? ` (${goes.from})` : ''}, so a merge counts as a release`);

/** The answer for one merge of a risk; with a folder, also by what its branch changes. */
export function answer(its, risk, root) {
  if (its.own && its.goes.how === 'each' && its.goes.lasts) return `asks, because each merge here is a release (${its.goes.from}), and what goes out can\'t be taken back`;
  if (its.upTo && RISKS.indexOf(risk) <= RISKS.indexOf(its.upTo)) return 'goes in';
  if (its.own && its.why[0] !== '`' && root && unseenBy(root)) return 'goes in';
  return `asks, because ${its.why}${its.out ? `, and ${atOnce(its)}` : ''}`;
}

const LINES = { stage: '`- stage: <pre-alpha, alpha, beta or production> since <date>`', users: '`- users: <none, or who besides the person> since <date>`', release: '`- release: <every merge, where main is with people at once; own step, where something else puts it out; or none>`' };

/** The same for an agent that begins, in a few sentences. */
export function inWords(its) {
  const by = RISKS.filter((risk) => answer(its, risk) === 'goes in');
  const ends = answer(its, 'high').replace(/^asks, because /, '');
  const first = by.length === 3 ? `A merge goes in by itself whatever its risk, since ${its.why}: don't ask.` : by.length ? `A merge goes in by itself at ${by.join(' and ')} risk: don't ask. Above that it waits for their yes, unless they ordered it, because ${ends}.` : `A merge waits for their yes, unless they ordered it, because ${ends}.`;
  const quiet = its.own && by.length < 3 && its.why[0] !== '`' && !(its.goes.how === 'each' && its.goes.lasts) ? ' One that changes nothing but files under .aep/ goes in by itself, but for its rules and project.md.' : '';
  const out = its.goes.how === 'own' ? ` main only collects: the release step (${its.goes.from}) is what reaches people, and that one waits for their yes, unless they ordered it.` : '';
  const open = its.missing.length ? ` Not written in .aep/project.md: ${its.missing.join(', ')}. Look before your first merge, in its README, its releases and at its address: where others use it, or it is live, that counts. Ask nobody. A change of your own goes in anyway: put ${its.missing.map((one) => LINES[one]).join(' and ')} there in it, under \`- format: 1\` in a new file. Never a change for that alone.` : '';
  return `${first}${quiet}${out}${open}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const [folder = '.', risk] = process.argv.slice(2);
  const at = project(path.resolve(folder));
  if (!at || (risk && !RISKS.includes(risk))) { console.error('usage: node merge.mjs <a folder of the project> [low|medium|high]'); process.exitCode = 1; } else { const its = rule(at.root); console.log(risk ? answer(its, risk, at.root) : inWords(its)); }
}
