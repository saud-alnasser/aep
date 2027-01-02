// Puts AEP into this person's Claude Code, and takes it out again.
//   node setup.mjs          puts in what is missing or old; once more changes nothing
//   node setup.mjs --away   takes out what it put in; their own notes and wishes stay
//   node setup.mjs --from-5 <project>   takes a project over from version 5;  --to-5 <project>  brings it back
//                                        where lines outside .aep/ would break, it names them first and waits for --go
//   node setup.mjs --stay-5 <project>   a project that stays on version 5: 6's walls are silent there
//   node setup.mjs --lock <project>     what GitHub itself should hold there; with --put it is put on
// The programs are copied to ~/.aep/six, so no project and no update can pull them away.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { from5, stay5, to5 } from './lib/from5.mjs';
import { lock } from './lib/lock.mjs';

const HOW = `node setup.mjs                      puts AEP into this person's Claude Code
node setup.mjs --away               takes it out; their notes and wishes stay
node setup.mjs --from-5 <project>   takes a project over from version 5 (--go: also where lines outside .aep/ have to change)
node setup.mjs --to-5 <project>     brings it back
node setup.mjs --stay-5 <project>   writes down that it stays on version 5, with version 5's guard alone
node setup.mjs --lock <project>     what GitHub should hold there (--put: puts it on)`;
const said = process.argv.slice(2);
if (!/^(|--away|--(from-5|to-5|stay-5|lock)( (?!--)[^\0]+?)?( --(go|put))?)$/.test(said.join(' ')) || said.length > 3) { console.log(`${said.includes('--help') ? '' : `Not known: ${said.join(' ')}. Nothing was done.\n\n`}${HOW}`); process.exit(said.includes('--help') ? 0 : 1); }
const way = process.argv.findIndex((one) => /^--(from-5|to-5|stay-5|lock)$/.test(one));
if (way > 0) {
  try { console.log({ '--from-5': from5, '--to-5': to5, '--stay-5': stay5, '--lock': lock }[process.argv[way]](path.resolve(process.argv[way + 1] ?? '.'), process.argv.some((one) => /^--(put|go)$/.test(one)))); process.exit(0); } catch (error) { if (error.name !== 'Stop') throw error; console.error(error.message); process.exit(1); }
}
const HERE = path.dirname(fileURLToPath(import.meta.url));
const slashes = (file) => file.replace(/\\/g, '/');
const aep = path.resolve(process.env.AEP_HOME ?? path.join(os.homedir(), '.aep'));
const claude = path.resolve(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'));
const six = path.join(aep, 'six');
const MARK = '<!-- AEP 6 put this here: node setup.mjs --away takes it out -->';
const files = { core: path.join(claude, 'rules/aep.md'), settings: path.join(claude, 'settings.json'), wishes: path.join(aep, 'wishes.md') };

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch (error) { if (error.code === 'ENOENT') return null; throw error; } };
const changed = [];
/** Whole or not at all, and only where it differs. */
function write(file, text) {
  if (read(file) === text) return;
  try { file = fs.realpathSync(file); } catch { /* not there yet */ } // a link stays one
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.new`, text);
  fs.renameSync(`${file}.new`, file);
  changed.push(slashes(file));
}
const stop = (why) => { console.error(why); process.exit(1); };

const hook = (name, ...more) => ({ type: 'command', command: slashes(process.execPath), args: [slashes(path.join(six, 'claude/hooks', name)), ...more], timeout: 30 });
// For the board alone: beside the chat, so that nobody waits for it. Only the last one of a chat is waited for, or it would be cut off.
const note = { ...hook('note.mjs'), async: true };
const HOOKS = {
  SessionStart: [{ hooks: [hook('start.mjs', 'rules'), hook('start.mjs', 'notes'), hook('start.mjs', 'job'), note] }],
  UserPromptSubmit: [{ hooks: [note] }],
  SubagentStart: [{ hooks: [hook('start.mjs', 'rules'), hook('start.mjs', 'notes'), hook('start.mjs', 'job'), note] }],
  SubagentStop: [{ hooks: [note] }],
  PreToolUse: [{ matcher: 'Bash|PowerShell|mcp__.*', hooks: [hook('wall.mjs')] }],
  Stop: [{ hooks: [hook('end.mjs'), note] }],
  SessionEnd: [{ hooks: [{ ...hook('note.mjs'), timeout: 5 }] }],
};
// Up to 6.3.0 they stood in hooks/, beside what every tool can use.
const isOurs = (one) => one.args?.some((arg) => ['claude/hooks', 'hooks'].some((its) => slashes(String(arg)).startsWith(`${slashes(six)}/${its}/`)));

/** Their settings with our hooks, or without them. What is theirs keeps its place. */
function settings(put) {
  const text = read(files.settings);
  let all;
  try { all = JSON.parse((text ?? '{}').replace(/^\uFEFF/, '')); } catch { return stop(`${slashes(files.settings)} can't be read as JSON, so nothing was changed.\nNext: repair it, then run this again.`); }
  const hooks = {};
  for (const [event, groups] of Object.entries(all.hooks ?? {})) {
    const left = groups.map((one) => (one.hooks?.some(isOurs) ? { ...one, hooks: one.hooks.filter((its) => !isOurs(its)) } : one)).filter((one) => !one.hooks || one.hooks.length || !groups.length);
    hooks[event] = left; // also where it is empty now, so that its place stays the same
  }
  if (put) for (const [event, groups] of Object.entries(HOOKS)) hooks[event] = [...hooks[event] ?? [], ...groups];
  for (const [event, groups] of Object.entries(hooks)) if (!groups.length && all.hooks?.[event]?.length) delete hooks[event];
  const next = { ...all };
  if (Object.keys(hooks).length || (all.hooks && !Object.keys(all.hooks).length)) next.hooks = hooks; else delete next.hooks;
  if (JSON.stringify(next) === JSON.stringify(all)) return null;
  return `${JSON.stringify(next, null, /^\{\r?\n(\s+)"/.exec(text ?? '')?.[1] ?? 2)}\n`;
}

