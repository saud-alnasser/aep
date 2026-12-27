// Starts an effort's thread in the app this session runs in, moves a vision
// from one app to another, and prints what a Claude project is told.
//
//   node .aep/scripts/aep.mjs launch <effort> [--to <session>] [--environment <id>] [--app <app>] [--again] [--brief]
//   node .aep/scripts/aep.mjs launch <effort> --goal
//   node .aep/scripts/aep.mjs take <vision> [--app <app>] [--environment <id>]
//   node .aep/scripts/aep.mjs project [--cards [<another folder>] | --due]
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
import { RUNTIMES, boardFor, detectRuntime, locate, route } from './aep.mjs';
import { SETTINGS_CARD, aepOf, cardsOf, instructionsFor, makerOf, namedIn, releaseIn, stampIn, writeCards, writeInstructions } from './cards.mjs';
import { aepHome, sessionOf } from './contract.mjs';
import { byProject, claudeCommand, cleanEnv, goalAgain, launchText, oneAtATime, projectOf, projectSaid, readRun, readThread, sameRun, sessionsIn, startOf, threadIn, writeRun, writeThread } from './runs.mjs';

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

/**
 * What this session's project was told of AEP: `missing`, nothing; `older`, instructions
 * from before there were cards, or whose human took that part out; `changed`, this folder's,
 * and AEP would write them otherwise today; `cards`; or null where that cannot be read. The
 * human may have put any of it in their own words, and a thread may work in a second project's folder.
 */
function savedIn(here, env, where) {
  const said = projectSaid(here.session, env);
  if (said === null) return null;
  if (said.includes(SETTINGS_CARD)) {
    const stamp = stampIn(said, where);
    return stamp !== null && stamp !== instructionsFor(where).stamp ? 'changed' : 'cards';
  }
  return /\/aep:(?:vision|effort)\b/.test(said) ? 'older' : 'missing';
}

function project(root, { flags, positional: [other] }, env) {
  const { where } = place(root);
  if (flags.cards && other) {
    const { cards, why } = borrowed(path.resolve(other), cardsAt(where), env);
    if (!cards) return stop(why);
    const { session } = hereIs({}, env);
    keep(session, env, path.resolve(other), cards);
    return { code: 0, output: { cards, next: SEND, summary: `${cards.map(cardLine).join('\n')}\n${SEND}` } };
  }
  // The one that is asked to make them asks nobody else, whatever it takes itself for.
  const maker = (flags.cards || flags.due) && !env.AEP_MAKES_CARDS ? makerOf(where) : null;
  if (maker === '') return flags.due ? { code: 0, output: { state: 'none' } } : stop('the main checkout runs a release of AEP that makes no cards. It makes them once 5.10.1 or later has merged there');
  if (maker) {
    const ran = spawnSync(process.execPath, [maker, 'project', flags.cards ? '--cards' : '--due', '--json'], { cwd: path.dirname(aepOf(where)), encoding: 'utf8', windowsHide: true, timeout: flags.due ? 14000 : 60000, env: { ...env, AEP_MAKES_CARDS: '1' } });
    try {
      return { code: ran.status ?? 1, output: JSON.parse(ran.stdout) };
    } catch {
      return flags.due ? { code: 0, output: { state: 'none' } } : stop(`the main checkout's own scripts made no cards: ${ran.stderr || 'they gave no answer'}`);
    }
  }
  if (flags.cards) {
    const cards = writeCards(where, cardsOf(where));
    if (!env.AEP_CARDS_TO) keep(hereIs({}, env).session, env, where.main, cards);
    return { code: 0, output: { cards, next: SEND, summary: `${cards.map(cardLine).join('\n')}\n${SEND}` } };
  }
  const here = hereIs(flags, env);
  const saved = here.app === 'Claude Projects' || !flags.due ? savedIn(here, env, where) : null;
  if (flags.due) {
    const own = due(where, saved, here, env);
    return { code: 0, output: own.state === 'none' && ['cards', 'changed'].includes(saved) ? elsewhere(where, here, env) ?? own : own };
  }
  const { text } = instructionsFor(where);
  return { code: 0, output: { text: `${text}\n`, characters: text.length, saved, summary: text } };
}

