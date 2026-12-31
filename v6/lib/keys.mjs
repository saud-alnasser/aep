// A key on its way out of this PC: in a commit, a push or an upload. It knows
// the forms the large services give their keys; it does not know every password.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { nameOf, posix } from './commands.mjs';
import { ask, project } from './git.mjs';

const FORMS = [
  ['a private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY(?: BLOCK)?-----\s*[\w+/=\\]{20}/],
  ['a GitHub key', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_\w{50,})/],
  ['an AWS key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['an Anthropic key', /\bsk-ant-[\w-]{30,}/],
  ['an OpenAI key', /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{40,}/],
  ['a payment key', /\b[sr]k_live_[A-Za-z0-9]{16,}/],
  ['a webhook secret', /\bwhsec_[A-Za-z0-9+/=]{24,}/],
  ['a Slack key', /\bxox[abeprs]-[\w-]{20,}|hooks\.slack\.com\/services\/T\w+\/B\w+\/\w{16,}/],
  ['a Google key', /\bAIza[\w-]{35}\b/],
  ['an npm key', /\bnpm_[A-Za-z0-9]{36}\b/],
  ['a PyPI key', /\bpypi-[\w-]{50,}/],
  ['a mail key', /\bSG\.[\w-]{20,}\.[\w-]{30,}/],
  ['a Telegram key', /\b\d{8,10}:AA[\w-]{33}\b/],
  ['an address with a password', /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?|amqps?):\/\/[^\s:/@"'<>{}$]+:(?!(?:password|postgres|root|secret|pass|example|test|changeme)@)[^\s@"'<>{}$]{8,}@(?!localhost|127\.|db[:/]|postgres[:/]|host\b|example)/],
];
const PLAYED = /EXAMPLE|x{8,}|0{10,}|1234567890|your[-_]|<|\.\.\./i;
const FILE = /(^|\/)(\.env(\.(?!example|sample|template|dist|test)[\w-]+)?|id_(rsa|ed25519|ecdsa|dsa)|[^/]+\.(pem|p12|pfx|keystore|jks|ppk)|\.npmrc|\.pypirc|\.netrc|credentials(\.json)?|service-account[\w-]*\.json|\.aws\/credentials)$/i;

/** The kinds of key in a text. */
export function keysIn(text) {
  return FORMS.filter(([, form]) => [...text.matchAll(new RegExp(form, 'g'))].some((one) => !PLAYED.test(one[0]))).map(([name]) => name);
}
const NAME = '[\\w-]*(?:token|secret|passw\\w*|passphrase|api[-_]?key|access[-_]?key|private[-_]?key|credentials?|auth|otp)';
const VALUE = '("[^"]*"|\'[^\']*\'|[^\\s"\';&|]+)';
const HIDDEN = [new RegExp(`(\\b${NAME}["']?\\s?[=:]\\s*)(?!(?:bearer|basic) )${VALUE}`, 'gi'), new RegExp(`(\\s--?${NAME}\\s+)${VALUE}`, 'gi'), new RegExp(`(\\b(?:bearer|basic)\\s+)${VALUE}`, 'gi'), /(\b(?:mysql|mysqldump|mariadb)\b[^;&|]*?\s-p)(\S+)/g, /(\s-u\s*["']?[^\s:"']*:)([^\s"']+)/g, /(\/\/[^\s:/@]*:)([^\s@/]+)(?=@)/g];
/** A line as the person can be shown it: whole, without its secrets. Where it was changed a mark stands for it, so that another line is another. */
export function plainly(line) {
  let its = line.trim();
  for (const [, form] of FORMS) its = its.replace(new RegExp(form, 'g'), '[hidden]');
  for (const form of HIDDEN) its = its.replace(form, '$1[hidden]');
  its = its.replace(/["“”`]/g, '\'').replace(/\s+/g, ' ');
  if (its.length > 700) its = `${its.slice(0, 500)} … ${its.slice(-200)}`;
  return its === line.trim() && !its.includes('**') ? its : `${its} (mark ${createHash('sha256').update(line).digest('hex').slice(0, 6)})`;
}
/** What of a file is a key: its own kind, or one it holds. */
function inFile(file, name = file) {
  let text = '';
  try { const its = fs.statSync(file); if (!its.isFile()) return []; if (its.size < 4_000_000) text = fs.readFileSync(file, 'latin1'); } catch { return []; }
  const found = keysIn(text);
  // A settings file that only names things holds no key.
  if (!found.length && FILE.test(name.replace(/\\/g, '/')) && /(?:key|token|secret|passw\w*|auth\w*)\w*["']?\s*[=:]\s*["']?(?!\$|process|your|change)[^\s"']{8,}|BEGIN .*PRIVATE KEY|\0/i.test(text)) found.push('a file with keys');
  return found;
}
/** What a change adds, by file: only its new lines. */
function inChange(text) {
  let file = '';
  const added = {};
  for (const line of (text ?? '').split('\n')) {
    if (line.startsWith('+++ ')) file = line.slice(4).trim().replace(/^b\//, ''); else if (line.startsWith('+')) added[file] = `${added[file] ?? ''}${line.slice(1)}\n`;
  }
  return Object.entries(added).flatMap(([name, its]) => keysIn(its).map((what) => ({ name, what })));
}
const NO_PROGRAM = ['--ignore-submodules=dirty', '--no-ext-diff', '--no-textconv', '--no-color', '-U0'];
const held = (found, how) => (found.length ? { kind: 'key', what: `${how} would carry ${found[0].what} from ${found[0].name} away from this computer${found.length > 1 ? ` (and ${found.length - 1} more)` : ''}`, ask: `May the key in ${found[0].name} go out with ${how}?`, way: 'take it out, keep it in a file Git ignores, and say so if it was already out: then it has to be made anew' } : null);

/** @param {{ words: string[], cwd: string }[]} all the commands of the line: an `add` before the commit counts */
export function key(one, call, all) {
  if (call?.sub === 'commit') {
    const at = project(call.cwd);
    if (!at || call.args.includes('--dry-run')) return null;
    const added = all.filter((its) => its.call?.sub === 'add' && project(its.call.cwd)?.root === at.root).flatMap((its) => (its.call.args.some((arg) => /^(-[a-zA-Z]*[Au][a-zA-Z]*|--al?l?|--up\w*)$/.test(arg)) ? [at.root] : its.call.args.filter((arg) => !arg.startsWith('-')).map((arg) => path.resolve(its.call.cwd, posix(arg)))));
    if (call.args.some((arg) => /^-[a-zA-Z]*a/.test(arg) || arg === '--all') || call.args.includes('--')) added.push(at.root);
    const found = inChange(ask(at.root, 'diff', '--cached', ...NO_PROGRAM));
    for (const name of (ask(at.root, 'diff', '--cached', '--name-only', '-z', '--diff-filter=A', '--ignore-submodules=dirty', '--no-ext-diff') ?? '').split('\0').filter(Boolean)) if (FILE.test(name)) found.push(...inFile(path.join(at.root, name), name).map((what) => ({ name, what })));
    if (added.length) {
      const paths = added.map((its) => path.relative(at.root, its).replace(/\\/g, '/') || '.').filter((its) => !/[*?]/.test(its));
      found.push(...inChange(ask(at.root, 'diff', ...NO_PROGRAM, '--', ...paths)));
      // With force an ignored file goes in as well.
      const forced = all.some((its) => its.call?.sub === 'add' && its.call.args.some((arg) => /^(--f\w*|-[a-zA-Z]*f[a-zA-Z]*)$/.test(arg)));
      for (const name of (ask(at.root, 'ls-files', '-o', ...(forced ? [] : ['--exclude-standard']), '-z', '--', ...paths) ?? '').split('\0').filter(Boolean).slice(0, 2000)) found.push(...inFile(path.join(at.root, name), name).map((what) => ({ name, what })));
    }
    return held(found, 'this commit');
  }
  if (call?.sub === 'push') {
    const at = project(call.cwd);
    const from = call.args.filter((its) => !its.startsWith('-')).slice(1).map((its) => its.replace(/^\+/, '').split(':')[0]).filter(Boolean);
    if (!at) return null;
    return held(inChange(ask(at.root, 'log', '-p', '-m', '--first-parent', '--format=', '--max-count=300', ...NO_PROGRAM, ...(from.length ? from : ['HEAD']), '--not', '--remotes', '--')), 'this push');
  }
  const name = nameOf(one.words[0]);
  const line = one.words.join(' ');
  if (name === 'gh' && !/^(secret|variable|auth)$/.test(one.words[1]) && keysIn(line).length) return held([{ name: 'the command itself', what: keysIn(line)[0] }], 'this');
  const sends = (/^(curl|wget)$/.test(name) && /(^| )(-F|-T|-d|--form|--upload-file|--data\S*|--post-file)/.test(line)) || (/^(irm|iwr|invoke-restmethod|invoke-webrequest)$/.test(name) && /-infile|-form/i.test(line))
    || (/^(scp|rsync|sftp)$/.test(name) && /\S+:/.test(line.replace(/\b[a-zA-Z]:[\\/]/g, ''))) || (name === 'gh' && /^(gist (create|edit)|release (upload|create))/.test(one.words.slice(1, 3).join(' '))) || (/^(aws|gsutil|rclone|az)$/.test(name) && /\b(cp|sync|copy|upload)\b/.test(line));
  if (!sends || /\b(localhost|127\.0\.0\.1)\b/.test(line)) return null;
  return held(one.words.slice(1).flatMap((word) => {
    const file = path.resolve(one.cwd, posix(word.replace(/^[^@\s]*=?@/, '').replace(/^--[\w-]+=/, '').replace(/;type=.*$/, '')));
    let files = [file];
    try { if (fs.statSync(file).isDirectory()) files = fs.readdirSync(file, { recursive: true }).filter((its) => !/(^|[\\/])(node_modules|\.git)([\\/]|$)/.test(its)).slice(0, 2000).map((its) => path.join(file, its)); } catch { return []; }
    return files.flatMap((its) => inFile(its).map((what) => ({ name: path.basename(its), what })));
  }), 'this upload');
}
