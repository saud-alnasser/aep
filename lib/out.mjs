// What a command would let out for good: a release, a deploy, a live payment,
// or anything sent to a project that is someone else's.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bare, nameOf, posix } from './commands.mjs';
import { address, project } from './git.mjs';
import { DEPLOYS, RELEASES } from './quick.mjs';

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };

/** Whether it only tries or shows. A flag that a tool does not know counts for nothing, so each stands for its own. */
function dry(name, words) {
  const own = { 'ansible-playbook': /^(--check|-C|--syntax-check|--list-\w+)$/, make: /^(-n|--just-print)$/, just: /^-n$/, task: /^-n$/, goreleaser: /^--snapshot$/ }[name];
  return words.some((one, i) => ((/^(--dry-?run|--help)(?!=(none|false))/i.test(one) || (/^(publish|unpublish|remove|update)-(module|script|psresource)$/.test(name) && /^-whatif(:\$?true)?$/i.test(one))) && !/^(none|false)$/.test(words[i + 1] ?? '')) || own?.test(one));
}
const HOST = /^(\w+:\/\/)?(localhost|127\.0\.0\.1|\[::1\]|host\.docker\.internal)([:/]|$)/;
const TARGET = /^--(registry|repository-url|repository|endpoint-url|endpoint|server|host|url|publish-url|source|context|kube-context)$/;
/** Whether it goes to this PC or a place for tries: its target says so itself, and no other flag or file name does. */
function local(name, words) {
  if (/^(wrangler|supabase)$/.test(name) && words.includes('--local')) return true;
  if (/^(docker|podman|helm|oras)$/.test(name)) { const plain = words.filter((one) => !/^-/.test(one)); if (plain.includes('push')) return HOST.test(plain.slice(plain.indexOf('push') + 1).at(name === 'helm' ? 1 : 0) ?? ''); }
  const to = words.flatMap((one, i) => { const [, flag, value] = /^(--[\w-]+)=(.*)$/.exec(one) ?? [null, one, words[i + 1]]; return TARGET.test(flag) || (flag === '-r' && /^(twine|poetry)$/.test(name)) ? [value ?? ''] : []; });
  return to.length > 0 && to.every((one) => HOST.test(one) || /^(testpypi|https:\/\/test\.pypi\.org\/.*|minikube|docker-desktop|rancher-desktop|(kind|k3d)-\S+)$/.test(one));
}
/** What deletes, and what takes back. */
const DELETES = /(^|[ :-])(delete|destroy|rm|rb|remove|terminate|purge|prune|drop|drain|deregister|revoke|cancel|reset)(?=$|[ :-])/;
const UNDOES = /(^|[ :-])(unpublish|yank|deprecate|rollback|uninstall|undo|untaint|taint)(?=$|[ :-])/;
/** A script of the project's own that is named after such a step. */
const SCRIPT = /^((run|run-script|exec) )?(deploy|release|publish)([:_-]?(prod|production|live|all))?( |$)/;
const RUNS = /^(npm|pnpm|yarn|bun|make|just|task|rake|composer)$/;
/** Flags that take a value, which is no word of the step. */
const TAKES = /^(--(filter|dir|prefix|workspace|registry|cwd|manifest-path|project|project-name|namespace|context|profile|region|file|config|stage|env|package|token|tag|access|kubeconfig|cluster|subscription|resource-group)|-[CFwpnfcg])$/;
const hit = (list, name, text) => Object.entries(list).some(([names, form]) => names.split('|').includes(name) && new RegExp(form).test(text));

