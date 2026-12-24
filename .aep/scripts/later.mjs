// What is worth the human's attention later, and when it is: `aep later`.
//
//   later(aep, args)                          the command: keep a note, answer an offer, list both
//   offerDue(aep, { by, now })                the one question for the human in the report `by` writes now, or null
//   workDue(aep, { by, now, models })         the one piece of noted work for agents, or null
//   noticeUsers(aep, ask, { now })            how many use a public repository, asked at most once a month
//   laterLines(aep, by, { lock })             both, as lines for the agent
//
// Two kinds of note: a chore seen on the way, and work that was too hard for
// the models there were. Agents take both up by themselves, between other work.
// The human is asked for two things alone, once a project has real users:
// error logs, and weekly routines. Everything lies in the main
// checkout's `scratch/later/`, never in git: efforts side by side would
// conflict over one file, and the models are the human's own. A note is a file
// named by its words, so the same one given twice, or by two sessions at once, is one.
//
// Nothing here runs on a timer. A report that is written anyway raises one
// question at most, and an answer holds until what it was about has changed.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { modelRoster } from './contract.mjs';

const DAY = 24 * 60 * 60000;
/** As many chores as make a cleanup worth its own effort. */
export const CHORES = 5;
/** From one offer to the next, whatever they are about. */
const APART = 7 * DAY;
/** Until an offer nobody answered is raised once more. */
const AGAIN = 14 * DAY;
/** How often one is raised with no answer: then it rests until use has jumped. */
const TIMES = 2;
/** How long the report that raised an offer, written again, still carries it. */
const SAME = DAY;
/** How often the forge is asked who uses a project. */
const LOOK = 30 * DAY;
/** What counts as real use, by what was counted; `users` is what an agent or the human saw for themselves. */
export const REAL = { stars: 50, downloads: 1000, people: 5, users: 1 };
/** A major jump: this many times what there was when they were last asked, counted from `FROM` at least. */
const JUMP = 10;
const FROM = { ...REAL, users: 10 };
/** The weekly routines there are, by the word each is accepted with. */
const OFFERS = ['logs', 'routines'];
const WORK = ['retry', 'cleanup'];
export const ROUTINES = ['reviews', 'issues', 'errors', 'docs'];

