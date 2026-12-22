// One page for a chat, in the one look: `aep page`.
//
//   node .aep/scripts/aep.mjs page <kind> [<effort|vision>] --input <file|-> [--html] [--json]
//
// The agent gives the words, this gives the look: the colours, the key to them,
// the marks of what can be pressed, the bars, and every fact the repository
// already holds. So each kind looks the same every time and costs its words
// alone. `landed`, `needs`, `blocked` and `plan` take JSON and are drawn whole, as
// a page and as Markdown (`KINDS` lists their fields; text may hold `code` and
// **bold**). `explain` takes the HTML of a page's body, written to
// `skills/explain.md`, and only the look and the checks are added.
//
// The page is written to `.aep/scratch/pages/` of this checkout, one a kind,
// over the last one.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { boardFor, knownBase } from './aep.mjs';
import { mapOf } from './board.mjs';
import { inline } from './board-render.mjs';
import { scopeOf } from './catchup.mjs';
import { timeWords, workedOn } from './contract.mjs';
import { bar, chatPage, withWords, wordsIn } from './glass.mjs';
import { HEADINGS, amountBar, inMarkdown, nameOf, straysOf } from './style.mjs';

/** What each kind takes: `!` a field it needs, a list of the fields its items have, or the words a field may be. */
export const KINDS = {
  landed: { title: '', can: '!', before: '', after: '', note: '' },
  needs: { title: '', question: '!', options: { name: '!', get: '!', cost: '', more: '' }, recommend: '', why: '', meanwhile: '' },
  blocked: { title: '', cause: '!', tried: { what: '!', result: '!' }, out: '!', by: ['you', 'agent'], meanwhile: '' },
  plan: { title: '', goal: '!', steps: { name: '!', does: '!', see: '' }, cost: '', risk: '', question: '' },
};
/** The most steps a person presses through, and the most ideas one explanation holds. */
const MOST = 7;

const plain = (value) => value && typeof value === 'object' && !Array.isArray(value);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What is wrong with what the agent gave, each thing named, so a typo never drops out unseen. */
export function inputProblems(kind, input, fields = KINDS[kind], where = '') {
  if (!plain(input)) return [`${where || 'the input'} is one JSON object with ${Object.keys(fields).join(', ')}`];
  const problems = Object.keys(input).filter((key) => !Object.hasOwn(fields, key)).map((key) => `${where}"${key}" is not one of ${Object.keys(fields).join(', ')}`);
  for (const [key, rule] of Object.entries(fields)) {
    const value = input[key];
    if (value === undefined) {
      if (rule === '!') problems.push(`${where}${key} is missing`);
    } else if (plain(rule)) {
      if (!Array.isArray(value) || !value.length || value.length > MOST) problems.push(`${where}${key} is a list of 1 to ${MOST}`);
      else problems.push(...value.flatMap((item, at) => inputProblems(kind, item, rule, `${key}, item ${at + 1}: `)));
    } else if (typeof value !== 'string' || !value.trim()) problems.push(`${where}${key} is text`);
    else if (Array.isArray(rule) && !rule.includes(value)) problems.push(`${where}${key} is "${value}", one of: ${rule.join(', ')}`);
  }
  if (!where && kind === 'needs' && !problems.length && input.recommend && !(input.options ?? []).some((option) => option.name === input.recommend)) problems.push(`recommend is "${input.recommend}", which is no option's name`);
  return problems;
}

