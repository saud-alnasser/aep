// Starts an effort's thread in the app this session runs in, moves a vision
// from one app to another, and prints what a Claude project is told.
//
//   node .aep/scripts/aep.mjs launch <effort> [--to <session>] [--environment <id>] [--app <app>] [--again] [--brief]
//   node .aep/scripts/aep.mjs take <vision> [--app <app>]
//   node .aep/scripts/aep.mjs project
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
import { sessionOf } from './contract.mjs';
import { claudeCommand, cleanEnv, readRun, readThread, sameRun, sessionAt, sessionsIn, writeRun, writeThread } from './runs.mjs';

/** The apps by the word `--app` takes. A project's threads look like any session of Claude's, so theirs is always said. */
const APPS = { ...Object.fromEntries(RUNTIMES.map(({ name, page }) => [page, name])), 'claude-projects': 'Claude Projects' };
const pageOf = (app) => Object.keys(APPS).find((page) => APPS[page] === app) ?? null;

const stop = (reason, extra = {}) => ({ code: 1, output: { stop: reason, ...extra, summary: `stopped: ${reason}` } });
const slashed = (dir) => dir.replace(/\\/g, '/');

/** One text of the launch template, by the word its fence carries, filled in. */
function textOf(kind, values) {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'launch.template.md');
  const found = new RegExp(`\`\`\`${kind}\\n([\\s\\S]*?)\\n\`\`\``).exec(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));
  return found[1].replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] ?? '');
}

/** This session: its app, and what stays the same for its thread. */
export function hereIs(flags = {}, env = process.env) {
  const runtime = detectRuntime(env);
  const app = flags.app ? APPS[flags.app] ?? null : runtime?.name ?? null;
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
  writeRun(scratch, vision.slug, { app: here.app, key: here.key, name, at: new Date().toISOString() });
  if (!here.session || !/^[\w-]+$/.test(here.session)) return;
  const file = path.join(aep, 'scratch', 'sessions', `${here.session}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ vision: vision.slug })}\n`, 'utf8');
}