const GONE = 'risk-reader.md'; // the second reader says the risk since 6.4
const away = process.argv.includes('--away');
const core = read(files.core);
if (core && !core.includes(MARK)) stop(`${slashes(files.core)} is there and not from AEP, so nothing was changed.\nNext: give it another name, then run this again.`);
const readers = ['second-reader.md', 'rules-reader.md', GONE].map((name) => { const file = path.join(claude, 'agents', name); const text = read(file); return { name, file, text, ours: Boolean(text?.includes(MARK)) }; });
const next = settings(!away);
if (away) {
  if (next) write(files.settings, next);
  for (const file of [core && files.core, ...readers.map((one) => one.ours && one.file)].filter(Boolean)) { fs.rmSync(file); changed.push(slashes(file)); }
  if (fs.existsSync(six)) { fs.rmSync(six, { recursive: true, maxRetries: 5, retryDelay: 100 }); changed.push(slashes(six)); }
} else {
  const from = ['pages', 'forms', 'lib', 'claude'].flatMap((part) => fs.readdirSync(path.join(HERE, part), { recursive: true }).map((one) => path.join(part, one))).concat('setup.mjs', 'board.mjs', 'version.txt').filter((one) => fs.statSync(path.join(HERE, one)).isFile());
  for (const one of from) write(path.join(six, one), read(path.join(HERE, one)));
  // A chat that was open before keeps calling its hooks at their old place, and without them its walls would be off.
  for (const name of ['start', 'wall', 'end', 'note']) { const old = path.join('hooks', `${name}.mjs`); from.push(old); write(path.join(six, old), `await import('../claude/hooks/${name}.mjs');\n`); }
  for (const one of fs.readdirSync(six, { recursive: true })) if (fs.statSync(path.join(six, one)).isFile() && !from.includes(one)) { fs.rmSync(path.join(six, one)); changed.push(slashes(path.join(six, one))); }
  if (read(files.wishes) === null) write(files.wishes, '# What the person always wants\n');
  write(files.core, `${read(path.join(HERE, 'pages/aep.md')).replaceAll('<AEP>', slashes(six)).trimEnd()}\n\n@${slashes(files.wishes).replaceAll(' ', '\\ ')}\n\n${MARK}\n`);
  for (const { name, file, text, ours } of readers) {
    if (name === GONE) { if (ours) { fs.rmSync(file); changed.push(slashes(file)); } }
    else if (text === null || ours) write(file, `${read(path.join(HERE, 'claude/agents', name)).replaceAll('<AEP>', slashes(six)).trimEnd()}\n\n${MARK}\n`);
    else console.log(`${slashes(file)} is there and not from AEP: it stays, and AEP's own was left out.`);
  }
  // Last, so that no hook ever names a file that is not there yet.
  if (next) write(files.settings, next);
}
console.log(changed.length ? `${away ? 'Taken out' : 'Put in place'}: ${changed.length} files. It counts from the next chat on.` : 'Nothing to change.');