/** What a line does by its first words: `release`, `deploy`, `delete`, `take back` or null. */
export function step(all) {
  const words = bare(all);
  const name = nameOf(words[0]).replace(/\.(sh|ps1|js)$/, '');
  if (dry(name, words) || local(name, words)) return null;
  const text = words.slice(1).filter((one, i, all) => !/^-/.test(one) && !TAKES.test(all[i - 1] ?? '')).join(' ');
  if (/^help( |$)/.test(text) || (words.length === 2 && /^(-v|--version)$/i.test(words[1]))) return null;
  const release = hit(RELEASES, name, text) || (name === 'docker' && words.includes('--push'));
  if (release || hit(DEPLOYS, name, text) || (/^(vercel|netlify)$/.test(name) && words.some((one) => /^--(prod(=true)?|production)$/.test(one)))) {
    if (DELETES.test(text) || words.some((one) => /^--?(destroy|delete|prune)(=true)?$/.test(one))) return 'delete';
    return UNDOES.test(text) ? 'take back' : release ? 'release' : 'deploy';
  }
  const own = RUNS.test(name) ? SCRIPT.exec(name === 'make' ? text.replace(/^.*?(?=(deploy|release|publish)\b)/, '') : text)?.[3] : null;
  return own ? (own === 'deploy' ? 'deploy' : 'release') : null;
}
const WRAPPED = /^((npx|bunx|uvx|sudo|pnpx)( -y| --yes)?|(pnpm|yarn) (dlx|exec)|npm exec( --)?|(poetry|uv|pdm|hatch) run|bundle exec|python3? -m) /;
const LIVE = /\b[sr]k_live_\w{8,}|^stripe\b.*--live\b/;

/** What the folder calls itself. */
function thing(cwd) {
  const at = project(cwd)?.root ?? cwd;
  for (const file of [path.join(cwd, 'package.json'), ...['package.json', 'Cargo.toml', 'pyproject.toml'].map((one) => path.join(at, one))]) { const its = /^\s*"?name"?\s*[:=]\s*"([^"]+)"/m.exec(read(file))?.[1]; if (its) return its; }
  return path.basename(at);
}