const myName = (sessions, here, fallback) => sessions?.find((item) => item.sessionId === here.session)?.name ?? fallback;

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
  const known = readThread(at.scratch, effort.effort);
  // Asked for by the thread itself, which its app has already started.
  if (flags.brief) {
    const me = hereIs(flags, env);
    const other = known?.key && known.key !== me.key ? sessionAt(sessionsIn(env), null, { key: known.key }) : null;
    if (other && !flags.again) return stop(`${effort.effort} has a thread already, "${other.name}", and it is alive: change nothing, and end with that as your report. Only where the human wants it moved to you: --again`);
    const [, ...rest] = textOf('text', { ...values, report: textOf('alone', values) }).split('\n');
    const text = `You are the thread of ${effort.name}. Name yourself that where you can, and work in ${effort.surface}: enter it (in Claude Code, EnterWorktree with that path), and change nothing in ${main} itself.\n${rest.join('\n')}`;
    writeThread(at.scratch, effort.effort, { app: me.app, key: me.key, name: effort.name, at: new Date().toISOString() });
    return { code: 0, output: { effort: effort.effort, brief: true, text: `${text}\n`, summary: text } };
  }
  const here = hereIs(flags, env);
  if (flags.app && !here.app) return stop(`--app is one of ${Object.keys(APPS).join(', ')}`);
  const run = vision ? readRun(at.scratch, vision.slug) : null;
  if (run && !sameRun(run, flags.app ? here : { key: here.key })) {
    return stop(`${vision.slug} is run from ${run.app}${run.name ? `, in "${run.name}"` : ''}, since ${new Date(run.at).toLocaleString()}. Start its efforts there, or run it from here: aep take ${vision.slug}`, { run });
  }
  const app = flags.app ? here.app : run?.app ?? here.app;
  const sessions = sessionsIn(env);
  const live = sessionAt(sessions, effort.surface, { except: here.session, key: known?.key });
  const its = live?.name ?? known?.name ?? effort.name;
  if (live?.status === 'busy') {
    return { code: 0, output: { effort: effort.effort, state: 'working', thread: live.name ?? null, app: known?.app ?? null, summary: `"${its}" is working on ${effort.effort} now, so nothing was started. Send it a message where it needs one` } };
  }
  if (!flags.again && (live || (known && known.app === 'Claude Code' && sessions === null))) {
    return { code: 0, output: {
      effort: effort.effort, state: 'there', thread: its, app: known?.app ?? null,
      summary: `"${its}" has ${effort.effort} and is idle, so nothing was started: send it "carry on"${known?.app && known.app !== app ? `, or, where the human moves the work out of ${known.app}, tell it first: "${handedOver(effort, app)}", then launch with --again` : '. Where it cannot go on, launch with --again'}`,
    } };
  }
  if (vision && !run) takeRun(at, vision, { ...here, app }, myName(sessions, here, vision.name));
  const model = route(root, { positional: [effort.effort], flags: { log: true } });
  const to = typeof flags.to === 'string' ? flags.to : app === 'T3 Code' ? here.key : myName(sessions, here, vision?.name ?? null);
  const how = !vision || !to || !['T3 Code', 'Claude Code'].includes(app) ? 'alone' : pageOf(app);
  if (how === 't3code' && typeof flags.environment !== 'string') return stop('in T3 Code the report needs this thread\'s environment: --environment <environmentId, from t3_environment_read>');
  const message = textOf('text', { ...values, report: textOf(how, { ...values, to, environment: flags.environment }) });
  const base = { effort: effort.effort, name: effort.name, app, surface: effort.surface, branch: effort.branch, model: model.model?.id ?? null, level: model.level };
  const keep = (extra = {}) => writeThread(at.scratch, effort.effort, { app, key: null, name: effort.name, at: new Date().toISOString(), ...extra });
  if (app === 'T3 Code') {
    keep();
    return { code: 0, output: {
      ...base, state: 'to start',
      t3_thread_launch: {
        title: effort.name, workspaceStrategy: { type: 'existing_worktree', worktreePath: effort.surface, branch: effort.branch },
        modelSelection: { model: base.model, options: { effort: model.level } }, message,
        ...(vision ? { delegatedFrom: { environmentId: flags.environment, threadId: here.key, title: vision.name } } : {}),
      },
      summary: `give t3_thread_launch what stands under its name here, with your own instanceId in modelSelection${known ? `. It was given once before, ${new Date(known.at).toLocaleString()}: look for "${effort.name}" in the thread list first` : ''}`,
    } };
  }
  if (app === 'Claude Projects') {
    keep();
    const line = textOf('start', values);
    return { code: 0, output: { ...base, state: 'to start', line, summary: `end your report with this line, as it stands, and the project's own conversation starts the thread: ${line}` } };
  }
  if (app !== 'Claude Code') {
    return { code: 0, output: { ...base, state: 'to start', message, summary: 'AEP starts no thread in this app: start one yourself in that folder with this message, or run the effort here, through skills/effort' } };
  }
  // One that ended or was stopped by a restart goes on with all it knew.
  const kept = !flags.again && known?.app === 'Claude Code' && known.key ? (sessions ?? []).find((item) => item.id === known.key || item.sessionId === known.key) : null;
  const [program, ...first] = claudeCommand(env);
  const words = kept?.sessionId
    ? [...first, '--bg', '--resume', kept.sessionId, `Carry on with ${effort.effort} at the first check that is open. ${textOf(how, { ...values, to })}`]
    : [...first, '--bg', '--name', effort.name, ...(base.model ? ['--model', base.model] : []), '--effort', model.level, message];
  const started = spawnSync(program, words, { cwd: effort.surface, encoding: 'utf8', timeout: 90000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: cleanEnv(env) });
  const said = `${started.stdout ?? ''}${started.stderr ?? ''}`.trim();
  const id = /backgrounded\s+\S+\s+([0-9a-f]{6,})/.exec(said)?.[1] ?? null;
  if (started.status !== 0 || !id) return stop(`claude --bg did not start it: ${started.error?.message ?? (said.split(/\r?\n/).slice(-3).join(' ') || `exit ${started.status}`)}`, { message });
  keep({ key: id });
  return { code: 0, output: {
    ...base, state: kept ? 'resumed' : 'started', id,
    summary: kept ? `"${effort.name}" (${id}) carries on where it was` : `started "${effort.name}" (${id}) at ${model.level}${base.model ? ` on ${base.model}` : ''}`,
    next: `so that you are told when it stops: SendMessage to "${effort.name}" with notify_when_idle and no message. claude logs ${id} shows what it says, claude attach ${id} opens it`,
  } };
}

