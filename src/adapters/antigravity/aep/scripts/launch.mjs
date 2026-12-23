// Starts an effort's thread in the app this session runs in, moves a vision
// from one app to another, and prints what a Claude project is told.
//
//   node .aep/scripts/aep.mjs launch <effort> [--to <session>] [--environment <id>] [--app <app>] [--again] [--brief]
//   node .aep/scripts/aep.mjs launch <effort> --goal
//   node .aep/scripts/aep.mjs take <vision> [--app <app>] [--environment <id>]
//   node .aep/scripts/aep.mjs project [--due]
//
// Who starts a thread is the app's: in Claude Code this command runs `claude
// --bg`; in T3 Code it prints what `t3_thread_launch` takes; in a Claude
// project it prints the line the project's own conversation starts one from.
// What the thread is told is AEP's, and the same in each: `launch.template`.
//
// An effort whose thread works is never started again, and only the session
// that runs a vision starts its efforts: `take` is how another becomes that
// session. It passes no permission mode of its own, so a session it starts asks
// or runs as the person's own settings say.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RUNTIMES, boardFor, detectRuntime, locate, route, threadModels } from './aep.mjs';
import { EFFORT_CAPS, LOCAL_SETTINGS_FILE, SETTINGS_FILE, SKILLS, aepHome, homeSettings, isLocalFile, readArtifact, sessionOf } from './contract.mjs';
import { byProject, claudeCommand, cleanEnv, goalAgain, launchText, oneAtATime, openingOf, projectSaid, readRun, readThread, sameRun, sessionsIn, threadIn, writeRun, writeThread } from './runs.mjs';

/** Any app AEP cannot start a thread in: the vision's session runs its efforts itself, one after another. */
const OTHER = 'another app';
/** The apps by the word `--app` takes. */
const APPS = { ...Object.fromEntries(RUNTIMES.map(({ name, page }) => [page, name])), 'claude-projects': 'Claude Projects', other: OTHER };
const pageOf = (app) => (app === OTHER ? 'orchestrating' : Object.keys(APPS).find((page) => APPS[page] === app) ?? null);
/** How long a session just started may be missing from Claude's list. */
const JUST_MS = 60000;
/** The apps whose threads are in Claude's own list of sessions, so one that is not there has ended. */
const LISTED = ['Claude Code', 'Claude Projects'];

const stop = (reason, extra = {}) => ({ code: 1, output: { stop: reason, ...extra, summary: `stopped: ${reason}` } });
const slashed = (dir) => dir.replace(/\\/g, '/');

/** Whether `app` was said and is not to be seen: a project's session may look like any of Claude's, and another app like none. */
const unseen = (app, seen) => (app === 'Claude Projects' && seen === 'Claude Code') || seen === OTHER;

/** This session as a run knows it: where it runs that already, and nobody says otherwise, in the app that was said then and cannot be seen now. */
const asRun = (run, here, flags) => (run && !flags.app && run.key && sameRun(run, here) && unseen(run.app, here.app) ? { ...here, app: run.app } : here);

/** This session: its app, and what stays the same for its thread. */
export function hereIs(flags = {}, env = process.env) {
  const runtime = detectRuntime(env);
  const seen = runtime?.name === 'Claude Code' && byProject(sessionOf(env), env) ? 'Claude Projects' : runtime?.name ?? OTHER;
  const app = flags.app ? APPS[flags.app] ?? null : seen;
  const key = app === 'T3 Code' ? env.T3CODE_THREAD_ID || sessionOf(env) : sessionOf(env);
  return { app, key: key ?? null, session: sessionOf(env) };
}

function place(root) {
  const where = locate(root);
  const aep = path.join(where.main, ...where.aepRel.split('/'));
  return { where, aep, scratch: path.join(aep, 'scratch'), board: boardFor(where.main) };
}

const pick = (list, wanted, key) => list.find((item) => item[key] === wanted)
  ?? list.find((item) => item[key].startsWith(`${wanted}-`)) ?? list.find((item) => item[key].replace(/^\d+-/, '') === wanted) ?? null;

/** Writes down that this session runs a vision, for `aep open` and the beat too. */
function takeRun({ aep, scratch }, vision, here, name) {
  writeRun(scratch, vision.slug, { app: here.app, key: here.key, session: here.session ?? null, name, at: new Date().toISOString() });
  if (!here.session || !/^[\w-]+$/.test(here.session)) return;
  const file = path.join(aep, 'scratch', 'sessions', `${here.session}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ vision: vision.slug })}\n`, 'utf8');
}