/** What is wrong with the body of an explanation: what would load or run something, or break the one look. */
export function bodyProblems(body) {
  const problems = [];
  const marks = (body.match(/<style[\s\S]*?<\/style>|<[^>]*>/g) ?? []).join('\n');
  const sections = [...body.matchAll(/<section\b[^>]*>([\s\S]*?)<\/section>/g)].map(([, inner]) => inner);
  if (/<(?:script|link|iframe|object|embed|base|meta|form)\b|\son\w+\s*=|javascript:|@import|url\(|(?:src|href)\s*=\s*(?!["']?#)/i.test(marks)) problems.push('it loads or runs something: a page here is HTML and SVG alone, with links only to its own parts');
  if (/<(?:html|head|body)\b/i.test(marks)) problems.push('give the body alone: <header>, then a <section> for each idea');
  if (/#[0-9a-f]{3,8}\b(?=[;"'\s)}])|\b(?:rgb|hsl|oklch|oklab|lab|lch)a?\(/i.test(marks.replace(/href="#[^"]*"/g, ''))) problems.push('it has a colour of its own: give an element the class of what it means (old, g, b, y, r, n), and var(--c) is that colour');
  if (!/<header>\s*<h1>[^<]+<\/h1>/.test(body)) problems.push('it opens with <header><h1>the name</h1><p>one line</p></header>');
  if (!sections.length || sections.length > MOST) problems.push(`it has ${plural(sections.length, 'idea')}: 1 to ${MOST}, each a <section>`);
  for (const [at, inner] of sections.entries()) {
    if (!/^\s*<h2>[\s\S]*?<\/h2>\s*<p>[\s\S]*?<\/p>\s*<p>[\s\S]*?<\/p>/.test(inner)) problems.push(`idea ${at + 1} starts with its <h2>, one <p> for what they notice, and one <p> that explains it`);
  }
  if ((body.match(/<steps>/g) ?? []).length !== (body.match(/<\/steps>/g) ?? []).length || /<steps>(?:(?!<step\b)[\s\S])*?<\/steps>/.test(body)) problems.push('a <steps> holds a <step name=""> for each button, and is closed');
  if (/<(?:script|input|menu)\b/.test(marks)) problems.push('buttons come from <steps>, which makes them itself');
  const strays = straysOf(body);
  if (strays.length) problems.push(`an emoji only opens a heading: ${strays[0].slice(0, 80)}`);
  return problems;
}

// --- the four kinds ------------------------------------------------------------------------

const callout = (kind, lines) => [`> [!${kind}]`, ...lines.map((line) => (line ? `> ${line}` : '>'))];
const cell = (text) => String(text ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
const section = (title, body) => `<section><h2>${title}</h2>${body}</section>`;
const badge = (tone, text) => `<u class="${tone}">${inline(text)}</u>`;
const card = (tone, head, text) => `<div class="s ${tone}"><b class="t">${head}</b><p>${inline(text)}</p></div>`;
const amount = (name, done, of) => `<p class="w"><span>${inline(name)}</span><small>${done} of ${of}</small></p>${bar(done, of, `${inline(name).replace(/<[^>]*>/g, '')}: ${done} of ${of}`, { most: 40 })}`;
const header = (tone, kind, title, line) => `<header class="s ${tone}"><h1>${HEADINGS[kind]} ${title}</h1>${line}</header>`;

/** Each kind drawn from what the agent gave and what the repository says: `{ title, body, markdown }`. */
export const DRAW = {
  landed(input, { title, checks = [], time = null, vision = null, unblocks = [] }) {
    const name = `Landed \u00b7 ${title}`;
    const compared = input.before && input.after;
    const done = checks.filter((check) => check.done).length;
    return {
      title: name,
      body: [
        header('g', 'landed', inline(name), `<p class="on">${inline(input.can)}</p>${vision ? `<div>${amount(`Landed in ${vision.title}`, vision.merged, vision.total)}</div>` : ''}`),
        ...(compared ? [section('What changed', `<div class="k">${card('old', 'Before', input.before)}${card('g', 'Now', input.after)}</div>`)] : []),
        ...(checks.length ? [section('How it was checked', `<div class="s n"><div>${amount('Checks', done, checks.length)}</div><details><summary>The ${plural(checks.length, 'check')}</summary>${checks.map((check) => `<p>${badge(check.done ? 'g' : 'n', check.done ? 'met' : 'open')}${inline(check.text)}</p>`).join('')}</details>${time ? `<p><small>Time</small> ${inline(time)}</p>` : ''}</div>`)] : []),
        ...(unblocks.length ? [section('What waited for it', `<div class="s n">${unblocks.map((item) => `<p>${badge(item.running ? 'b' : 'n', item.running ? 'running' : 'ready to start')}<b>${inline(item.title)}</b> ${inline(item.outcome ?? '')}</p>`).join('')}</div>`)] : []),
        ...(input.note ? [`<p>${inline(input.note)}</p>`] : []),
      ],
      markdown: [
        `### ${HEADINGS.landed} ${name}`, '', `**${input.can}**`, '',
        ...(vision ? [`${inMarkdown(amountBar(vision.merged, vision.total))} ${vision.merged} of ${vision.total} landed in ${vision.title}`, ''] : []),
        ...(compared ? ['| Before | Now |', '| --- | --- |', `| ${cell(input.before)} | ${cell(input.after)} |`, ''] : []),
        ...(checks.length ? [`${inMarkdown(amountBar(done, checks.length))} ${done} of ${plural(checks.length, 'check')} met`, ''] : []),
        ...(time ? [`- **Time:** ${time}`, ''] : []),
        ...unblocks.map((item) => `- **Unblocks:** ${item.title}, ${item.running ? 'running' : 'ready to start'}`), ...(unblocks.length ? [''] : []),
        ...(input.note ? [input.note] : []),
      ],
    };
  },
  needs(input, { title }) {
    const name = `Needs you${title ? ` \u00b7 ${title}` : ''}`;
    const options = input.options ?? [];
    const chosen = (option) => option.name === input.recommend;
    return {
      title: name,
      body: [
        header('y', 'needs', inline(name), `<p class="on"><b>${inline(input.question)}</b></p>`),
        ...(options.length ? [section('Your options', `<div class="k">${options.map((option, at) => `<div class="s ${chosen(option) ? 'y' : 'n'}"><h3>${at + 1}. ${inline(option.name)}</h3>${chosen(option) ? badge('y', 'I recommend') : ''}<p><small>You get</small> ${inline(option.get)}</p>${option.cost ? `<p><small>It costs</small> ${inline(option.cost)}</p>` : ''}${option.more ? `<details><summary>What happens then</summary><p>${inline(option.more)}</p></details>` : ''}</div>`).join('')}</div>${input.why ? `<p>${inline(input.why)}</p>` : ''}<footer>Answer with the number, or in your own words.</footer>`)] : []),
        ...(input.meanwhile ? [`<div class="call b"><b class="t">Meanwhile</b><p>${inline(input.meanwhile)}</p></div>`] : []),
      ],
      markdown: [
        `### ${HEADINGS.needs} ${name}`, '', ...callout('IMPORTANT', [input.question]), '',
        ...(options.length ? ['| | Option | You get | It costs |', '| --- | --- | --- | --- |', ...options.map((option, at) => `| ${at + 1} | ${chosen(option) ? `**${cell(option.name)} (I recommend)**` : cell(option.name)} | ${cell(option.get)} | ${cell(option.cost)} |`), ''] : []),
        ...(input.why ? [input.why, ''] : []),
        ...options.filter((option) => option.more).flatMap((option) => [`- **${option.name}:** ${option.more}`]), ...(options.some((option) => option.more) ? [''] : []),
        ...(input.meanwhile ? [`**Meanwhile:** ${input.meanwhile}`] : []),
      ],
    };
  },
  blocked(input, { title }) {
    const name = `Blocked${title ? ` \u00b7 ${title}` : ''}`;
    const yours = input.by !== 'agent';
    return {
      title: name,
      body: [
        header('r', 'blocked', inline(name), `<p class="on">${inline(input.cause)}</p>`),
        ...(input.tried ? [section('What was tried', `<div class="table"><table><tbody>${input.tried.map((item) => `<tr><th>${inline(item.what)}</th><td>${inline(item.result)}</td><td>${badge('r', 'didn\u2019t work')}</td></tr>`).join('')}</tbody></table></div>`)] : []),
        section('The way out', card(yours ? 'y' : 'b', yours ? 'Yours to do' : 'I do this next', input.out)),
        ...(input.meanwhile ? [`<div class="call b"><b class="t">Meanwhile</b><p>${inline(input.meanwhile)}</p></div>`] : []),
      ],
      markdown: [
        `### ${HEADINGS.blocked} ${name}`, '', ...callout('CAUTION', [input.cause]), '',
        ...(input.tried ? ['| Tried | What came of it |', '| --- | --- |', ...input.tried.map((item) => `| ${cell(item.what)} | ${cell(item.result)} |`), ''] : []),
        `**${yours ? 'The way out, yours to do' : 'The way out, which I do next'}:** ${input.out}`, '',
        ...(input.meanwhile ? [`**Meanwhile:** ${input.meanwhile}`] : []),
      ],
    };
  },
  plan(input, { title }) {
    const name = `Plan${title ? ` \u00b7 ${title}` : ''}`;
    const steps = input.steps ?? [];
    return {
      title: name,
      body: [
        header('y', 'plan', inline(name), `<p class="on">${inline(input.goal)}</p>`),
        ...(steps.length ? [section(`${plural(steps.length, 'step')}, in this order`, `<steps>${steps.map((step) => `<step class="b" name="${inline(step.name).replace(/<[^>]*>/g, '')}"><div class="k">${card('b', 'What I do', step.does)}${step.see ? card('g', 'What you see after it', step.see) : ''}</div></step>`).join('')}</steps>`)] : []),
        ...(input.cost || input.risk ? [`<div class="k">${input.cost ? card('n', 'What it costs', input.cost) : ''}${input.risk ? card('n', 'What could go wrong', input.risk) : ''}</div>`] : []),
        ...(input.question ? [`<div class="call y"><b class="t">Yours to decide</b><p>${inline(input.question)}</p></div>`] : []),
      ],
      markdown: [
        `## ${HEADINGS.plan} ${name}`, '', `**${input.goal}**`, '',
        ...(steps.length ? ['| | Step | What I do | What you see after it |', '| --- | --- | --- | --- |', ...steps.map((step, at) => `| ${at + 1} | **${cell(step.name)}** | ${cell(step.does)} | ${cell(step.see)} |`), ''] : []),
        ...(input.cost ? [`- **Costs:** ${input.cost}`] : []), ...(input.risk ? [`- **Could go wrong:** ${input.risk}`] : []), ...(input.cost || input.risk ? [''] : []),
        ...(input.question ? callout('IMPORTANT', [input.question]) : []),
      ],
    };
  },
};

/** One of the four kinds whole: its page, and the same in Markdown. */
export function reportPage(kind, input, facts = {}) {
  const { title, body, markdown } = DRAW[kind](input, facts);
  return { html: chatPage({ title: inline(title).replace(/<[^>]*>/g, ''), body: body.join('\n') }), markdown: markdown.join('\n').trim() };
}

// --- the command ---------------------------------------------------------------------------

function git(cwd, args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
  } catch {
    return '';
  }
}

/** Each box under a spec's `# Checks`, its wrapped lines joined: `{ done, text }`. */
export function checksIn(spec) {
  const part = /^# Checks[ \t]*$([\s\S]*?)(?=^# |(?![\s\S]))/m.exec(spec.replace(/\r\n/g, '\n'))?.[1] ?? '';
  return [...part.matchAll(/^- \[([ xX])\] (.+(?:\n {2,}\S.*)*)/gm)].map(([, mark, text]) => ({ done: mark !== ' ', text: text.replace(/\s*\n\s*/g, ' ') }));
}

/** What the repository says of `name`: its title, and for an effort its checks, how far its vision is, and what waited for it. */
function factsOf(top, root, name, kind) {
  const board = boardFor(top);
  const rel = path.relative(git(top, ['rev-parse', '--show-toplevel']).trim() || top, root).split(path.sep).join('/') || '.aep';
  const base = knownBase({ repo: board.repo });
  const open = board.efforts.map((effort) => effort.effort);
  const landed = (base ? git(board.repo, ['ls-tree', '--name-only', base, `${rel}/efforts/`]) : '').split(/\r?\n/).filter(Boolean).map((line) => path.posix.basename(line)).filter((effort) => !open.includes(effort));
  const scope = scopeOf(board, landed, name, top);
  if (!scope) return { stop: `no vision or effort is named ${name}. Here: ${[...board.visions.map((vision) => vision.slug), ...open].join(', ') || 'none'}` };
  if (scope.type === 'all') return { title: null };
  if (kind !== 'landed') return { title: scope.title };
  if (scope.type !== 'effort') return { stop: 'landed is about one effort: name it' };
  const here = board.efforts.find((effort) => effort.effort === scope.name);
  const file = `${rel}/efforts/${scope.name}/spec.md`;
  const at = here?.surface && path.join(here.surface, ...file.split('/'));
  const spec = at && fs.existsSync(at) ? fs.readFileSync(at, 'utf8') : git(board.repo, ['show', `${here?.branch ?? base}:${file}`]);
  const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(spec)?.[1] ?? '';
  const field = (name) => new RegExp(`^${name}:[ \\t]*(\\S.*)$`, 'm').exec(head)?.[1].replace(/^(["'])(.*)\1\s*$/, '$2').trim() ?? null;
  const facts = { title: here ? scope.title : nameOf({ effort: scope.name, title: field('title') }), checks: checksIn(spec), time: timeWords({ time: field('time'), took: field('took'), worked: workedOn(path.join(board.repo, ...rel.split('/')), scope.name) }), unblocks: [] };
  for (const vision of board.visions) {
    const rows = mapOf(vision, board.efforts, landed);
    const row = rows.find((item) => item.effort === scope.name);
    if (!row) continue;
    facts.vision = { title: vision.name.replace(/^Vision \S+ \u00b7 /, ''), total: rows.length, merged: rows.filter((item) => item.state === 'merged' || item === row).length };
    const mine = [row.slug, scope.name, scope.name.replace(/^\d+-/, ''), /^\d+/.exec(scope.name)?.[0]];
    facts.unblocks = rows.filter((item) => item.deps.some((dep) => mine.includes(dep)) && (item.state === 'flight' || item.state === 'ready' || (item.waitsOn?.length === 1 && mine.includes(item.waitsOn[0]))))
      .map((item) => ({ title: item.open?.name ?? nameOf({ effort: item.effort ?? item.slug }), running: item.state === 'flight', outcome: item.outcome }));
    break;
  }
  return facts;
}

export function run(root, args = { positional: [], flags: {} }) {
  const stop = (reason) => ({ code: 1, output: { stop: reason, summary: `stopped: ${reason}` } });
  const { flags, positional: [kind, name] } = args;
  const kinds = [...Object.keys(KINDS), 'explain'];
  if (!kinds.includes(kind)) return stop(`aep page <kind> --input <file|->, where kind is one of ${kinds.join(', ')}`);
  if (typeof flags.input !== 'string') return stop(kind === 'explain' ? 'give the page\'s body as HTML: --input <file|->' : `give ${Object.keys(KINDS[kind]).join(', ')} as JSON: --input <file|->`);
  let given;
  try {
    given = fs.readFileSync(flags.input === '-' ? 0 : path.resolve(flags.input), 'utf8').replace(/^\uFEFF/, '');
    if (kind !== 'explain') given = JSON.parse(given);
  } catch (error) {
    return stop(`--input could not be read${kind === 'explain' ? '' : ' as JSON'}: ${error.message}`);
  }
  const problems = kind === 'explain' ? bodyProblems(given) : inputProblems(kind, given);
  if (problems.length) return stop(`--input: ${problems.join('; ')}`);
  let html;
  let markdown = null;
  if (kind === 'explain') html = chatPage({ title: /<h1>([^<]+)<\/h1>/.exec(given)[1], body: given.trim(), key: 'top' });
  else {
    const facts = name || kind === 'landed' ? factsOf(path.dirname(root), root, name, kind) : {};
    if (facts.stop) return stop(facts.stop);
    if (kind === 'landed' && !facts.title) return stop('landed is about one effort: name it');
    ({ html, markdown } = reportPage(kind, given, { ...facts, ...(given.title ? { title: given.title } : {}) }));
  }
  const page = path.join(root, 'scratch', 'pages', `${kind}.html`);
  fs.mkdirSync(path.dirname(page), { recursive: true });
  fs.writeFileSync(page, withWords(html, markdown ?? wordsIn(given)), 'utf8');
  const steps = [
    `show: the page below where your runtime can show one${markdown ? ', else the Markdown above, copied line by line' : '; else write the same blocks in Markdown'}`,
    `page: ${page} (pass it by its path, unread; only where that is refused, print it with --html and pass the text)`,
  ];
  return {
    code: 0,
    output: {
      page, markdown, steps, summary: `the page is ${page}`,
      text: `${markdown ? `${markdown}\n\n` : ''}--- for you, not for the report ---\n${steps.join('\n')}\n${flags.html === true ? `\n--- the page ---\n${html}` : ''}`,
    },
  };
}