const handedOver = (effort, app) => `${effort.effort} is carried on in ${app ?? 'another app'} from now on: stop, end any watch on its pull request, and change nothing more`;

function take(root, { flags, positional: [wanted] }, env) {
  const at = place(root);
  const vision = wanted ? pick(at.board.visions, wanted, 'slug') : null;
  if (!vision) return stop(`usage: aep take <vision>. Open here: ${at.board.visions.map((item) => item.slug).join(', ') || 'none'}`);
  const here = hereIs(flags, env);
  if (!here.app) return stop(`AEP does not know this app: say it with --app ${Object.keys(APPS).join(' | ')}`);
  if (!here.key) return stop(`this session has no id AEP can keep: set AEP_SESSION to one that stays the same`);
  const was = readRun(at.scratch, vision.slug);
  const sessions = sessionsIn(env);
  const name = myName(sessions, here, vision.name);
  const again = was && was.key === here.key && was.app === here.app;
  takeRun(at, vision, here, name);
  const moved = was && !again;
  const threads = at.board.efforts.filter((effort) => effort.vision === vision.slug).map((effort) => {
    const known = readThread(at.scratch, effort.effort);
    const live = sessionAt(sessions, effort.surface, { except: here.session, key: known?.key });
    return { effort: effort.effort, thread: live?.name ?? known?.name ?? null, app: known?.app ?? null, state: live ? live.status ?? 'alive' : known ? 'not seen alive' : 'none known' };
  });
  const tell = !moved ? [] : [
    { to: was.name, app: was.app, message: `${vision.slug} is run from ${here.app} now, in "${name}". End its heartbeat's timer, start and merge nothing more for it, and say so to the human if they write here.` },
    ...threads.filter((item) => ['busy', 'idle', 'alive'].includes(item.state)).map((item) => ({ to: item.thread, app: item.app, message: `${vision.slug} is run from ${here.app} now. Go on with your work as it is; send every report and every "needs:" to "${name}" with SendMessage from now on.` })),
  ];
  return { code: 0, output: {
    vision: vision.slug, app: here.app, page: `skills/vision/${pageOf(here.app)}.md`, was: moved ? was : null, already: Boolean(again), threads, tell,
    summary: again ? `${vision.slug} is already run from here, in ${here.app}` : `${vision.slug} is run from here now, in ${here.app}${moved ? `; until now it was run from ${was.app}${was.name ? `, in "${was.name}"` : ''}` : ''}`,
    next: [
      tell.length ? 'send each message in tell, word for word, with SendMessage where the session is one of Claude\'s on this machine, else the way its app takes one' : null,
      threads.length ? 'efforts whose thread works or is idle go on where they are; launch only what has none' : null,
      `read ${`skills/vision/${pageOf(here.app)}.md`}, then carry on from the state`,
    ].filter(Boolean).join('; '),
  } };
}

function project(root) {
  const { where } = place(root);
  const text = textOf('project', { project: path.basename(where.main), main: slashed(where.main) });
  return { code: 0, output: { text: `${text}\n`, characters: text.length, summary: text } };
}

/** What a beat says where another session runs its vision, or null. */
export function runElsewhere(scratch, vision, env = process.env) {
  const run = readRun(scratch, vision);
  const here = { key: hereIs({}, env).key };
  if (sameRun(run, here)) return null;
  // In a project or in Claude Code a vision's session can come back under a new id.
  return `${vision} is run from ${run.app}${run.name ? `, in "${run.name}"` : ''}, since ${new Date(run.at).toLocaleString()}. Do nothing for it here: launch, wake and merge nothing, and end this timer. Where this is that thread, come back under a new id: aep take ${vision}, and beat again`;
}

export function run(root, args = { positional: [], flags: {} }, command = 'launch', env = process.env) {
  return { launch, take, project }[command](root, args, env);
}