const myName = (sessions, here, fallback) => sessions?.find((item) => item.sessionId === here.session)?.name ?? fallback;

/**
 * An effort's thread as far as it can be told: `{ live, by, known, seen, other }`. `seen` is
 * false where one was started that no list here would show, so its silence means nothing.
 * `other` is a session in its folder that is not its thread: none was started, or that one ended.
 */
function threadOf(at, effort, sessions, here) {
  const known = readThread(at.scratch, effort.effort);
  const found = threadIn(sessions, { key: known?.key === here.session ? null : known?.key, names: [effort.name, known?.name].filter(Boolean), home: at.where.main, dir: effort.surface, trees: path.join(at.aep, 'worktrees'), except: here.session });
  const listed = sessions !== null && LISTED.includes(known?.app) && Boolean(known.key);
  return { live: found?.session ?? null, by: found?.by ?? null, known, seen: Boolean(found) || !known || listed, other: found?.by === 'folder' && (!known || listed) };
}

/** The way a report reaches the session that runs the vision, for a thread in `from`. */
function reportWay(from, here, name, environment) {
  if (here.app === 'T3 Code' && from === 'T3 Code') return `with t3_thread_send, threadId "${here.key}", environmentId "${environment ?? '<this thread\'s environmentId, from t3_environment_read>'}", mode "queue"`;
  if (here.app === 'Claude Projects' || here.app === OTHER) return 'as your last message, which the human or the project passes on';
  return `to "${name}" with SendMessage${from === 'T3 Code' ? ', or, where you have no such tool, as your last message' : ''}`;
}

function launch(root, { flags, positional: [wanted] }, env) {
  const at = place(root);
  const effort = wanted ? pick(at.board.efforts, wanted, 'effort') : null;
  if (!effort) return stop(`usage: aep launch <effort>. Open here: ${at.board.efforts.map((item) => item.effort).join(', ') || 'none; aep open <slug> opens one'}`);
  if (!effort.surface) return stop(`${effort.effort} has no folder on this machine: aep open ${effort.effort} makes it, then launch again`);
  const vision = at.board.visions.find((item) => item.slug === effort.vision) ?? null;
  const main = at.where.main;
  const values = {
    effort: effort.effort, name: effort.name, surface: effort.surface, main,
    vision: vision ? `Read the vision first: ${vision.file}. ` : '',
  };
  const here = hereIs(flags, env);
  if (!here.app) return stop(`--app is one of ${Object.keys(APPS).join(', ')}`);
  // Asked for by the thread itself, which its app has already started.
  if (flags.goal) {
    const goal = goalAgain(at.scratch, effort.effort);
    return { code: 0, output: { effort: effort.effort, goal: goal || null, ...(goal ? { text: `${goal}\n` } : {}), summary: goal ? 'start your answer with this line, so that the thread has its goal again' : `${effort.effort} was started with no goal a message can set again` } };
  }
  if (flags.brief) return brief(at, effort, values, here, flags, env);
  const run = vision ? readRun(at.scratch, vision.slug) : null;
  if (!sameRun(run, here)) {
    return stop(`${vision.slug} is run from ${run.app}${run.name ? `, in "${run.name}"` : ''}, since ${new Date(run.at).toLocaleString()}. Start its efforts there, or run it from here: aep take ${vision.slug}`, { run });
  }
  const me = asRun(run, here, flags);
  return oneAtATime(at.scratch, effort.effort, () => begin(root, at, { effort, vision, run, here: me, values, flags, env }))
    ?? { code: 0, output: { effort: effort.effort, state: 'starting', summary: `another command is starting ${effort.effort} now, so nothing was started. Launch it again in a few minutes only where no thread of it shows` } };
}