const dirOf = (aep) => path.join(aep, 'scratch', 'later');
const readJson = (file) => {
  try {
    const said = JSON.parse(fs.readFileSync(file, 'utf8'));
    return said && typeof said === 'object' && !Array.isArray(said) ? said : null;
  } catch {
    return null;
  }
};
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.${process.pid}`, `${JSON.stringify(value, null, 1)}\n`, 'utf8');
  fs.renameSync(`${file}.${process.pid}`, file);
}
const offersFile = (aep) => path.join(dirOf(aep), 'offers.json');
const usersFile = (aep) => path.join(dirOf(aep), 'users.json');
const offersOf = (aep) => readJson(offersFile(aep)) ?? {};
const oneLine = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

/** A note's name: its first words, and a mark of all of them. */
function idOf(kind, what) {
  const plain = what.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return `${kind}-${plain.split(' ').slice(0, 6).join('-').slice(0, 48)}-${crypto.createHash('sha256').update(plain).digest('hex').slice(0, 4)}`;
}

/** Every note, oldest first: `{ id, kind, what, at }`, a hard one with `tried` and the models `knew`. */
export function notesIn(aep) {
  const dir = dirOf(aep);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => /^(?:chore|hard)-.*\.json$/.test(name)) : [];
  return files.map((name) => ({ ...readJson(path.join(dir, name)), id: name.slice(0, -5) })).filter((note) => note.what && ['chore', 'hard'].includes(note.kind)).sort((a, b) => (a.at < b.at ? -1 : 1));
}

/** The models of the human's roster that a hard problem would go to. */
export const strongModels = () => modelRoster().entries.filter((entry) => [entry.tier, ...entry.tiers].some((tier) => ['strong', 'frontier'].includes(tier))).map((entry) => entry.id);

const newTo = (note, models) => (note.knew?.length ? models.filter((id) => !note.knew.includes(id)) : []);
const countsOf = (aep) => readJson(usersFile(aep))?.counts ?? {};
const realUsers = (counts) => Object.keys(REAL).some((key) => (counts[key] ?? 0) >= REAL[key]);
const WORDS = { stars: 'stars', downloads: 'downloads', people: 'people who wrote issues or pull requests', users: 'users' };
const usersWords = (counts) => Object.keys(REAL).filter((key) => (counts[key] ?? 0) >= REAL[key]).map((key) => `${counts[key]} ${WORDS[key]}`).join(', ');

const jumped = (counts, before) => Object.keys(FROM).some((key) => (counts[key] ?? 0) >= JUMP * Math.max(before?.[key] ?? 0, FROM[key]));

/** What only the human can say yes to, each once there are real users: `{ offer, about, ask, then }`. */
function offersOpen(aep) {
  const offers = offersOf(aep);
  const counts = countsOf(aep);
  if (!realUsers(counts)) return [];
  const seen = usersWords(counts);
  const before = offers.routines?.basis;
  return [
    ...(offers.logs?.answer ? [] : [{
      offer: 'logs', about: counts, ask: `This has real users now (${seen}). Connect its error logs, so that agents see what breaks for them?`,
      then: 'where agents can read its error logs already, answer yes yourself and ask nothing',
    }]),
    ...(before && !jumped(counts, before) ? [] : [{
      offer: 'routines', about: counts, ask: `${before ? 'Its use has jumped' : 'This has real users now'} (${seen}). Set up a weekly routine for it?`,
      then: 'name the one or two that fit, where each runs, what it uses and what it does in public: skills/effort/routines',
    }]),
  ];
}

/** What agents take up by themselves, between other work: `{ work, about, say }`. */
function workOpen(aep, { models }) {
  const notes = notesIn(aep);
  const again = notes.filter((note) => note.kind === 'hard' && newTo(note, models).length);
  const chores = notes.filter((note) => note.kind === 'chore');
  return [
    ...(again.length ? [{
      work: 'retry', about: again.map(({ id, what }) => ({ id, what })),
      say: `the roster names a stronger model that ${again.length === 1 ? 'one hard problem has' : `${again.length} hard problems have`} not met: ${again.map((note) => note.id).join(', ')}. Give each one limited try when nothing ready waits (aep later try <note>, then skills/effort/later)`,
    }] : []),
    ...(chores.length >= CHORES ? [{
      work: 'cleanup', about: chores.map(({ id, what }) => ({ id, what })),
      say: `${chores.length} chores are noted (aep later). Do them as one small effort when nothing ready waits; do not ask the human`,
    }] : []),
  ];
}

/** The first of `open` to raise in what `by` writes now, marked as raised: none within `APART` of the last, none twice within `again`. */
function raise(aep, open, { by, now, again, key }) {
  if (!open.length) return null;
  const offers = offersOf(aep);
  const askedAt = (name) => Date.parse(offers[name]?.asked?.at ?? '') || 0;
  const mine = open.find((item) => offers[item[key]]?.asked?.by === by && now - askedAt(item[key]) < SAME);
  if (mine) return mine;
  const kinds = key === 'offer' ? OFFERS : WORK;
  if (kinds.some((name) => now - askedAt(name) < APART)) return null;
  // How often this one was raised with no answer, counted anew once use has jumped since.
  const times = (item) => (key === 'offer' && !jumped(item.about, offers[item.offer]?.asked?.of) ? offers[item.offer]?.asked?.times ?? 0 : 0);
  const next = open.find((item) => now - askedAt(item[key]) >= again && times(item) < TIMES);
  if (next) writeJson(offersFile(aep), { ...offers, [next[key]]: { ...offers[next[key]], asked: { at: new Date(now).toISOString(), by, ...(key === 'offer' ? { times: times(next) + 1, of: next.about } : {}) } } });
  return next ?? null;
}

/**
 * The one question for the human in the report `by` writes now, or null: none
 * within a week of the last, and one with no answer once more after two weeks,
 * then not until use has jumped.
 * The same report written again within a day carries the same one.
 */
export const offerDue = (aep, { by, now = Date.now() }) => raise(aep, offersOpen(aep), { by, now, again: AGAIN, key: 'offer' });
/** The one piece of noted work an agent may take up now, or null: told once a week at most, so two threads do not both start it. */
export const workDue = (aep, { by, now = Date.now(), models = strongModels() }) => raise(aep, workOpen(aep, { models }), { by, now, again: APART, key: 'work' });

/** What is due in the report `by` writes now, as lines for the agent. It is an extra: where it cannot be read or kept, the report goes out without it. `lock` keeps two threads from raising the same one. */
export function laterLines(aep, by, { now = Date.now(), lock = (act) => act() } = {}) {
  try {
    return lock(() => dueLines(aep, by, now));
  } catch {
    return [];
  }
}

function dueLines(aep, by, now) {
  const offer = offerDue(aep, { by, now });
  const work = workDue(aep, { by, now });
  return [
    ...(work ? [`for later: ${work.say}`] : []),
    ...(offer ? [`offer: ask the human once, last in the report, with what you recommend: "${offer.ask}" (${offer.then}). Keep their answer as skills/effort/later says`] : []),
  ];
}

/** Whether the signed-in account looks after `repo`: in a fork's clone, `gh` answers for the project it was forked from. */
export const theirs = (repo) => ['ADMIN', 'MAINTAIN', 'WRITE'].includes(repo?.viewerPermission);

/**
 * Counts who uses a public repository, through `ask(args)`, which gives `gh`'s
 * answer as text or null. Asked at most once a month, and whatever fails is
 * left as it was: a landing never waits on this for long, nor fails by it.
 */
export function noticeUsers(aep, ask, { now = Date.now(), lock = (act) => act() } = {}) {
  const kept = readJson(usersFile(aep)) ?? {};
  if (now - (Date.parse(kept.looked ?? '') || 0) < LOOK) return;
  const parsed = (text) => {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  };
  const repo = parsed(ask(['repo', 'view', '--json', 'nameWithOwner,isPrivate,stargazerCount,owner,viewerPermission']));
  const found = {};
  if (repo?.nameWithOwner && repo.isPrivate === false && theirs(repo)) {
    if (Number.isInteger(repo.stargazerCount)) found.stars = repo.stargazerCount;
    const assets = parsed(ask(['api', `repos/${repo.nameWithOwner}/releases?per_page=100`, '--jq', '[.[].assets[].download_count] | add // 0']));
    if (Number.isInteger(assets)) found.downloads = assets;
    const lists = ['issue', 'pr'].map((kind) => parsed(ask([kind, 'list', '--state', 'all', '--limit', '200', '--json', 'author'])));
    const people = new Set(lists.flatMap((list) => (Array.isArray(list) ? list : [])).filter(({ author }) => author?.login && !author.is_bot && author.login !== repo.owner?.login).map(({ author }) => author.login));
    if (lists.some(Array.isArray)) found.people = people.size;
  }
  // Read again: the forge took its time, and someone may have said how many there are meanwhile.
  lock(() => {
    const latest = readJson(usersFile(aep)) ?? {};
    writeJson(usersFile(aep), { ...latest, counts: { ...latest.counts, ...found }, looked: new Date(now).toISOString() });
  });
}

const runningOf = (offers) => offers.routines?.running ?? {};
/** Whether the human accepted the weekly routine `name`, and has not ended it. */
export const accepted = (aep, name) => Object.hasOwn(runningOf(offersOf(aep)), name);

const USAGE = 'usage: aep later [chore "<what, and where>" | hard "<what>" --tried "<what was tried, and why it failed>" | users <how many> --from "<where you saw it>" | yes logs | yes routines --which <routine>,... --said "<their own words>" | no <logs|routines> [--which <routine to end>,...] | try <note> | done <note>]';

/** `aep later`. Returns the output, with `stop` where it was asked for something it cannot do. */
export function later(aep, { positional: [verb, ...rest], flags = {} }, { now = Date.now(), models = strongModels() } = {}) {
  const at = new Date(now).toISOString();
  const stop = (reason) => ({ stop: reason, summary: `stopped: ${reason}` });
  const what = oneLine(rest[0]);
  if (verb === undefined) {
    const notes = notesIn(aep);
    return {
      notes, users: countsOf(aep), answers: Object.fromEntries(Object.entries(offersOf(aep)).filter(([, item]) => item.answer).map(([name, item]) => [name, item.answer])), routines: runningOf(offersOf(aep)), to_ask: offersOpen(aep).map(({ offer, ask }) => ({ offer, ask })), to_do: workOpen(aep, { models }).map(({ work, say }) => ({ work, say })),
      summary: notes.length ? notes.map((note) => `${note.id}: ${note.what}`).join('. ') : 'nothing is noted for later',
    };
  }
  if (rest.length > 1) return stop(`put the words in one pair of quotes. ${USAGE}`);
  if (verb === 'chore' || verb === 'hard') {
    if (!what) return stop(USAGE);
    const tried = oneLine(flags.tried);
    if (verb === 'hard' && !tried) return stop('a hard one needs --tried "<what was tried, and why it failed>": the next try starts from it');
    const id = idOf(verb, what);
    const file = path.join(dirOf(aep), `${id}.json`);
    const before = readJson(file);
    const attempts = before?.tried ?? [];
    writeJson(file, {
      kind: verb, what: before?.what ?? what, at: before?.at ?? at,
      ...(verb === 'hard' ? { tried: attempts.some((item) => item.why === tried) ? attempts : [...attempts, { why: tried, at }], knew: [...new Set([...(before?.knew ?? []), ...models])] } : {}),
    });
    return { id, noted: true, already: Boolean(before), summary: `${before ? 'noted already' : 'noted for later'}: ${what}` };
  }
  if (verb === 'users') {
    const count = Number(what);
    const from = oneLine(flags.from);
    if (!/^\d+$/.test(what) || !from) return stop('users needs how many there are, and --from "<where you saw it>"');
    const kept = readJson(usersFile(aep)) ?? {};
    writeJson(usersFile(aep), { ...kept, counts: { ...kept.counts, users: count }, from });
    return { users: count, summary: `${count} users, as ${from} says` };
  }
  if (verb === 'yes' || verb === 'no') {
    if (!OFFERS.includes(what)) return stop(`${verb} to which: ${OFFERS.join(' or ')}`);
    const which = oneLine(flags.which).split(',').map((name) => name.trim()).filter(Boolean);
    const strange = which.filter((name) => !ROUTINES.includes(name));
    if (strange.length || (what === 'routines' && verb === 'yes' && !which.length)) return stop(`${verb} to which routines: --which ${ROUTINES.join(',')}${strange.length ? `; ${strange.join(', ')} is none` : ''}`);
    if (what === 'logs' && which.length) return stop('--which goes with routines');
    const said = oneLine(flags.said);
    if (what === 'routines' && verb === 'yes' && !said) return stop('a routine runs only on the human\'s own yes: --said "<their words>". Where they have not said it, ask them');
    const offers = offersOf(aep);
    const running = { ...runningOf(offers) };
    if (what === 'routines' && verb === 'no' && which.length) {
      // Ending some is no answer to an offer: the others go on, and so does the count to the next one.
      for (const name of which) delete running[name];
      writeJson(offersFile(aep), { ...offers, routines: { ...offers.routines, running } });
      return { offer: what, ended: which, running: Object.keys(running), summary: `ended: ${which.join(', ')}. ${Object.keys(running).length ? `still accepted: ${Object.keys(running).join(', ')}` : 'none is left'}` };
    }
    // A yes adds to what runs, and a no to a new offer leaves it running.
    if (verb === 'yes') for (const name of which) running[name] = { at, said };
    // The next time they are asked about routines is measured from the users there are now.
    const basis = what === 'routines' ? countsOf(aep) : null;
    const { asked } = offers[what] ?? {};
    writeJson(offersFile(aep), { ...offers, [what]: { ...offers[what], ...(asked ? { asked: { ...asked, times: 0 } } : {}), ...(basis ? { basis, running } : {}), answer: { said: verb, at } } });
    const on = basis ? Object.keys(running) : [];
    return { offer: what, answer: verb, ...(basis ? { running: on } : {}), summary: `${verb} to ${what}, kept${on.length ? `. accepted and running: ${on.join(', ')}` : ''}` };
  }
  if (verb === 'done' || verb === 'try') {
    const found = notesIn(aep).filter((note) => note.id === what);
    const near = found.length ? found : notesIn(aep).filter((note) => what && note.id.startsWith(what));
    if (near.length !== 1) return stop(near.length ? `${what} could be ${near.map((note) => note.id).join(' or ')}` : `no note is named ${what || 'nothing'}: aep later lists them`);
    const { id, ...note } = near[0];
    const file = path.join(dirOf(aep), `${id}.json`);
    if (verb === 'try') {
      if (note.kind !== 'hard') return stop(`${id} is a chore: do it, then aep later done ${id}`);
      // The try is spent as it starts, so a second thread, or a crash, never makes it two.
      if (!newTo(note, models).length) return stop(`${id} was tried with every strong model the roster names: it waits for a newer one, or for the human to ask`);
      writeJson(file, { ...note, knew: [...new Set([...note.knew, ...models])] });
      return { id, what: note.what, tried: note.tried, summary: `one limited try of: ${note.what}. It failed before: ${note.tried.map((item) => item.why).join('; ')}` };
    }
    fs.rmSync(file, { force: true });
    return { id: near[0].id, done: true, summary: `off the list: ${near[0].what}` };
  }
  return stop(USAGE);
}
