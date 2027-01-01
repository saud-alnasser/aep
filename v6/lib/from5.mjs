// A project's way from version 5 to this one, and back. What version 5 has stays
// where it is; only its protocol.md is put aside, since that file says which
// version counts. A list of what was written makes the way back exact.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ask, project } from './git.mjs';

const LIST = 'from-5.json';
const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };
const sha = (text) => createHash('sha256').update(text).digest('hex');
const mds = (folder) => { try { return fs.readdirSync(folder, { recursive: true }).map((one) => one.replaceAll('\\', '/')).filter((one) => one.endsWith('.md')).sort(); } catch { return []; } };
const plain = (text) => { const its = text.trim(); if (/^".*"$/.test(its)) { try { return JSON.parse(its); } catch { /* as it stands */ } } return its.replace(/^(["'])(.*)\1$/, '$2').replace(/''/g, '\''); };

/** `{ values, body }` of a page: its lines between `---` as version 5 writes them. */
function page(text) {
  const [, top = '', body = text] = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text) ?? [];
  const values = {};
  let name;
  for (const line of top.split('\n')) {
    const pair = /^([\w-]+): *(.*)$/.exec(line);
    const item = /^\s+- (.+)$/.exec(line)?.[1];
    if (pair) { name = pair[1]; const its = pair[2].replace(/^("(?:[^"\\]|\\.)*"|'[^']*') +#.*$|(?<!^["'].*)(?:^| )#.*$/, '$1'); values[name] = /^\[.*\]$/.test(its) ? its.slice(1, -1).split(',').map(plain).filter(Boolean) : plain(its); } else if (item && name) values[name] = [...[values[name]].flat().filter(Boolean), plain(item)];
  }
  return { values, body: body.trim() };
}
/** The dated lines a person or a team wrote, each with what belongs to it. */
const lines = (text) => (page(text ?? '').body.match(/^- \d{4}-\d\d-\d\d:.*(?:\n[ \t]+\S.*)*/gm) ?? []).map((one) => one.replace(/\s*\n\s*/g, ' '));
const first = (text) => text.split(/\n\n+/).find((one) => one.trim() && !/^\s*#/.test(one))?.replace(/\s*\n\s*/g, ' ') ?? '';

/** What version 6 gets, by its name in `.aep/`. */
function written(root) {
  const aep = path.join(root, '.aep');
  const out = {};
  const moved = new Map();
  for (const kind of ['contexts', 'references']) for (const name of mds(path.join(aep, kind))) {
    // Two of one name, also where only capitals differ: the later gets another.
    const free = (one) => ![...moved.values()].some((its) => its.toLowerCase() === one.toLowerCase());
    const to = ['', '-tool', ...Array.from({ length: 99 }, (_, i) => `-${i + 2}`)].map((end) => `notes/${name.slice(0, -3)}${end}.md`).find(free);
    moved.set(`${kind}/${name}`, to);
  }
  const follow = (text) => text.replace(/\[\[((?:contexts|references)\/[^\]|#]+?)(?:\.md)?((?:#[^\]|]*)?(?:\|[^\]]*)?)\]\]/g, (all, name, more) => (moved.has(`${name}.md`) ? `[[${moved.get(`${name}.md`).slice(0, -3)}${more}]]` : all))
    .replace(/\.aep\/((?:contexts|references)\/[\w./-]+?\.md)\b/g, (all, name) => (moved.has(name) ? `.aep/${moved.get(name)}` : all));
  for (const [from, to] of moved) {
    const { values, body } = page(read(path.join(aep, from)));
    const when = values['use-when'] || 'the work touches what its title names';
    const top = [`when: ${when}`, values.paths && `about: ${[values.paths].flat().join(', ')}`, `checked: ${ask(root, 'log', '-1', '--format=%cs', '--', `.aep/${from}`)?.trim() || 'never'}`, values.version && `version: ${values.version}`, values.source && `source: ${[values.source].flat().join(', ')}`];
    out[to] = `---\n${top.filter(Boolean).join('\n')}\n---\n${follow(body)}\n`;
  }
  const pages = mds(path.join(aep, 'rules')).map((name) => { const { values } = page(read(path.join(aep, 'rules', name))); return `- \`.aep/rules/${name}\`: ${[values['use-when'], values.paths && `in ${[values.paths].flat().join(', ')}`].filter(Boolean).join('; ') || 'always'}`; });
  const settings = read(path.join(aep, 'settings.md')) ?? '';
  const team = lines(settings);
  out['rules.md'] = [`# Rules of this project`, team.length && team.join('\n'), pages.length && `Open the page whose moment has come. Where one speaks of efforts, the spec or \`aep\` commands, that was version 5: keep what it is for.\n\n${pages.join('\n')}`].filter(Boolean).join('\n\n') + '\n';
  const { values } = page(settings);
  const checks = ['quick', 'gate', 'long'].filter((name) => values[name]).map((name) => `- ${{ quick: 'quick check', gate: 'check', long: 'long check' }[name]}: \`${values[name]}\``);
  const work = [values.base && `- base: work starts from \`${values.base}\` and goes into it`, values.setup && `- setup: \`${values.setup}\`, in each new work folder`].filter(Boolean);
  const what = first(page(read(path.join(aep, 'product.md')) ?? '').body);
  out['project.md'] = `# This project\n\n${['- format: 1', what && `- what: ${what}`, what && '- more: `.aep/product.md`', ...work, ...checks].filter(Boolean).join('\n')}\n`;
  return out;
}

/** What the settings hold that nothing here takes over: `name: value`, and lines without a date. */
function left(root) {
  const { values, body } = page(read(path.join(root, '.aep/settings.md')) ?? '');
  const dated = lines(`---\n---\n${body}`);
  return [...Object.entries(values).filter(([name, its]) => !/^(base|setup|quick|gate|long)$/.test(name) && its.length).map(([name, its]) => `- ${name}: ${[its].flat().join(', ')}`), ...body.split(/\n(?=- |\n|#)/).map((one) => one.trim().replace(/\s*\n\s*/g, ' ')).filter((one) => one && !one.startsWith('#') && !dated.includes(one))];
}

const DONE = { files: {}, before: [] };
/** The list of a move: what it wrote, and what stood in its folders before. Null where there is none, or none that can be read. */
const listed = (aep) => { try { const its = JSON.parse(read(path.join(aep, LIST))); return its?.files ? { ...DONE, ...its } : null; } catch { return null; } };
const within = (aep) => ['notes', 'jobs'].flatMap((part) => { try { return fs.readdirSync(path.join(aep, part), { recursive: true }).map((one) => `${part}/${one.replaceAll('\\', '/')}`); } catch { return []; } }).filter((name) => fs.statSync(path.join(aep, name)).isFile());
/** Whole or not at all. */
const note = (aep, its) => { fs.writeFileSync(path.join(aep, `${LIST}.new`), `${JSON.stringify(its, null, 2)}\n`); fs.renameSync(path.join(aep, `${LIST}.new`), path.join(aep, LIST)); };

const stop = (why) => { throw Object.assign(new Error(why), { name: 'Stop' }); };

/** Each line outside `.aep/` that starts version 5's program or sends an agent to its first page: `file:line: text`. */
function calls(root) {
  const its = project(root);
  const hooks = its ? path.resolve(root, its.set['core.hookspath'] ?? path.join(its.store, 'hooks')) : null;
  const under = (folder) => { try { return fs.readdirSync(folder, { recursive: true }).map((one) => path.join(folder, one)); } catch { return []; } };
  const files = [...['.github', '.husky', '.githooks', '.claude'].flatMap((part) => under(path.join(root, part))), ...(hooks ? under(hooks) : []), ...fs.readdirSync(root).filter((one) => /^(package\.json|(AGENTS|CLAUDE|GEMINI)(\.local)?\.md|\.?lefthook\.ya?ml|\.pre-commit-config\.yaml|\.gitlab-ci\.yml|Makefile|justfile)$/i.test(one)).map((one) => path.join(root, one))];
  return [...new Set(files)].filter((one) => !/\.sample$|(^|[\\/])worktrees[\\/]/.test(path.relative(root, one))).flatMap((file) => (read(file) ?? '').split(/\r?\n/).flatMap((text, i) => (/\baep\.mjs\b|\.aep[\\/]+(protocol\.md|scripts\b)/.test(text) ? [`- ${path.relative(root, file).replaceAll('\\', '/')}:${i + 1}: ${text.trim().slice(0, 140)}`] : [])));
}

const PLUGIN = 'aep@aep-marketplace';
const OURS = `"${PLUGIN}": false`;
const PLACES = ['.claude/settings.json', '.claude/settings.local.json'];
const raw = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch (error) { if (error.code === 'ENOENT') return null; throw error; } };
/** Whether settings switch version 5's plugin on or off; undefined where they don't say, null where they can't be read. */
const plugin = (text) => { try { return JSON.parse(text.replace(/^\uFEFF/, '')).enabledPlugins?.[PLUGIN]; } catch { return null; } };
const save = (file, text) => { try { file = fs.realpathSync(file); } catch { /* not there yet */ } fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(`${file}.new`, text); fs.renameSync(`${file}.new`, file); };

/** `[was, now]`: the few letters of the settings that change, so that all else stays letter for letter. Null: nothing to do. */
function switchOff(name, text) {
  const on = text === null ? undefined : plugin(text);
  if (on === false || on === null || (on === undefined && name !== PLACES[0])) return null;
  if (text === null) return [null, `{\n  "enabledPlugins": {\n    ${OURS}\n  }\n}\n`];
  const its = new RegExp(`"${PLUGIN}"\\s*:\\s*true`).exec(text);
  if (its) return [its[0], OURS];
  const line = text.includes('\r\n') ? '\r\n' : '\n';
  const step = /^\uFEFF?\{\r?\n([ \t]+)"/.exec(text)?.[1] ?? '  ';
  const list = /"enabledPlugins"\s*:\s*\{(\s*\})?/.exec(text);
  if (list) return [list[0], list[1] ? `"enabledPlugins": {${line}${step}${step}${OURS}${line}${step}}` : `${list[0]}${line}${step}${step}${OURS},`];
  const [all, end] = /\{(\s*\})?/.exec(text);
  return [all, `{${line}${step}"enabledPlugins": { ${OURS} }${end ? `${line}}` : ','}`];
}

/** Version 5's plugin off for this project alone. What it changed goes into the list first, so that the way back finds it. */
function off(root, list) {
  const aep = path.join(root, '.aep');
  const does = {}, by = [];
  for (const name of PLACES) {
    const text = raw(path.join(root, name));
    const its = switchOff(name, text);
    const next = its && (text === null ? its[1] : text.replace(its[0], () => its[1]));
    if (its && plugin(next) === false) does[name] = { its, next };
    else if (its || (text !== null && plugin(text) === null)) by.push(name);
  }
  if (Object.keys(does).length) note(aep, { ...list, plugin: { ...list.plugin, ...Object.fromEntries(Object.entries(does).map(([name, { its }]) => [name, its])) } });
  for (const [name, { next }] of Object.entries(does)) save(path.join(root, name), next);
  // In a work folder the personal settings of the project's own folder are not in sight, and they win there.
  const its = project(root);
  const main = its?.worktree && path.basename(its.store) === '.git' ? path.dirname(its.store).replaceAll('\\', '/') : null;
  return [
    Object.keys(does).length && `Version 5's plugin is switched off for this project alone, in ${Object.keys(does).join(' and ')}. ${PLACES[0]} goes into the same commit. Tell the person: a chat that is open in this project keeps version 5 until it is closed, so each has to be started anew.`,
    main && plugin(raw(path.join(main, PLACES[1])) ?? '{}') === true && `${main}/${PLACES[1]} still says that the plugin is on, and there it wins. Once this is merged, run --from-5 for ${main} once more: it switches that too.`,
    by.length && `${by.join(' and ')} can't be changed safely, so it stayed as it is. Put \`"enabledPlugins": { ${OURS} }\` in by hand: until then version 5's plugin stays on here.`,
  ].filter(Boolean).join('\n\n');
}

/** The plugin as it was before the move. */
function on(root, list) {
  for (const name of PLACES) {
    const file = path.join(root, name);
    const text = raw(file);
    if (text === null || plugin(text) !== false) continue;
    const [was, now] = list.plugin?.[name] ?? [];
    if (was === null && text === now) { fs.rmSync(file); try { fs.rmdirSync(path.dirname(file)); } catch { /* something else is in it */ } continue; }
    // Somebody wrote around it since: then it is only switched.
    if (now) save(file, was !== null && text.includes(now) ? text.replace(now, () => was) : text.replace(new RegExp(`("${PLUGIN}"\\s*:\\s*)false`), '$1true'));
  }
}

/** @returns {string} what was done, and what waits for the person. Where a line outside would break, only `go` moves it. */
export function from5(root, go = false) {
  const aep = path.join(root, '.aep');
  const list = listed(aep);
  const [old, aside] = ['protocol.md', 'protocol-5.md'].map((name) => fs.existsSync(path.join(aep, name)));
  if (!old && !aside) stop(`${root} has no version 5: there is no .aep/protocol.md`);
  if (old && aside) stop('.aep/protocol-5.md is there beside .aep/protocol.md. Look which one is right; nothing was changed');
  if (!old && list) return ['This project is on version 6 already.', off(root, list)].filter(Boolean).join('\n\n');
  const all = written(root);
  const files = Object.fromEntries(Object.entries(all).map(([name, text]) => [name, sha(text)]));
  // Its list was lost or broken: what was moved is known from version 5's own pages, which are all still there.
  if (!old) { note(aep, { files, before: [] }); return [`This project is on version 6 already. .aep/${LIST} could not be read and was made again, so the way back is open.`, off(root, { files, before: [] })].filter(Boolean).join('\n\n'); }
  const outside = calls(root);
  // After a crash the list is there, and what it names is ours.
  const taken = Object.keys(all).find((name) => { const now = read(path.join(aep, name)); return now !== null && now !== all[name] && list?.files[name] !== sha(now); });
  if (taken) stop(`.aep/${taken} is there already and not from this move. Nothing was changed`);
  if (outside.length && !go && !list) return `Nothing was moved yet. These lines still call version 5. After the move they find nothing, and a check on GitHub that runs one goes red, so nothing merges there:\n${outside.join('\n')}\n\nThey lie outside .aep/. Show them to the person with what each would become; with their word they are changed in the same commit as the move. Then: the same command with --go.`;
  const now = { ...list, files, before: list?.before ?? within(aep) };
  note(aep, now);
  for (const [name, text] of Object.entries(all)) { fs.mkdirSync(path.dirname(path.join(aep, name)), { recursive: true }); fs.writeFileSync(path.join(aep, name), text); }
  fs.renameSync(path.join(aep, 'protocol.md'), path.join(aep, 'protocol-5.md'));
  const switched = off(root, now);

  const home = process.env.AEP_HOME ?? path.join(os.homedir(), '.aep');
  const have = read(path.join(home, 'wishes.md')) ?? '';
  const wishes = [path.join(home, 'settings.md'), path.join(aep, 'settings.local.md')].map((file) => [file, lines(read(file)).filter((one) => !have.includes(one))]);
  const open = new Set(mds(path.join(aep, 'efforts')).filter((one) => one.endsWith('/spec.md') && /^(draft|proposed|accepted)/.test(page(read(path.join(aep, 'efforts', one))).values.status ?? '')).map((one) => one.split('/')[0]));
  try { for (const one of fs.readdirSync(path.join(aep, 'worktrees'))) open.add(one); } catch { /* no work folder */ }
  return [
    `This project is on version 6 now: ${Object.keys(all).length} files written in .aep/, and protocol.md is protocol-5.md. Nothing is committed. Back: --to-5.`,
    switched,
    'Its stage is written nowhere, so it counts as live. Look at what can be seen, propose one, and write it into .aep/project.md after their answer.',
    all['rules.md'].length > 9500 && `.aep/rules.md has ${all['rules.md'].length} characters, and a chat gets 9,500 of them: shorten it.`,
    outside.length && `These have to be changed in the same commit, with their word; none was changed:\n${outside.join('\n')}`,
    left(root).length && `Of .aep/settings.md this was not taken over. Tell them, and put into .aep/rules.md what still holds:\n${left(root).join('\n')}`,
    `The rest of the way is ${path.join(import.meta.dirname, '../pages/work/half-built.md').replaceAll('\\', '/')}, in the same job: what the product does, each feature checked, what is still to come, the old documents, its open issues and pull requests. In someone else's project only read, and nothing is posted there.`,
    open.size && `Still open in version 5: ${[...open].join(', ')}. Their work folders keep version 5 until they take this in.`,
    ...wishes.filter(([, its]) => its.length).map(([file, its]) => `Show them these lines from ${file.replaceAll('\\', '/')} and ask which hold on; write only those, into ~/.aep/wishes.md${file.includes('local') ? `, each with "in ${path.basename(root)}:" before it, since they are theirs alone and .aep/rules.md is for everybody` : ''}:\n${its.join('\n')}`),
  ].filter(Boolean).join('\n\n');
}

/**
 * Writes a project down that stays on version 5: version 6's walls are silent there, and each chat is
 * told that its page doesn't count. Nothing is written into the project.
 */
export function stay5(root) {
  if (!fs.existsSync(path.join(root, '.aep/protocol.md'))) stop(`${root} has no version 5: there is no .aep/protocol.md`);
  const file = path.join(process.env.AEP_HOME ?? path.join(os.homedir(), '.aep'), 'on-5.md');
  const row = `- ${root.replace(/\\/g, '/')}`;
  const now = read(file) ?? '# Projects that stay on version 5\n\n';
  if (now.split('\n').includes(row)) return 'It is written down already.';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${now.trimEnd()}\n${now.includes('\n- ') ? '' : '\n'}${row}\n`);
  return `${root} stays on version 5, and version 6 keeps out of its way. It ends when the project moves.`;
}

/** Its .aep/ and the plugin's switch exactly as they were. What was written or changed since goes to a folder of its own. */
export function to5(root) {
  const aep = path.join(root, '.aep');
  const list = listed(aep);
  const [old, aside] = ['protocol.md', 'protocol-5.md'].map((name) => fs.existsSync(path.join(aep, name)));
  if (!list) return old && !aside ? 'This project is on version 5 already.' : stop(aside ? `.aep/${LIST} is not there or can't be read, so what came with version 6 is not known. Nothing was changed. Run --from-5 once more, which makes it again, and then this` : `${root} did not come from version 5, so there is no way back to it`);
  const kept = path.join(process.env.AEP_HOME ?? path.join(os.homedir(), '.aep'), 'held', `${path.basename(root)}-from-6-${new Date().toISOString().slice(0, 19).replace(/\D/g, '')}`);
  const now = ['project.md', 'rules.md', ...within(aep)].filter((name) => !list.before.includes(name) && fs.existsSync(path.join(aep, name)));
  const changed = now.filter((name) => list.files[name] !== sha(read(path.join(aep, name))));
  // Version 5 came back by another way, maybe a newer one: that one stays.
  if (old && aside) changed.push('protocol-5.md');
  for (const name of changed) { fs.mkdirSync(path.dirname(path.join(kept, name)), { recursive: true }); fs.copyFileSync(path.join(aep, name), path.join(kept, name)); }
  for (const name of now) fs.rmSync(path.join(aep, name));
  if (aside) { if (old) fs.rmSync(path.join(aep, 'protocol-5.md')); else fs.renameSync(path.join(aep, 'protocol-5.md'), path.join(aep, 'protocol.md')); }
  for (const name of now.map((one) => path.dirname(one)).filter((one) => one !== '.').flatMap((one) => one.split('/').map((_, i, all) => all.slice(0, i + 1).join('/'))).sort((a, b) => b.length - a.length)) { try { fs.rmdirSync(path.join(aep, name)); } catch { /* something is still in it, or it is gone */ } }
  on(root, list);
  fs.rmSync(path.join(aep, LIST));
  return `This project is on version 5 again: what the move wrote is gone, and version 5's plugin isn't switched off here any more. Start each open chat here anew. Rule pages and lines outside .aep/ that somebody reworded after the move stay reworded; taking back their commit brings the old words back.${changed.length ? ` What was written since is kept in ${kept.replaceAll('\\', '/')}: ${changed.join(', ')}.` : ''}`;
}