/** What the thread an app started by itself is to do. A second one for the same effort is told to stop. */
function brief(at, effort, values, here, flags, env) {
  const known = readThread(at.scratch, effort.effort);
  const other = known?.key && known.key !== here.key ? threadIn(sessionsIn(env), { key: known.key })?.session : null;
  if (other && !flags.again) return stop(`${effort.effort} has a thread already, "${other.name}", and it is alive: change nothing, and end with that as your report. Only where the human wants it moved to you: --again`);
  const [, ...rest] = launchText('text', { ...values, report: launchText('alone', values) }).split('\n');
  const text = `You are the thread of ${effort.name}. Name yourself that where you can, and work in ${effort.surface}: cd there once, alone, and give every other tool full paths in it. Don't use EnterWorktree: it asks the human each time, and that folder is open to you already. Change nothing in ${values.main} itself.\n${rest.join('\n')}`;
  writeThread(at.scratch, effort.effort, { app: here.app, key: here.key, name: effort.name, at: new Date().toISOString() });
  return { code: 0, output: { effort: effort.effort, brief: true, text: `${text}\n`, summary: text } };
}

/** Starts the thread, or says how, or why not: one has it, or may. */
function begin(root, at, { effort, vision, run, here, values, flags, env }) {
  const { app } = here;
  const sessions = sessionsIn(env);
  const { live, by, known, seen, other } = threadOf(at, effort, sessions, here);
  const its = live?.name ?? known?.name ?? effort.name;
  const answer = (state, summary) => ({ code: 0, output: { effort: effort.effort, state, thread: its, app: known?.app ?? null, ...(by ? { known_by: by } : {}), summary } });
  const own = other ? '. It is known only by the folder it works in: where it is somebody\'s own and not this effort\'s thread, launch with --again' : '';
  if (live?.status === 'busy' && !(other && flags.again)) {
    return answer('working', `"${its}" is working on ${effort.effort} now, so nothing was started. Send it a message where it needs one${own || '. To move the work away from it, have it stop first'}`);
  }
  if (live && !flags.again) {
    return answer('there', `"${its}" has ${effort.effort} and is idle, so nothing was started: send it "carry on"${known?.app && known.app !== app ? `, or, where the human moves the work out of ${known.app}, tell it first: "${handedOver(effort, app)}", then launch with --again` : own || '. Where it cannot go on, launch with --again'}`);
  }
  // In T3 Code the thread list is the agent's to read, and the answer below says to.
  if (!live && !seen && !flags.again && !(known.app === app && ['T3 Code', 'Claude Projects'].includes(app))) {
    return answer('not seen', `"${its}" was given ${effort.effort} in ${known.app}, ${new Date(known.at).toLocaleString()}, and AEP cannot see from here whether it works, so nothing was started. Look for it there. Where it is gone, or has stopped after you told it "${handedOver(effort, app)}", launch with --again`);
  }
  // One started a moment ago may not be on the list yet.
  if (!live && !flags.again && app === 'Claude Code' && known?.app === app && Date.now() - Date.parse(known.at) < JUST_MS && !(sessions ?? []).some((item) => [item.id, item.sessionId].includes(known.key))) {
    return answer('starting', `"${its}" was started less than a minute ago and is not on Claude's list yet, so nothing was started. Launch again in a minute`);
  }
  if (vision && !run) takeRun(at, vision, here, myName(sessions, here, vision.name));
  // A session of Claude's runs a model of Anthropic's, whatever else the roster has.
  const claudes = LISTED.includes(app);
  const picked = route(root, { positional: [effort.effort], flags: { log: true, ...(claudes ? { reach: 'anthropic' } : {}) } });
  const model = picked.model?.id && (!claudes || !picked.model.provider || /anthropic|claude/i.test(picked.model.provider)) ? picked.model : null;
  const to = typeof flags.to === 'string' ? flags.to : app === 'T3 Code' ? here.key : myName(sessions, here, vision?.name ?? null);
  const how = !vision || !to || !['T3 Code', 'Claude Code'].includes(app) ? 'alone' : pageOf(app);
  if (how === 't3code' && typeof flags.environment !== 'string') return stop('in T3 Code the report needs this thread\'s environment: --environment <environmentId, from t3_environment_read>');
  const message = launchText('text', { ...values, report: launchText(how, { ...values, to, environment: flags.environment }) });
  const base = { effort: effort.effort, name: effort.name, app, surface: effort.surface, branch: effort.branch, model: model?.id ?? null, level: picked.level };
  const keep = (extra = {}) => writeThread(at.scratch, effort.effort, { app, key: null, name: effort.name, at: new Date().toISOString(), ...extra });
  const before = known ? `. It was given once before, ${new Date(known.at).toLocaleString()}: look for "${effort.name}" among the threads first` : '';
  if (app === 'T3 Code') {
    // Only a thread of Claude's takes a goal; another provider's reads the word as text.
    const goal = !model?.provider || /anthropic|claude/i.test(model.provider);
    keep({ goal });
    return { code: 0, output: {
      ...base, state: 'to start',
      t3_thread_launch: {
        title: effort.name, workspaceStrategy: { type: 'existing_worktree', worktreePath: effort.surface, branch: effort.branch },
        modelSelection: { ...(base.model ? { model: base.model } : {}), options: { effort: picked.level } }, message: goal ? message : message.replace(/^\/goal /, ''),
        ...(vision ? { delegatedFrom: { environmentId: flags.environment, threadId: here.key, title: vision.name } } : {}),
      },
      summary: `give t3_thread_launch what stands under its name here, with ${base.model ? `the instanceId${model.provider ? ` of ${model.provider}` : ' that has this model'}` : 'your own model and instanceId, since no roster names one,'} in modelSelection${before}`,
    } };
  }
  if (app === 'Claude Projects') {
    keep({ key: known?.app === app && !flags.again ? known.key : null });
    const line = launchText('start', { ...values, on: base.model ? `on ${base.model} at ${base.level} effort, ` : '' });
    return { code: 0, output: { ...base, state: 'to start', line, summary: `end your report with this line, as it stands, and the project's own conversation starts the thread: ${line}${before}` } };
  }
  if (app !== 'Claude Code') {
    return { code: 0, output: { ...base, state: 'to run here', message, summary: `AEP starts no thread in this app: run ${effort.effort} yourself, in ${effort.surface}, through skills/effort, one effort after another` } };
  }
  // One that ended or was stopped by a restart goes on with all it knew.
  const kept = !flags.again && known?.app === 'Claude Code' && known.key ? (sessions ?? []).find((item) => item.id === known.key || item.sessionId === known.key) : null;
  const [program, ...first] = claudeCommand(env);
  const words = kept?.sessionId
    ? [...first, '--bg', '--resume', kept.sessionId, `Carry on with ${effort.effort} at the first check that is open. ${launchText(how, { ...values, to })}`]
    : [...first, '--bg', '--name', effort.name, ...(base.model ? ['--model', base.model] : []), '--effort', picked.level, message];
  const started = spawnSync(program, words, { cwd: effort.surface, encoding: 'utf8', timeout: 90000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: cleanEnv(env) });
  const said = `${started.stdout ?? ''}${started.stderr ?? ''}`.trim();
  // Its answer may be cut off or worded anew, and the session be there all the same.
  const id = /backgrounded\s+\S+\s+([0-9a-f]{6,})/.exec(said)?.[1] ?? threadIn(sessionsIn(env)?.filter((item) => !(sessions ?? []).some((old) => old.sessionId === item.sessionId)), { names: [effort.name], dir: effort.surface })?.session.sessionId ?? null;
  if (!id) return stop(`claude --bg did not start it: ${started.error?.message ?? (said.split(/\r?\n/).slice(-3).join(' ') || `exit ${started.status}`)}`, { message });
  keep({ key: id });
  return { code: 0, output: {
    ...base, state: kept ? 'resumed' : 'started', id,
    summary: kept ? `"${effort.name}" (${id}) carries on where it was` : `started "${effort.name}" (${id}) at ${picked.level}${base.model ? ` on ${base.model}` : ', on the model Claude Code is set to, since the roster names none of Anthropic\'s for it'}`,
    next: `so that you are told when it stops: SendMessage to "${effort.name}" with notify_when_idle and no message. claude logs ${id} shows what it says, claude attach ${id} opens it`,
  } };
}