const cardLine = ({ name, stamp, file }) => `- ${file} (card ${name} ${stamp})`;
/** How a card reaches the project's conversation, whoever asked for it. */
const SEND = 'Send each file as it is, attached to a message to the project (in a Claude project\'s thread: SendUserFile, then the path it gives, attached to that message). Say in it: each replaces cards/<its name>.md among the project\'s shared files, and its line in the index: its stamp, and when it applies, from the card\'s second line. Where a project\'s card names another release of AEP than before, the cards of a release that no project\'s card names any more go, and so does the copy that attaching a card leaves outside cards/. Where no file can be attached, give its text whole in a code block.';

/** How long what was handed over is taken to have arrived, where nothing says that it did not: the human may leave it out on purpose. */
const HANDED_MS = 7 * 86400000;

// --- the cards a Claude project keeps of other folders -----------------------------------
//
// One project may keep cards of several folders, and a thread sees only its own. So the
// home remembers, for each project, whose cards it was given, and the threads of that
// project look at the others too, wherever they work.

/** The first release whose scripts write a folder's cards where another one asks for them. */
const LENDS = [5, 15];
/** How long a folder is taken to have the same card. */
const LOOK_MS = 6 * 3600000;

const keptFile = (env) => path.join(aepHome(env), 'cards.json');
const cardsAt = (where) => path.join(aepOf(where), 'scratch', 'cards');
function keptIn(env) {
  try {
    return JSON.parse(fs.readFileSync(keptFile(env), 'utf8')) ?? {};
  } catch {
    return {};
  }
}

/** Remembers that the project which started this session has a folder's cards, as they are now. Another session writing at once may win: the next turn there writes it again. */
function keep(session, env, dir, cards) {
  const id = projectOf(session, env);
  if (!id) return;
  const all = keptIn(env);
  const folder = slashed(dir);
  const now = { stamp: cards[0].stamp, release: releaseIn(path.join(dir, '.aep', 'protocol.md')) };
  const had = all[id]?.[folder];
  if (had?.stamp === now.stamp && had.release === now.release) return;
  save(env, { ...all, [id]: { ...all[id], [folder]: { ...now, at: Date.now() } } });
}
function save(env, all) {
  const file = keptFile(env);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.${process.pid}`, `${JSON.stringify(all, null, 1)}\n`, 'utf8');
  fs.renameSync(`${file}.${process.pid}`, file);
}

/** Another folder's cards, made by its own scripts and written to `to`, with nothing written there: `{ cards }`, or `{ why }` there are none. */
function borrowed(dir, to, env) {
  const scripts = path.join(dir, '.aep', 'scripts', 'aep.mjs');
  if (!fs.existsSync(scripts)) return { why: `${slashed(dir)} is no folder that runs AEP` };
  const release = releaseIn(path.join(dir, '.aep', 'protocol.md'));
  const [major, minor] = release.split('.').map(Number);
  if (!(major > LENDS[0] || (major === LENDS[0] && minor >= LENDS[1]))) return { why: `${slashed(dir)} runs AEP ${release}, whose scripts make cards only in their own folder. A thread there can send them, or this one once it runs ${LENDS.join('.')}` };
  const { AEP_MAKES_CARDS: _, ...rest } = env;
  const ran = spawnSync(process.execPath, [scripts, 'project', '--cards', '--json'], { cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 10000, env: { ...rest, AEP_CARDS_TO: to } });
  try {
    const { cards } = JSON.parse(ran.stdout);
    if (cards?.length) return { cards };
  } catch { /* said below */ }
  return { why: `${slashed(dir)} made no cards: ${ran.stderr || ran.stdout || 'it gave no answer'}` };
}

/** What to send of the one other folder that was looked at longest ago, where its card is no longer the one this project has; or null. */
function elsewhere(where, here, env) {
  const id = projectOf(here.session, env);
  const mine = (id && keptIn(env)[id]) || {};
  const own = slashed(where.main);
  const [dir, had] = Object.entries(mine).filter(([folder]) => folder !== own).sort(([, a], [, b]) => a.at - b.at)[0] ?? [];
  if (!dir || Date.now() - had.at < LOOK_MS) return null;
  const seen = (more) => {
    const today = keptIn(env);
    save(env, { ...today, [id]: { ...today[id], [dir]: { ...had, ...more, at: Date.now() } } });
  };
  // Noted first, so that a folder that cannot answer does not hold up every turn.
  seen({});
  const { cards } = borrowed(dir, cardsAt(where), env);
  if (!cards || cards[0].stamp === had.stamp) return null;
  const release = releaseIn(path.join(dir, '.aep', 'protocol.md'));
  const known = Object.entries(mine).some(([folder, { release: its }]) => its === release && folder !== dir);
  seen({ stamp: cards[0].stamp, release });
  const files = cards.filter(({ name }, at) => at === 0 || (!known && name.startsWith(`aep-${release}`))).map(cardLine).join('\n');
  return { state: 'cards', reason: `This Claude project keeps a card of ${dir}, which is not today's. Do this in one message of its own, with your report not told again:\n\n${files}\n\n${SEND}` };
}