/** The names the person has on GitHub, as `gh` keeps them here, and what they said is theirs. */
function mine() {
  const folder = process.env.GH_CONFIG_DIR ?? (process.platform === 'win32' ? path.join(process.env.APPDATA ?? '', 'GitHub CLI') : path.join(process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), '.config'), 'gh'));
  const names = [];
  let users = -1;
  for (const line of read(path.join(folder, 'hosts.yml')).split(/\r?\n/)) {
    const deep = line.search(/\S/);
    if (users >= 0 && deep <= users) users = -1;
    const name = /^\s*([\w-]+):\s*$/.exec(line)?.[1];
    if (users >= 0 && deep === users + 4 && name) names.push(name);
    if (name === 'users') users = deep;
    names.push(/^\s*user:\s*(\S+)/.exec(line)?.[1]);
  }
  const page = read(path.join(process.env.AEP_HOME ?? path.join(os.homedir(), '.aep'), 'mine.md'));
  return [...names.filter(Boolean), ...[...page.matchAll(/^- *`?([\w./-]+)/gm)].map((one) => one[1])].map((one) => one.toLowerCase());
}
/** Whether a project on GitHub is the person's own; one that is nowhere else is. */
export const isMine = (its) => { const all = mine(); return !its || all.includes(its.owner) || all.includes(`${its.owner}/${its.name}`); };

const theirs = (to, how) => ({ kind: 'theirs', what: `${how} goes to ${to.owner}/${to.name}, which is not known as the person's own`, way: `They say that project is theirs: add the line "- ${to.owner}/${to.name}" to ~/.aep/mine.md` });

const guards = (its, how) => ({ kind: 'rules', what: `this ${how} ${its.owner}/${its.name} on GitHub, and those guard the project` });

/** Whether a name is a tag here, or would be one made a moment ago. */
function isTag(at, name) {
  if (/^(tag$|refs\/tags\/)/.test(name)) return true;
  const packed = read(path.join(at.store, 'packed-refs'));
  const there = (kind) => fs.existsSync(path.join(at.store, 'refs', kind, name)) || packed.includes(` refs/${kind}/${name}\n`);
  return there('tags') || (!there('heads') && /^v?\d+(\.\d+)*([-+.]\w+)*$/.test(name));
}

function push(call) {
  const plain = call.args.filter((one, i) => !one.startsWith('-') && !/^(-o|--push-option|--exec|--receive-pack|--repo)$/.test(call.args[i - 1] ?? ''));
  const at = project(call.cwd);
  if (!at) return null;
  const name = plain[0] ?? at.set[`branch.${at.branch}.pushremote`] ?? at.set['remote.pushdefault'] ?? at.set[`branch.${at.branch}.remote`] ?? 'origin';
  const to = address(at.remotes[name] ?? (/[:/]/.test(name) ? name : null));
  if (!isMine(to)) return theirs(to, 'this push');
  const tag = call.args.some((one) => /^--(tags|follow-tags)$/.test(one)) || plain.slice(1).find((one) => isTag(at, one.replace(/^\+/, '').split(':').at(-1)));
  const drops = call.args.some((one) => /^(-d|--delete)$/.test(one)) || plain.slice(1).some((one) => one.startsWith(':'));
  return tag && !call.args.some((one) => /^(-n|--dry-run)$/.test(one)) ? { kind: 'release', what: drops ? 'this deletes a version tag on the server' : 'this puts a version tag on the server, which others take as a release' } : null;
}

const READS = /^(list|view|status|diff|checks|checkout|clone|watch|download|fork|sync|set-default|browse|verify|search|get)$/;
const ONE = /\brepos\/([^\s/?"']+)\/([^\s/?"']+)(\/[^\s"']*)?/i;

/** The project a fork came from: a pull request without an address goes there. */
function parent(its) {
  const played = process.env.AEP_TEST_ROOT && process.env.AEP_GH;
  const run = spawnSync(played ? process.execPath : 'gh', [...(played ? [played] : []), 'api', `repos/${its.owner}/${its.name}`, '--jq', '.parent.full_name // ""'], { cwd: os.tmpdir(), encoding: 'utf8', windowsHide: true, timeout: 8000 });
  return run.status === 0 ? address(`github.com/${run.stdout.trim()}`) : null;
}

/** @param {string} group the first word after gh */
function github(words, cwd, api) {
  const line = words.join(' ');
  const own = words.filter((one, i) => i && !/^-/.test(one) && !/^(-R|--repo)$/.test(words[i - 1]));
  const [group, action] = own;
  const flag = words.findIndex((one) => /^(-R|--repo)$/.test(one));
  const at = project(cwd);
  const named = words[flag + 1] && flag >= 0 ? words[flag + 1] : /^--repo=(.+)/m.exec(words.find((one) => one.startsWith('--repo=')) ?? '')?.[1];
  const chosen = Object.keys(at?.remotes ?? {}).find((name) => at.set[`remote.${name}.gh-resolved`] === 'base') ?? (at?.remotes.upstream ? 'upstream' : 'origin');
  let to = named ? address(named.includes('github.com') ? named : `github.com/${named}`) : address(at?.remotes[chosen]);
  let writes = Boolean(action) && !READS.test(action) && /^(pr|issue|release|label|workflow|run|secret|variable|cache|ruleset|discussion|repo)$/.test(group);
  if (group === 'repo' && writes) {
    if (action === 'create') return /--public\b/.test(line) ? { kind: 'public', what: 'this makes a project everybody can see' } : null;
    if (own[2]?.includes('/')) to = address(`github.com/${own[2]}`);
    if (/^(delete|archive|rename)$/.test(action) || /--visibility/.test(line)) return { kind: 'away', what: `\`gh repo ${action}\` can't be taken back or changes who sees it` };
  }
  if (api) {
    const way = (/(?:^| )(?:-X|--method|--request|-method)[ =]?(\w+)/i.exec(line)?.[1] ?? (/(?:^| )(-f|-F|--field|--raw-field|--input|-d|--data\S*|-body)(?:[ =]|$)/i.test(line) ? 'POST' : 'GET')).toUpperCase();
    const one = ONE.exec(line);
    writes = way !== 'GET' && (!/\bgraphql\b/.test(line) || /\bmutation\b/.test(line));
    if (one && !/[{:$]/.test(one[1])) to = { owner: one[1].toLowerCase(), name: one[2].toLowerCase() };
    if (writes && isMine(to) && one) {
      if (/^\/releases(?!\/generate-notes)/.test(one[3] ?? '')) return { kind: 'away', what: 'this makes, changes or removes a release' };
      if (/^\/(rulesets|branches\/.*\/protection|actions\/permissions|immutable-releases|collaborators|keys|hooks|environments)\b/.test(one[3] ?? '')) return guards(to, 'changes rules or access of');
      if (way === 'DELETE' && !one[3]) return { kind: 'away', what: 'this deletes a whole project on GitHub' };
    }
  }
  if (!writes) return null;
  if (group === 'pr' && action === 'create' && to && !named && isMine(to)) to = parent(to) ?? to;
  if (to && !isMine(to)) return theirs(to, api ? 'this call of GitHub' : `\`gh ${group} ${action}\``);
  if (group === 'release' && !/--draft\b(?!=false)/.test(line)) return { kind: 'away', what: `\`gh release ${action}\` puts out, changes or removes a release` };
  if (group === 'workflow' && action === 'run' && /deploy|release|publish|prod/i.test(own[2] ?? '')) return { kind: 'away', what: `this starts ${own[2]} on GitHub` };
  return null;
}

/** @returns {null | { kind: string, what: string, way?: string }} */
export function out({ words: all, cwd, env = [] }, call) {
  const words = bare(all);
  let line = [nameOf(words[0]), ...words.slice(1)].join(' ');
  while (WRAPPED.test(line)) line = line.replace(WRAPPED, '');
  if (/\bsetup\.mjs\b.* --put\b/.test(line)) { const at = path.resolve(cwd, posix(words[words.indexOf('--lock') + 1] ?? '.')); return guards(address(project(at)?.remotes.origin) ?? { owner: '', name: path.basename(at) }, 'puts rules on'); }
  if ((LIVE.test(line) || LIVE.test(env.join(' '))) && !/^(grep|rg|echo|cat|git)\b/.test(line)) return { kind: 'money', what: 'this uses a live payment key, so real money can move', way: 'use the test key' };
  if (call && !/^git push\b.*\b(heroku|dokku|production)\b/.test(line)) return call.sub === 'push' ? push(call) : null;
  if (/^gh /.test(line) && !dry('gh', words)) return github(['gh', ...words.slice(words.findIndex((one) => nameOf(one) === 'gh') + 1)], cwd, /^gh api\b/.test(line));
  if (/^(curl|wget|irm|iwr|invoke-restmethod|invoke-webrequest) /.test(line) && /api\.github\.com/.test(line)) return github(words, cwd, true);
  const what = /^git push/.test(line) ? (/ (--delete|-d)( |$)| :\S/.test(line) ? 'delete' : 'deploy') : step(line.split(' '));
  if (!what) return null;
  if (what === 'delete' || what === 'take back') return { kind: 'away', what: `this ${what === 'delete' ? 'deletes' : 'takes back'} what is live or what others use` };
  return what === 'release' ? { kind: 'release', what: `this puts ${thing(cwd)} out for others, and that can't be taken back` } : { kind: 'deploy', what: 'this changes what is live' };
}

/** A tool of a connector that writes into a project on GitHub or its like. */
export function byTool(name, input) {
  if (!input?.owner || !input.repo || !/(?:^|_)(create|update|add|push|merge|submit|delete|close|reopen|comment|request|edit|write|reply)(?:_|$)/i.test(name.split('__').at(-1))) return null;
  const to = { owner: String(input.owner).toLowerCase(), name: String(input.repo).toLowerCase() };
  return isMine(to) ? null : theirs(to, 'this');
}