const handedOver = (effort, app) => `${effort.effort} is carried on in ${app ?? 'another app'} from now on: stop, end any watch on its pull request, and change nothing more`;

function take(root, { flags, positional: [wanted] }, env) {
  const at = place(root);
  const vision = wanted ? pick(at.board.visions, wanted, 'slug') : null;
  if (!vision) return stop(`usage: aep take <vision>. Open here: ${at.board.visions.map((item) => item.slug).join(', ') || 'none'}`);
  const said = hereIs(flags, env);
  if (!said.app) return stop(`--app is one of ${Object.keys(APPS).join(', ')}`);
  const was = readRun(at.scratch, vision.slug);
  const here = asRun(was, said, flags);
  const sessions = sessionsIn(env);
  const listed = myName(sessions, here, null);
  const name = listed ?? vision.name;
  // The same session under another app's word is the same session: nobody is told of it.
  const self = Boolean(was) && sameRun(was, here);
  const again = self && was.app === here.app;
  takeRun(at, vision, here, name);
  const moved = Boolean(was) && !self;
  const threads = at.board.efforts.filter((effort) => effort.vision === vision.slug).map((effort) => {
    const { live, by, known, seen, other } = threadOf(at, effort, sessions, here);
    // A session that only stands in its folder may be the person's own: named, and never told anything.
    if (other) return { effort: effort.effort, thread: known?.name ?? null, app: known?.app ?? null, state: known ? 'ended' : 'none known', in_its_folder: live.name };
    return { effort: effort.effort, thread: (by !== 'folder' && known?.app !== 'T3 Code' ? live?.name : null) ?? known?.name ?? live?.name ?? null, app: known?.app ?? null, state: live ? live.status ?? 'alive' : !known ? 'none known' : seen ? 'ended' : 'AEP cannot see it' };
  });
  const ended = moved && LISTED.includes(was.app) && sessions !== null && !threadIn(sessions, { key: was.key ?? was.session });
  const environment = typeof flags.environment === 'string' ? flags.environment : null;
  const tell = !moved ? [] : [
    ...(ended ? [] : [{ to: was.name, app: was.app, ...(was.app === 'T3 Code' ? { threadId: was.key } : {}), message: `${vision.slug} is run from ${here.app} now, in "${name}". End its heartbeat's timer, start and merge nothing more for it, and say so to the human if they write here.` }]),
    ...threads.filter((item) => item.thread && !['ended', 'none known'].includes(item.state)).map((item) => ({ to: item.thread, app: item.app, message: `${vision.slug} is run from ${here.app} now. Go on with your work as it is; from now on give every report and every "needs:" ${reportWay(item.app, here, name, environment)}.` })),
  ];
  return { code: 0, output: {
    vision: vision.slug, app: here.app, page: `skills/vision/${pageOf(here.app)}.md`, was: moved ? was : null, already: again, threads, tell,
    summary: again ? `${vision.slug} is already run from here, in ${here.app}` : `${vision.slug} is run from here now, in ${here.app}${moved ? `; until now it was run from ${was.app}${was.name ? `, in "${was.name}"` : ''}${ended ? ', whose session has ended' : ''}` : ''}`,
    next: [
      here.app === 'Claude Code' && !listed ? `name this session "${name}" first, since that is where reports are sent` : null,
      tell.length ? 'send each message in tell, word for word: to a session of Claude\'s on this machine with SendMessage, to a T3 Code thread from T3 Code; one you cannot reach, give the human' : null,
      threads.length ? 'efforts whose thread works or is idle go on where they are; launch only what has none or has ended, and look in its own app for one AEP cannot see' : null,
      `read ${`skills/vision/${pageOf(here.app)}.md`}, then carry on from the state`,
    ].filter(Boolean).join('; '),
  } };
}

