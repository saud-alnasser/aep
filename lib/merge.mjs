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
const SENDS = /\b(npm|pnpm|yarn|bun|cargo|poetry|uv|gem) (?:\S+ )*?publish\b|\btwine upload\b|\bdotnet nuget push\b|vsce publish|gh-action-pypi-publish|JS-DevTools\/npm-publish|docker\/build-push-action|docker push|\bgh release create\b|action-gh-release|action-electron-builder|\bsemantic-release\b/;
const DEPLOYS = /\bdeploy(s|ment)?\b|wrangler|vercel|netlify|flyctl|\brsync\b|\bssh\b|kubectl|terraform apply|eas (build|submit|update)/i;
const COLLECTS = /changesets\/action|release-please|\bknope\b/;
/** Hosts that take main themselves, with no workflow that says so. */
const HOSTS = ['vercel.json', 'netlify.toml', 'wrangler.toml', 'wrangler.jsonc', 'fly.toml', 'render.yaml', 'railway.json', 'app.yaml', 'Procfile', 'amplify.yml'];

/** A condition that waits for a release, a tag or a new version; one that says the opposite doesn't. */
const waits = (text) => [...text.matchAll(/(?:^|\n)[ \t]*(?:- )?if:([^\n]*)/g)].some(([, one]) => !/!=|!\s*(startsWith|contains|\()/.test(one) && /refs\/tags|ref_type|\brelease|published|outputs\.[\w-]*(version|publish|tag)|steps\.[\w-]*version/i.test(one));

/** The part of a workflow that sends or deploys whenever it starts: `{ sends }`, or null where each such part waits. */
function unguarded(text) {
  const wide = /\n([ \t]+)[\w-]+:/.exec(text)?.[1] ?? '  ';
  let found = null;
  for (const job of text.split(new RegExp(`\\n(?=${wide}[\\w"'-]+:)`)).slice(1)) {
    const at = job.search(/\n[ \t]+steps:/);
    const head = at < 0 ? job : job.slice(0, at);
    // A tool that collects merges into a release pull request sends only once that one is in.
    if (waits(head) || COLLECTS.test(job)) continue;
    const steps = at < 0 ? [] : job.slice(at).split(/\n(?=[ \t]+- )/).slice(1);
    const acts = steps.filter((one) => SENDS.test(one) || DEPLOYS.test(one));
    const loose = acts.filter((one) => !waits(one));
    if (!loose.length && (acts.length || !(SENDS.test(head) || DEPLOYS.test(head)))) continue;
    const sends = loose.some((one) => SENDS.test(one)) || SENDS.test(head);
    if (!found || sends) found = { sends };
  }
  return found;
}

/** What brings main to people. `each`: every merge does; `own`: a release step of its own; `none`: nothing that can be seen; `unclear`.
 * `lasts`: what goes out can't be taken back, such as a version of a package. */
export function release(root, said = '') {
  // What stands behind the first words says which step it is: "own step: the merge that raises the version".
  const from = /^[^:,]*[:,] *(.+)$/.exec(said)?.[1] ?? 'its project.md';
  if (/^every|^each/i.test(said)) return { how: 'each', from, lasts: /publish|package/i.test(said) };
  if (/^own|^separate/i.test(said)) return { how: 'own', from, lasts: true };
  if (/^(none|nothing)/i.test(said)) return { how: 'none', from };
  const folder = path.join(root, '.github/workflows');
  let names = []; try { names = fs.readdirSync(folder).filter((one) => /\.ya?ml$/.test(one)).sort(); } catch { /* none */ }
  let found = null;
  for (const name of names) {
    const text = read(path.join(folder, name)).replace(/^\s*#.*$/gm, '');
    const jobs = text.slice(Math.max(0, text.search(/^jobs:/m)));
    const sends = SENDS.test(jobs);
    if (!sends && !DEPLOYS.test(jobs) && !COLLECTS.test(jobs)) continue;
    // What starts it: the block under `on:`, in any of its three forms.
    const on = /^["']?on["']?:([^\n]*(?:\n(?:[ \t][^\n]*|(?=\n)))*)/m.exec(text)?.[1] ?? '';
    const push = /(?:^|\n)([ \t]*)push:([^\n]*(?:\n\1[ \t]+[^\n]*)*)/.exec(on)?.[2];
    const plain = /^\s*(push|\[[^\]]*\bpush\b[^\]]*\])\s*$/.test(on.trim());
    const main = plain || (push !== undefined && (/branches:[\s\S]*?\b(main|master|trunk)\b/.test(push) || !/(branches|tags)/.test(push)));
    const from = `.github/workflows/${name}`;
    // One that follows another workflow on main starts at each merge as well.
    const follows = /(^|\n)[ \t]*workflow_run:/.test(on);
    const open = main || follows ? unguarded(jobs) : null;
    if (open) return { how: 'each', from, lasts: open.sends };
    const its = { from, lasts: sends || COLLECTS.test(jobs) };
    found ??= { how: 'own', ...its };
  }
  if (found) return found;
  const host = HOSTS.find((one) => fs.existsSync(path.join(root, one)));
  return host ? { how: 'unclear', from: host } : { how: 'none' };
}

/** What holds in a project: `{ own, upTo, why, goes, missing }`. `upTo` is the highest risk that goes in by itself, or null. */
export function rule(root) {
  const its = whose(root);
  const main = its?.own === false ? null : its?.main;
  const page = read(own(root, 'project.md') ?? '');
  const line = (name) => new RegExp(`^(?:- *)?${name}: *(.+)$`, 'mi').exec(page)?.[1].trim();
  const [stage, users, allowed] = [line('stage'), line('users'), line('auto-merge')?.toLowerCase().match(/^(none|low|medium|high)\b/)?.[1]];
  const goes = release(root, line('release'));
  if (allowed === 'none') return { own: Boolean(main), upTo: null, goes, missing: [], why: '`auto-merge: none` stands in its project.md' };
  // In somebody else's project only its own word counts, as it stands in their main.
  if (!main) {
    const theirs = /^(?:- *)?auto-merge: *(low|medium|high)\b/mi.exec([...new Set(['upstream', 'origin', ...Object.keys(project(root)?.remotes ?? {})])].flatMap((from) => ['HEAD', 'main', 'master'].map((one) => `refs/remotes/${from}/${one}`)).filter((ref) => ask(root, 'rev-parse', '--verify', '-q', ref) !== null).slice(0, 1).map((ref) => ask(root, 'show', `${ref}:.aep/project.md`))[0] ?? '')?.[1].toLowerCase();
    return { own: false, upTo: theirs ?? null, goes, missing: [], why: theirs ? `it is not theirs, and its own rules let ${theirs} risk in` : 'it is not their project' };
  }
  const missing = [!stage && 'stage', !users && 'users', goes.how === 'unclear' && 'release'].filter(Boolean);
  // Nobody wrote it: what can be seen decides until they answered. A version out, or a way to people, may have users.
  const tags = (ask(root, 'tag', '--list') ?? '').split('\n').filter((one) => /(^|[@v/-])\d+\.\d+/.test(one));
  const live = stage ? !/^((pre-)?alpha|beta|prototype|draft|paused)\b/i.test(stage) : tags.some((one) => /(^|[@v/-])[1-9]\d*\.\d+\.\d+$/.test(one)) || goes.how === 'each';
  const used = users ? !/^(none|nobody|no one|only (them|the person|me)\b|0\b)/i.test(users) : tags.length > 0 || /^(each|own|unclear)$/.test(goes.how);
  // Live and used, and main only collects: low risk goes in, since nobody meets it before the release, and that one asks.
  const table = live ? (used && goes.how !== 'own' ? null : 'low') : used ? 'medium' : 'high';
  const upTo = live && allowed && RISKS.indexOf(allowed) > RISKS.indexOf(table) ? allowed : table;
  return { own: true, live, used, upTo, goes, missing, why: `it is theirs, ${live ? 'live' : 'not live'} and ${used ? 'used by others' : 'used by nobody else'}${upTo !== table ? `, and its project.md allows \`auto-merge: ${allowed}\`` : ''}` };
}

/** The answer for one merge of a risk. */
export function answer(its, risk) {
  if (its.own && its.goes.how === 'each' && its.goes.lasts) return `asks, because each merge here is a release (${its.goes.from}), and what goes out can\'t be taken back`;
  return its.upTo && RISKS.indexOf(risk) <= RISKS.indexOf(its.upTo) ? 'goes in' : `asks, because ${its.why}`;
}

/** The same for an agent that begins, in a few sentences. */
export function inWords(its) {
  const by = RISKS.filter((risk) => answer(its, risk) === 'goes in');
  const ends = answer(its, 'high').replace(/^asks, because /, '');
  const first = by.length === 3 ? `A merge goes in by itself whatever its risk, since ${its.why}: don't ask.` : by.length ? `A merge goes in by itself at ${by.join(' and ')} risk: don't ask. Above that it waits for their yes, because ${ends}.` : `Each merge waits for their yes, because ${ends}.`;
  const out = its.goes.how === 'own' ? ` main only collects: the release step (${its.goes.from}) is what reaches people, and that one waits for their yes.` : '';
  const open = its.missing.length ? ` Not written in .aep/project.md: ${its.missing.join(', ')}.${its.live || its.used ? ' This is taken from what can be seen, and people may use it. Its README or its rules say how it is: believe them. Else ask once, in larger work with what else you ask, never in a small fix or at a merge, and write the lines after their answer.' : ' Nothing shows a release or users, so it counts as not live and used by nobody. Ask nothing about it, unless the project\'s own pages say otherwise.'}` : '';
  return `${first}${out}${open}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const [folder = '.', risk] = process.argv.slice(2);
  const at = project(path.resolve(folder));
  if (!at || (risk && !RISKS.includes(risk))) { console.error('usage: node merge.mjs <a folder of the project> [low|medium|high]'); process.exitCode = 1; } else { const its = rule(at.root); console.log(risk ? answer(its, risk) : inWords(its)); }
}