/**
 * What a project's thread is asked as a turn of it ends: to hand over the instructions,
 * where the project has none that speak of cards or an older text of them, and each card its conversation does not
 * have as it is today. Every thread's every turn asks, so a file changed by hand is found
 * by the next one to end, in whatever app or session it was changed.
 */
function due(where, saved, here, env) {
  if (saved === null) return { state: 'none' };
  const file = path.join(where.main, ...where.aepRel.split('/'), 'scratch', 'runs', '.instructions.json');
  let last = {};
  try {
    last = JSON.parse(fs.readFileSync(file, 'utf8')) ?? {};
  } catch { /* never handed over */ }
  const start = startOf(here.session, env);
  const told = instructionsFor(where);
  const lately = Date.now() - last.told < HANDED_MS;
  // Whoever keeps older instructions has answered, so they are offered the new ones one time. A changed text goes
  // once too, and a second time where a thread that began later shows that it was lost, or left out on purpose.
  const instructions = { missing: !lately, older: !last.offered, changed: last.text !== told.stamp || (last.times < 2 && !lately && start.at > last.told) }[saved] ?? false;
  if (['missing', 'older'].includes(saved) && !instructions) return { state: 'none' };
  const all = cardsOf(where);
  keep(here.session, env, where.main, all);
  const names = /\bcards? \S+ [0-9a-f]{6}\b/i.test(start.words) || all.some((card) => namedIn(start.words, card).length);
  const cards = all.filter((card) => (instructions && saved !== 'changed') || lacks(card, last.cards?.[card.name], { ...start, names }));
  if (!cards.length && !instructions) return { state: 'none' };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({
    ...(instructions ? { told: Date.now(), offered: true, text: told.stamp, times: last.text === told.stamp ? (last.times ?? 1) + 1 : 1 } : { told: last.told, offered: last.offered, text: last.text, times: last.times }),
    cards: { ...last.cards, ...Object.fromEntries(cards.map(({ name, stamp }) => [name, { stamp, at: Date.now() }])) },
  })}\n`, 'utf8');
  const files = writeCards(where, cards).map(cardLine).join('\n');
  if (!instructions) return { state: 'cards', reason: `A card this Claude project keeps is not today's, and its conversation cannot read this folder. Do this in one message of its own, with your report not told again:\n\n${files}\n\n${SEND}` };
  const how = {
    missing: ['was not told of AEP yet', 'save its text as its project instructions, after any words that are there already'],
    older: ['has instructions from an older AEP', 'put its text in its project instructions in place of what AEP wrote there, and keep every word the human wrote themselves, as it is'],
    changed: ['has saved instructions that AEP would write otherwise today', `put its text in its project instructions in place of AEP's part there, from the line "AEP's part" to the line that ends it, or of what AEP wrote where no such lines stand; keep every word the human wrote themselves, as it is; and leave all of it where stamp ${told.stamp} is saved already`],
  }[saved];
  return { state: saved, reason: `This Claude project ${how[0]}, and its conversation cannot read this folder. Do this in one message of its own, with your report not told again: attach this file, or give its text whole in a code block where none can be attached, and ask the conversation to ${how[1]}.\n\n- ${writeInstructions(where, told)} (the project's instructions, stamp ${told.stamp})${files ? `\n\nWith it go its cards:\n\n${files}\n\n${SEND}` : ''}` };
}

/**
 * Whether the project's conversation lacks a card as it is today. What was sent to it since
 * this thread began is what it has. Before that, it is what it named as it started the
 * thread: a card sent earlier and still not named was lost, so it goes again. Where it named
 * no card at all, one goes once a week.
 */
function lacks(card, last, { words, at, names }) {
  if (last && names && !(last.at <= at)) return last.stamp !== card.stamp;
  if (namedIn(words, card).includes(card.stamp)) return false;
  return names || last?.stamp !== card.stamp || !(Date.now() - last.at < HANDED_MS);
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