const aboutOf = (where) => {
  try {
    return openingOf(fs.readFileSync(path.join(where.main, 'AGENTS.md'), 'utf8'));
  } catch {
    return '';
  }
};

/** What a thread can run here: each skill as its own page's heading says it, one a line. A folder AEP is in needs no install. */
const skillLines = () => SKILLS.filter((name) => name !== 'install').flatMap((name) => {
  const page = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'skills', `${name}.md`);
  const said = fs.existsSync(page) ? /^# (\/aep:.+)$/m.exec(fs.readFileSync(page, 'utf8'))?.[1].trim() : null;
  return said ? [`- ${said}`] : [];
});

/** The skills a list names, in one order. */
const named = (text) => [...text.matchAll(/^- \/aep:([\w-]+)/gm)].map((match) => match[1]).sort().join(' ');

/** The models a Claude project's threads run on, one line for each model and level, from the human's roster; '' where they have none. */
const modelLines = (where) => threadModels(where, 'anthropic').map(({ model, level, kinds }) => `- ${model} at ${level} effort: ${kinds.join('; ')}`).join('\n');

/** The lines a text gives models in, in one order. */
const MODEL_LINE = new RegExp(`^- \\S+ at (?:${EFFORT_CAPS.join('|')}) effort: .+$`, 'gm');
const modelsIn = (text) => (text.match(MODEL_LINE) ?? []).map((line) => line.trim()).sort().join('\n');

/** How much of a project's instructions, 16,000 characters at most, a list may take, so that the human's own words fit too. */
const MOST = { preferences: 5000, guides: 3000 };

/** As many of the lines as fit, the last ones first, with how many were left out. */
const fitting = (lines, most, where) => {
  let [size, from] = [0, lines.length];
  while (from > 0 && size + lines[from - 1].length < most) {
    from -= 1;
    size += lines[from].length + 1;
  }
  return [...(from ? [`- ${from} more, which a thread reads in ${where}`] : []), ...lines.slice(from)].join('\n');
};
const aepOf = (where) => path.join(where.main, ...where.aepRel.split('/'));

/**
 * The human's dated preferences, one a line, without the words quoted after them: the
 * home's, the team's, then their own for this project, so the later one wins.
 */
const preferenceLines = (where) => fitting([homeSettings(aepHome()), path.join(aepOf(where), SETTINGS_FILE), path.join(aepOf(where), LOCAL_SETTINGS_FILE)].flatMap((file) => {
  if (!fs.existsSync(file)) return [];
  const body = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').replace(/^\uFEFF?---\n[\s\S]*?\n---[ \t]*(?:\n|$)/, '');
  return (body.match(/^[-*] \d{4}-\d\d-\d\d: .+(?:\n[ \t]+\S.*)*/gm) ?? []).map((item) => `- ${item.slice(2).replace(/\s+/g, ' ').replace(/([.!?)]) "[^"]*"$/, '$1').trim()}`);
}), MOST.preferences, 'the settings');

/** What the repository wrote down for its agents, each page with the moment it applies; one person's own files are not the project's. */
const guideLines = (where) => fitting(['references', 'contexts', 'rules'].flatMap((dir) => {
  const folder = path.join(aepOf(where), dir);
  return (fs.existsSync(folder) ? fs.readdirSync(folder).sort() : []).filter((name) => name.endsWith('.md') && !isLocalFile(name)).map((name) => `${dir}/${name}`);
}).concat('product.md').flatMap((name) => {
  const file = path.join(aepOf(where), ...name.split('/'));
  const when = fs.existsSync(file) ? readArtifact(file).fields['use-when'] : null;
  return when ? [`- ${name}: ${String(when).replace(/\s+/g, ' ').trim()}`] : [];
}), MOST.guides, '.aep/index.md');

/** The list a text gives below the line that opens with `words`. */
const listBelow = (words) => (text) => {
  const lines = text.split('\n').map((line) => line.trim());
  const from = lines.findIndex((line) => line.startsWith(words));
  const rest = from < 0 ? [] : lines.slice(from + 1).join('\n').trim().split('\n');
  const end = rest.findIndex((line) => !line.startsWith('- '));
  return rest.slice(0, end < 0 ? rest.length : end).join('\n');
};

/** The parts filled in from the human's settings and the repository, each a paragraph and its list: the list as it is today, and as a text has it. */
const PARTS = {
  models: { called: 'the paragraph on models', lines: modelLines, among: modelsIn },
  preferences: { called: 'the paragraph on how I like to work', lines: preferenceLines, among: listBelow('How I like to work') },
  guides: { called: 'the paragraph on what this project has written down', lines: guideLines, among: listBelow('What this project has written down') },
};
const partOf = (name, where) => {
  const lines = PARTS[name].lines(where);
  return lines ? launchText(name, { lines }) : '';
};

const instructionsFor = (where) => launchText('project', { project: path.basename(where.main), main: slashed(where.main), about: aboutOf(where), skills: skillLines().join('\n'), ...Object.fromEntries(Object.keys(PARTS).map((name) => [name, partOf(name, where)])) }).replace(/\n\n+/g, '\n\n');

/**
 * Whether this session's project was told of AEP: `{ saved, parts }`. `there` in whatever
 * words, since the human may reword them; `changed` where it has AEP's list of skills and
 * that list or a filled-in part is not today's, `parts` naming each with
 * whether it stands there at all; `missing`; or null where that cannot be read.
 */
function savedIn(where, here, env) {
  const said = projectSaid(here.session, env);
  if (said === null) return { saved: null, parts: [] };
  if (!/\/aep:(?:vision|effort)\b/.test(said)) return { saved: 'missing', parts: [] };
  if (!named(said)) return { saved: 'there', parts: [] };
  const parts = [
    ...(named(said) !== named(skillLines().join('\n')) ? [{ name: 'skills', stands: true }] : []),
    ...Object.entries(PARTS).flatMap(([name, { among }]) => {
      const then = among(said);
      return then === among(partOf(name, where)) ? [] : [{ name, stands: Boolean(then) }];
    }),
  ];
  return { saved: parts.length ? 'changed' : 'there', parts };
}

function project(root, { flags }, env) {
  const { where } = place(root);
  const text = instructionsFor(where);
  const here = hereIs(flags, env);
  const { saved, parts } = here.app === 'Claude Projects' || !flags.due ? savedIn(where, here, env) : { saved: null, parts: [] };
  if (flags.due) return { code: 0, output: due(where, text, saved, parts) };
  return { code: 0, output: { text: `${text}\n`, characters: text.length, saved, summary: text } };
}

/** How long a project that was handed the text is left alone, since threads already running never hear that it was saved. */
const HANDED_MS = 7 * 86400000;

/**
 * What a project's thread is asked before it ends, where the project was given nothing of
 * AEP's, or a list that is not today's; said once, by one thread. A part that does not stand
 * in its instructions is offered one time only: whoever leaves it out has answered.
 */
function due(where, text, saved, parts) {
  if (!['missing', 'changed'].includes(saved)) return { state: 'none' };
  const file = path.join(aepOf(where), 'scratch', 'runs', '.instructions.json');
  const now = { skills: named(text), ...Object.fromEntries(Object.entries(PARTS).map(([name, { among }]) => [name, among(text)])) };
  let last = {};
  try {
    last = JSON.parse(fs.readFileSync(file, 'utf8')) ?? {};
  } catch { /* never handed over */ }
  const offered = last.offered ?? [];
  const lately = Date.now() - last.at < HANDED_MS;
  // A release before 5.10.1 wrote down the skills alone.
  const same = (name) => lately && (last[name] === now[name] || (saved === 'missing' && last[name] === undefined));
  const left = parts.filter(({ name, stands }) => (stands ? !same(name) : !offered.includes(name)));
  if (saved === 'missing' ? Object.keys(now).every(same) : !left.length) return { state: 'none' };
  const given = saved === 'missing' ? Object.keys(PARTS).filter((name) => now[name]) : left.map(({ name }) => name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ ...now, offered: [...new Set([...offered, ...given])], at: Date.now() })}\n`, 'utf8');
  if (saved === 'missing') return { state: saved, reason: `This Claude project was not told of AEP yet, and its conversation cannot read this folder. Give the text below in one message of its own, whole, in a code block, with your report not told again. Ask the project in it to save it as its project instructions, after any words that are there already.\n\n${text}` };
  const ask = ({ name, stands }) => {
    if (name === 'skills') return 'put the list of /aep: lines below in place of the list of /aep: lines there';
    const { called } = PARTS[name];
    if (!now[name]) return `take out ${called}, with its list, since there is nothing to put in it now`;
    return stands ? `put ${called} below, with its list, in place of the one there` : `add ${called} below, with its list, after the list of /aep: lines`;
  };
  const below = left.map(({ name }) => (name === 'skills' ? skillLines().join('\n') : partOf(name, where))).filter(Boolean).join('\n\n');
  return { state: saved, reason: `What this Claude project's instructions say of AEP is not today's any more, and its conversation cannot read this folder. Ask the project, in one message of its own with your report not told again, to change its project instructions so: ${left.map(ask).join('; ')}. Every other word there stays as it is.${below ? ` Give it this in a code block:\n\n${below}` : ''}` };
}

/** What a beat says where another session runs its vision, or null. */
export function runElsewhere(scratch, vision, env = process.env) {
  const run = readRun(scratch, vision);
  const here = hereIs({}, env);
  if (sameRun(run, here)) return null;
  // In a project or in Claude Code a vision's session can come back under a new id.
  return `${vision} is run from ${run.app}${run.name ? `, in "${run.name}"` : ''}, since ${new Date(run.at).toLocaleString()}. Do nothing for it here: launch, wake and merge nothing, and end this timer. Where this is that thread, come back under a new id: aep take ${vision}, and beat again`;
}

export function run(root, args = { positional: [], flags: {} }, command = 'launch', env = process.env) {
  return { launch, take, project }[command](root, args, env);
}
