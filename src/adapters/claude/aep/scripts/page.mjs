// One page for a chat, in the one look: `aep page`.
//
//   node .aep/scripts/aep.mjs page <kind> [<effort|vision>] --input <file|-> [--html] [--json]
//
// The agent gives the words and names the sketches (`sketches.mjs`), this gives
// the look: the colours, the bars, the drawings, and every fact the repository
// already holds. So each kind looks the same every time and costs its words
// alone. `landed`, `needs`, `blocked`, `plan` and `version` take JSON and are drawn whole, as
// a page and as Markdown (`KINDS` lists their fields; text may hold `code` and
// **bold**). `explain` takes the HTML of a page's body, written to
// `skills/explain.md`, and only the look and the checks are added. `version` without
// `--input` says which version is the latest and what they have not seen of it.
//
// The page is written to `.aep/scratch/pages/` of this checkout, one a kind,
// over the last one.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { boardFor, copyLatest, endCopy, detectRuntime, knownBase, latestCopy, locate } from './aep.mjs';
import { mapOf } from './board.mjs';
import { inline } from './board-render.mjs';
import { scopeOf } from './catchup.mjs';
import { measuresOf, parseFrontmatterBlock, settingsOf, timeWords, workedOn } from './contract.mjs';
import { bar, chatPage, laidOut, withWords, wordsIn } from './glass.mjs';
import { howToShow, opensAlone, writtenPage } from './look.mjs';
import { keepShown, versionOf } from './shown.mjs';
import { SKETCHES, draw, flow } from './sketches.mjs';
import { HEADINGS, amountBar, inMarkdown, nameOf, straysOf } from './style.mjs';

/**
 * What each kind takes: `!` a field it needs, a list of the fields its items have,
 * the words a field may be, `sketch` the name of one, or `sketches` a row of up to
 * five, each `"phone: You book"`, with `!` first at the one where it breaks, and
 * `picture` a file of one.
 */
export const KINDS = {
  landed: { title: '', can: '!', before: '', beforeDrawn: 'sketches', after: '', afterDrawn: 'sketches', note: '' },
  needs: { title: '', question: '!', drawn: 'sketches', options: { name: '!', get: '!', cost: '', more: '', draw: 'sketch' }, recommend: '', why: '', meanwhile: '' },
  blocked: { title: '', cause: '!', drawn: 'sketches', tried: { what: '!', result: '!' }, out: '!', by: ['you', 'agent'], meanwhile: '' },
  plan: { title: '', goal: '!', drawn: 'sketches', steps: { name: '!', does: '!', see: '', draw: 'sketch' }, cost: '', risk: '', question: '' },
  version: { title: '', new: { name: '!', does: '!', picture: 'picture', before: 'picture', prints: '' }, start: '', faked: '', question: '' },
};
/** The most steps a plan has, and the most ideas one explanation holds. */
const MOST = 7;
/** The most sketches in a row: more is a second row, or a story. */
const ROW = 5;

/** One of a row as it was given, `"!key: The test key"`: `{ draw, label, broken }`, or null. */
function drawnOf(text) {
  const [, broken, draw, label] = /^(!?)([a-z]+):\s*(\S.*)$/s.exec(String(text).trim()) ?? [];
  return SKETCHES.includes(draw) ? { draw, label: label.trim(), broken: Boolean(broken) } : null;
}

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
    } else if (rule === 'sketch') {
      if (!SKETCHES.includes(value)) problems.push(`${where}${key} is "${value}", no sketch: ${SKETCHES.join(', ')}`);
    } else if (rule === 'picture') {
      if (typeof value !== 'string' || !/\.(?:png|jpe?g|webp|gif)$/i.test(value) || !fs.existsSync(value)) problems.push(`${where}${key} is "${value}", no picture there: a png, jpg, webp or gif file`);
    } else if (rule === 'sketches') {
      if (!Array.isArray(value) || !value.length || value.length > ROW) problems.push(`${where}${key} is a list of 1 to ${ROW}, each "phone: its words"`);
      else problems.push(...value.filter((item) => !drawnOf(item)).map((item) => `${where}${key} has "${item}", which is no "<sketch>: its words". The sketches: ${SKETCHES.join(', ')}`));
    } else if (plain(rule)) {
      if (!Array.isArray(value) || !value.length || value.length > MOST) problems.push(`${where}${key} is a list of 1 to ${MOST}`);
      else problems.push(...value.flatMap((item, at) => inputProblems(kind, item, rule, `${key}, item ${at + 1}: `)));
    } else if (typeof value !== 'string' || !value.trim()) problems.push(`${where}${key} is text`);
    else if (Array.isArray(rule) && !rule.includes(value)) problems.push(`${where}${key} is "${value}", one of: ${rule.join(', ')}`);
  }
  if (!where && kind === 'needs' && !problems.length && input.recommend && !(input.options ?? []).some((option) => option.name === input.recommend)) problems.push(`recommend is "${input.recommend}", which is no option's name`);
  if (!where && kind === 'version' && !problems.length) {
    if (!input.new) problems.push('new is missing: what they can do now that they could not, each with a name and what it does');
    else if (!input.new.some((item) => item.picture || item.prints)) problems.push('nothing here is seen: give a picture of it running, or what it prints, for one of new at least');
    for (const item of input.new ?? []) if (item.before && !item.picture) problems.push(`new, ${item.name}: before needs picture, how it looks now`);
  }
  if (!where && kind === 'landed' && !problems.length) {
    if (!input.before !== !input.after) problems.push(`${input.before ? 'after' : 'before'} is missing: the two are shown side by side`);
    for (const [drawn, words] of [['beforeDrawn', 'before'], ['afterDrawn', 'after']]) if (input[drawn] && !input[words]) problems.push(`${drawn} needs ${words}, its words`);
  }
  return problems;
}

/** Every tag of a body, its quoted values whole, so a `>` in one never ends it early: `{ name, attrs }`. */
const TAG = /<([a-z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi;
const ATTRIBUTES = /^(?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"<]*"|'[^'<]*'|[^\s"'=<>`]+))?)*\s*\/?$/;
const tagsOf = (body) => [...body.matchAll(TAG)].map(([, name, rest]) => ({
  name: name.toLowerCase(),
  attrs: [...rest.matchAll(/([^\s"'=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map(([, key, a, b, c]) => [key.toLowerCase(), a ?? b ?? c ?? '']),
}));
/** What a body may be made of: words, tables, lists and SVG. Anything else could load or run something. */
const TAGS = new Set('a b br code dd defs details div dl draw dt ellipse em footer g h1 h2 h3 h4 header hr i kbd li line lineargradient marker mask ol p path pattern polygon polyline pre rect circle s section small span stop step steps strong style sub summary sup svg table tbody td text th thead title tr tspan u ul use clippath'.split(' '));
/** What would bring something in from outside the page, in a style or an attribute; `url(#x)` is its own part. A letter written as `&#114;` could spell any of it. */
const LOADS = /&(?:#|[a-z])|@import|image-set\(|\b(?:src|image)\(|url\((?!\s*["']?#)|expression\(|javascript:|https?:|\\/i;
const COLOUR = /#[0-9a-f]{3,8}\b(?!["']?\))|\b(?:rgb|hsl|hwb|oklch|oklab|lab|lch|color)a?\(/i;
const OWN_PAINT = /^(?:none|currentcolor|inherit|var\(--[\w-]+\)|url\(#[\w-]+\))$/i;

/** What is wrong with the body of an explanation: what would load or run something, or break the one look. */
export function bodyProblems(body) {
  const problems = [];
  const tags = tagsOf(body);
  // A tag passes only in the one form a browser and this read alike: a quote or a < anywhere else could hide an attribute.
  const odd = [...body.matchAll(TAG)].find(([, , rest]) => !ATTRIBUTES.test(rest));
  if (odd) problems.push(`a tag is not written plainly, name="value" after a space, with a < as &lt;: ${odd[0].slice(0, 60)}`);
  if (/<[a-z]/i.test(body.replace(TAG, ''))) problems.push('a tag is not closed');
  const styles = [...body.matchAll(/<style\b[^>]*>([\s\S]*?)(?:<\/style\s*>|$)/gi)].map(([, css]) => css);
  const strange = tags.find(({ name }) => !TAGS.has(name) && !['html', 'head', 'body', 'input', 'menu'].includes(name));
  const loaded = tags.flatMap(({ name, attrs }) => attrs.filter(([key, value]) => /^on./.test(key) && key !== 'on' || ['src', 'srcset', 'poster', 'data', 'action', 'formaction', 'background', 'ping'].includes(key) || (/^(?:xlink:)?href$/.test(key) && !/^#/.test(value)) || LOADS.test(value.replace(/^#/, '')) && (key === 'style' || OWN_PAINT.test(value) === false && ['fill', 'stroke', 'mask', 'filter', 'clip-path', 'marker', 'marker-end', 'marker-mid', 'marker-start', 'cursor'].includes(key))).map(([key]) => `${name} ${key}`));
  const sections = [...body.matchAll(/<section\b[^>]*>([\s\S]*?)<\/section>/g)].map(([, inner]) => inner);
  if (strange || loaded.length || styles.some((css) => LOADS.test(css))) problems.push(`it loads or runs something${strange ? ` (<${strange.name}>)` : loaded.length ? ` (${loaded[0]})` : ''}: a page here is HTML and SVG alone, with links only to its own parts`);
  if (tags.some(({ name }) => ['html', 'head', 'body'].includes(name))) problems.push('give the body alone: <header>, then a <section> for each idea');
  if (styles.some((css) => COLOUR.test(css)) || tags.some(({ attrs }) => attrs.some(([key, value]) => (key === 'style' && COLOUR.test(value)) || (['fill', 'stroke', 'stop-color', 'color', 'bgcolor'].includes(key) && !OWN_PAINT.test(value))))) problems.push('it has a colour of its own: give an element the class of what it means (old, g, b, y, r, n), and var(--c) is that colour');
  // One idea alone is a small drawing beside words: it needs no page's name around it.
  const alone = sections.length === 1 && !/<h1\b/.test(body);
  if (!alone && !/<header(?: class="s[^"]*")?>\s*<h1>[^<]+<\/h1>/.test(body)) problems.push('it opens with <header>, its <h1> the name and its <p> one line');
  if (!sections.length || sections.length > MOST) problems.push(`it has ${plural(sections.length, 'idea')}: 1 to ${MOST}, each a <section>`);
  for (const [at, inner] of sections.entries()) {
    if (!(alone ? /^\s*<h2>[\s\S]*?<\/h2>\s*<p>/ : /^\s*<h2>[\s\S]*?<\/h2>\s*<p>[\s\S]*?<\/p>\s*<p>[\s\S]*?<\/p>/).test(inner)) problems.push(`idea ${at + 1} starts with its <h2>, one <p> for what they notice, and one <p> that explains it`);
  }
  if ((body.match(/<steps>/g) ?? []).length !== (body.match(/<\/steps>/g) ?? []).length || /<steps>(?:(?!<step\b)[\s\S])*?<\/steps>/.test(body) || tags.filter(({ name }) => name === 'step').length !== (body.match(/<step\b(?:[^>"']|"[^"]*"|'[^']*')*>\s*<b>[^<]+<\/b>/g) ?? []).length) problems.push('a <steps> holds a <step> for each step, opened by its name, <step><b>Build it</b>, and is closed');
  if (tags.some(({ name }) => ['input', 'menu'].includes(name))) problems.push('nothing here is pressed: lay each state out, as a <step> of a <steps> or a card');
  if ([...body.matchAll(/<details\b[^>]*>([\s\S]*?)<\/details>/g)].some(([, inner]) => !/<pre\b/.test(inner))) problems.push('a <details> folds only a long log, in a <pre>: say the rest in the open');
  const undrawn = tags.filter(({ name }) => name === 'draw').map(({ attrs }) => Object.fromEntries(attrs).is ?? '').find((name) => !SKETCHES.includes(name));
  if (undrawn !== undefined) problems.push(`<draw is="${undrawn}"> is no sketch: ${SKETCHES.join(', ')}`);
  const strays = straysOf(body);
  if (strays.length) problems.push(`an emoji only opens a heading: ${strays[0].slice(0, 80)}`);
  return problems;
}

// --- the five kinds ------------------------------------------------------------------------

const callout = (kind, lines) => [`> [!${kind}]`, ...lines.flatMap((text) => String(text ?? '').split(/\r?\n/)).map((line) => (line ? `> ${line}` : '>'))];
const cell = (text) => String(text ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
const section = (title, body) => `<section><h2>${title}</h2>${body}</section>`;
const badge = (tone, text) => `<u class="${tone}">${inline(text.charAt(0).toUpperCase() + text.slice(1))}</u>`;
const card = (tone, head, text, picture = '') => `<div class="s ${tone}"><b class="t">${head}</b>${picture}<p>${inline(text)}</p></div>`;
/** A row of sketches, each handed to the next: red where it breaks, and grey past that, where nothing arrives. The same in one line of words. */
const row = (given, tone) => {
  const drawn = (given ?? []).map(drawnOf);
  const broken = drawn.findIndex((one) => one.broken);
  return drawn.length ? flow(drawn.map(({ draw, label }, at) => ({ draw, label: inline(label), tone: broken < 0 || at < broken ? '' : at === broken ? 'r' : 'n off' })), tone) : '';
};
const rowWords = (given) => (given ? given.map(drawnOf).map(({ label, broken }) => (broken ? `**${label}** (it stops here)` : label)).join(' \u2192 ') : '');
/** Things one under another: its name, what is said of it, and its state at the right. */
const table = (rows) => `<div class="table"><table><tbody>${rows.map(([name, text, state]) => `<tr><th>${inline(name)}</th><td>${inline(text)}</td><td>${state}</td></tr>`).join('')}</tbody></table></div>`;
const amount = (name, done, of) => `<p class="w"><span>${inline(name)}</span><small><b>${done}</b> of ${of}</small></p>${bar(done, of, `${inline(name).replace(/<[^>]*>/g, '')}: ${done} of ${of}`, { most: 40 })}`;
/** A picture by its file, which the page's reader brings in: with / between its folders, the form each takes. */
const fileOf = (file) => path.resolve(file).split(path.sep).join('/');
const attr = (text) => String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** A page that opens by itself can read no file of this machine, so there a picture is in the page. */
const PICTURE_TYPES = { '.png': 'png', '.jpg': 'jpeg', '.jpeg': 'jpeg', '.gif': 'gif', '.webp': 'webp' };
const inPage = (file) => {
  const type = PICTURE_TYPES[path.extname(file).toLowerCase()];
  return type ? `data:image/${type};base64,${fs.readFileSync(file).toString('base64')}` : fileOf(file);
};
/** Every picture of a page, moved into it. */
export const picturesIn = (html, files) => files.reduce((page, file) => page.replaceAll(`src="${attr(fileOf(file))}"`, () => `src="${inPage(file)}"`), html);
const picture = (file, alt) => `<img src="${attr(fileOf(file))}" alt="${attr(alt)}" style="display:block;width:100%;height:auto;border-radius:8px">`;
const pictureWords = (file, alt) => `![${cell(alt).replace(/[[\]]/g, '')}](<${fileOf(file)}>)`;
/** What was printed, in a fence longer than any it holds. */
const fenced = (text) => {
  const fence = '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map(([run]) => run.length + 1)));
  return [fence, text, fence];
};
/** What each version is, said on its page, and what the work does while they try it. */
const VERSIONS = {
  prototype: { is: 'A rough version, to decide with. It is never merged.', asks: 'What did you like, and what not? Shall I change it, drop it, or build it for real?', then: 'It waits for you.' },
  effort: { is: 'This change so far, not merged yet.', asks: 'Is this what you had in mind?', then: 'The work goes on while you try it. Say what to change at any time.' },
  vision: { is: 'The latest version, with all that has landed.', asks: 'Is this still right?', then: 'The work goes on while you try it. What you say changes what comes next.' },
};
VERSIONS.project = VERSIONS.vision;
const header = (tone, kind, title, line) => `<header class="s ${tone}"><h1>${HEADINGS[kind]} ${title}</h1>${line}</header>`;

/** Each kind drawn from what the agent gave and what the repository says: `{ title, body, markdown }`. */
export const DRAW = {
  landed(input, { title, checks = [], measures = [], time = null, vision = null, unblocks = [] }) {
    const name = `Landed \u00b7 ${title}`;
    const compared = input.before && input.after;
    const done = checks.filter((check) => check.done).length;
    return {
      title: name,
      body: [
        header('g', 'landed', inline(name), `<p class="on">${inline(input.can)}</p>${vision ? `<div>${amount(`Landed in ${vision.title}`, vision.merged, vision.total)}</div>` : ''}`),
        ...(compared ? [section('What changed', `<div class="k">${card('old', 'Before', input.before, row(input.beforeDrawn, 'n'))}${card('g', 'Now', input.after, row(input.afterDrawn, 'g'))}</div>`)] : []),
        ...(checks.length ? [section('How it was checked', `<div class="s n"><div>${amount('Checks', done, checks.length)}</div><ul class="ticks">${checks.map((check) => `<li${check.done ? ' class="g"' : ''}>${inline(check.text)}${check.done ? '' : ' <small>not met</small>'}</li>`).join('')}</ul>${time ? `<p class="w"><span>Time</span><small>${inline(time)}</small></p>` : ''}</div>`)] : []),
        ...(measures.length ? [section('What was measured', table(measures.map((item) => [item.name, item.value, item.target ? badge(item.met === false ? 'y' : item.met ? 'g' : 'n', `${item.met === false ? 'missed' : item.met ? 'met' : 'target'}: ${item.kind} ${item.target}`) : ''])))] : []),
        ...(unblocks.length ? [section('What waited for it', table(unblocks.map((item) => [item.title, item.outcome ?? '', badge(item.running ? 'b' : 'n', item.running ? 'running' : 'ready to start')])))] : []),
        ...(input.note ? [`<p>${inline(input.note)}</p>`] : []),
      ],
      markdown: [
        `### ${HEADINGS.landed} ${name}`, '', `**${input.can}**`, '',
        ...(vision ? [`${inMarkdown(amountBar(vision.merged, vision.total))} ${vision.merged} of ${vision.total} landed in ${vision.title}`, ''] : []),
        ...(compared ? ['| Before | Now |', '| --- | --- |', `| ${cell(input.before)} | ${cell(input.after)} |`, ...(input.beforeDrawn || input.afterDrawn ? [`| ${cell(rowWords(input.beforeDrawn))} | ${cell(rowWords(input.afterDrawn))} |`] : []), ''] : []),
        ...(checks.length ? [`${inMarkdown(amountBar(done, checks.length))} ${done} of ${plural(checks.length, 'check')} met`, ''] : []),
        ...(measures.length ? [...measures.map((item) => `- **${item.name}:** ${item.value}${item.target ? `, ${item.met === false ? 'missed its target of ' : item.met ? 'met its target of ' : 'target '}${item.kind} ${item.target}` : ''}`), ''] : []),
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
        ...(input.drawn ? [row(input.drawn, 'y')] : []),
        ...(options.length ? [section('Your options', `<div class="k">${options.map((option, at) => `<div class="s ${chosen(option) ? 'y' : 'n'}">${draw(option.draw)}<h3><b class="no">${at + 1}</b>${inline(option.name)}</h3>${chosen(option) ? badge('y', 'I recommend') : ''}<p><small>You get</small> ${inline(option.get)}</p>${option.cost ? `<p><small>It costs</small> ${inline(option.cost)}</p>` : ''}${option.more ? `<p><small>Then</small> ${inline(option.more)}</p>` : ''}${chosen(option) && input.why ? `<p><small>Why this one</small> ${inline(input.why)}</p>` : ''}</div>`).join('')}</div><footer>Answer with the number, or in your own words.</footer>`)] : []),
        ...(input.why && !options.some(chosen) ? [`<p>${inline(input.why)}</p>`] : []),
        ...(input.meanwhile ? [`<div class="call b"><b class="t">Meanwhile</b><p>${inline(input.meanwhile)}</p></div>`] : []),
      ],
      markdown: [
        `### ${HEADINGS.needs} ${name}`, '', ...callout('IMPORTANT', [input.question]), '',
        ...(input.drawn ? [rowWords(input.drawn), ''] : []),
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
        ...(input.drawn ? [section('Where it stops', row(input.drawn, 'g'))] : []),
        ...(input.tried ? [section('What was tried', table(input.tried.map((item) => [item.what, item.result, badge('r', 'didn\u2019t work')])))] : []),
        section('The way out', card(yours ? 'y' : 'b', yours ? 'Yours to do' : 'I do this next', input.out)),
        ...(input.meanwhile ? [`<div class="call b"><b class="t">Meanwhile</b><p>${inline(input.meanwhile)}</p></div>`] : []),
      ],
      markdown: [
        `### ${HEADINGS.blocked} ${name}`, '', ...callout('CAUTION', [input.cause]), '',
        ...(input.drawn ? [rowWords(input.drawn), ''] : []),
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
        ...(input.drawn ? [section('How it will work', row(input.drawn, 'g'))] : []),
        ...(steps.length ? [section(`${plural(steps.length, 'step')}, in this order`, `<steps>${steps.map((step) => `<step class="b"><b>${inline(step.name).replace(/<[^>]*>/g, '')}</b>${draw(step.draw)}<p>${inline(step.does)}</p>${step.see ? `<p><b class="t g">Then you see</b> ${inline(step.see)}</p>` : ''}</step>`).join('')}</steps>`)] : []),
        ...(input.cost || input.risk ? [`<div class="k">${input.cost ? card('n', 'What it costs', input.cost) : ''}${input.risk ? card('n', 'What could go wrong', input.risk) : ''}</div>`] : []),
        ...(input.question ? [`<div class="call y"><b class="t">Yours to decide</b><p>${inline(input.question)}</p></div>`] : []),
      ],
      markdown: [
        `## ${HEADINGS.plan} ${name}`, '', `**${input.goal}**`, '',
        ...(input.drawn ? [rowWords(input.drawn), ''] : []),
        ...(steps.length ? ['| | Step | What I do | What you see after it |', '| --- | --- | --- | --- |', ...steps.map((step, at) => `| ${at + 1} | **${cell(step.name)}** | ${cell(step.does)} | ${cell(step.see)} |`), ''] : []),
        ...(input.cost ? [`- **Costs:** ${input.cost}`] : []), ...(input.risk ? [`- **Could go wrong:** ${input.risk}`] : []), ...(input.cost || input.risk ? [''] : []),
        ...(input.question ? callout('IMPORTANT', [input.question]) : []),
      ],
    };
  },
  version(input, { title, kind = 'project', short = '', at = '', landed = [], first = true, start = null, apart = false }) {
    const name = `Try it${title ? ` \u00b7 ${title}` : ''}`;
    const says = VERSIONS[kind];
    const how = input.start ?? start;
    const which = [short, at.slice(0, 16).replace('T', ' ')].filter(Boolean).join(', ');
    const since = first ? 'Landed so far' : 'Landed since you last saw it';
    const names = landed.map((effort) => nameOf({ effort }));
    const listed = names.length > MOST ? [...names.slice(0, MOST - 1), `and ${names.length - MOST + 1} more`] : names;
    return {
      title: name,
      body: [
        header(kind === 'prototype' ? 'y' : 'g', 'version', inline(name), `<p class="on">${says.is}</p>${which ? `<p><small>Version ${inline(which)}</small></p>` : ''}`),
        ...input.new.map((item) => section(inline(item.name), `<p>${inline(item.does)}</p>${apart && item.picture ? '<p><small>Its picture is below.</small></p>' : item.before ? `<div class="k"><div class="s old"><b class="t">Before</b>${picture(item.before, `${item.name}, before`)}</div><div class="s g"><b class="t">Now</b>${picture(item.picture, `${item.name}, now`)}</div></div>` : item.picture ? picture(item.picture, item.name) : ''}${item.prints ? `<div class="s n"><pre style="overflow-x:auto">${attr(item.prints)}</pre></div>` : ''}`)),
        section('Start it', `<div class="s n"><p>${inline(how)}</p></div>${input.faked ? `<p><b>Not real yet:</b> ${inline(input.faked)}</p>` : ''}`),
        ...(listed.length ? [section(since, `<ul class="ticks">${listed.map((item) => `<li class="g">${inline(item)}</li>`).join('')}</ul>`)] : []),
        `<div class="call y"><b class="t">What do you think?</b><p>${inline(input.question ?? says.asks)}</p><p><small>${says.then}</small></p></div>`,
      ],
      markdown: [
        `### ${HEADINGS.version} ${name}`, '', `**${says.is}**${which ? ` Version ${which}.` : ''}`, '',
        ...input.new.flatMap((item) => [`#### ${item.name}`, '', item.does, '',
          ...(item.before ? ['| Before | Now |', '| --- | --- |', `| ${pictureWords(item.before, `${item.name}, before`)} | ${pictureWords(item.picture, `${item.name}, now`)} |`, ''] : item.picture ? [pictureWords(item.picture, item.name), ''] : []),
          ...(item.prints ? [...fenced(item.prints), ''] : [])]),
        `**Start it:** ${how}`, '',
        ...(input.faked ? [`**Not real yet:** ${input.faked}`, ''] : []),
        ...(listed.length ? [`**${since}:** ${listed.join('; ')}`, ''] : []),
        ...callout('IMPORTANT', [input.question ?? says.asks, '', says.then]),
      ],
    };
  },
};

/** The pictures of a version by themselves, for the message under a page that cannot hold them. */
export const picturesOf = (input) => input.new.filter((item) => item.picture).flatMap((item) => [`**${item.name}**`, '',
  ...(item.before ? ['| Before | Now |', '| --- | --- |', `| ${pictureWords(item.before, `${item.name}, before`)} | ${pictureWords(item.picture, `${item.name}, now`)} |`] : [pictureWords(item.picture, item.name)]), '']).join('\n').trim();

/** One of the five kinds whole: its page, what that is made of, and the same in Markdown. */
export function reportPage(kind, input, facts = {}) {
  const { title, body, markdown } = DRAW[kind](input, facts);
  const parts = { title: inline(title).replace(/<[^>]*>/g, ''), body: body.join('\n') };
  return { html: chatPage(parts), parts, markdown: markdown.join('\n').trim() };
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
  const facts = { title: here ? scope.title : nameOf({ effort: scope.name, title: field('title') }), checks: checksIn(spec), measures: measuresOf(parseFrontmatterBlock(head).fields).measures, time: timeWords({ time: field('time'), took: field('took'), worked: workedOn(path.join(board.repo, ...rel.split('/')), scope.name) }), unblocks: [] };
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

/** Which version `name` is at: a prototype's, an effort's, a vision's, or with no name the project's. */
function versionFor(top, root, name) {
  const board = boardFor(top);
  const rel = path.relative(git(top, ['rev-parse', '--show-toplevel']).trim() || top, root).split(path.sep).join('/') || '.aep';
  const aep = path.join(board.repo, ...rel.split('/'));
  const base = knownBase({ repo: board.repo });
  const rough = (board.prototypes ?? []).find((item) => name && [item.prototype, item.branch].includes(name));
  const visions = board.visions.map((vision) => ({ key: `vision ${vision.slug}`, merged: vision.merged ?? [] }));
  const project = (title) => ({ kind: 'project', key: 'project', title, ref: base, visions });
  // What is built for real comes before the prototype it has its name from; prototype/<slug> is always the prototype.
  let scope = project(null);
  let other = null;
  if (name && name !== rough?.branch) {
    const open = board.efforts.map((effort) => effort.effort);
    const landed = (base ? git(board.repo, ['ls-tree', '--name-only', base, `${rel}/efforts/`]) : '').split(/\r?\n/).filter(Boolean).map((line) => path.posix.basename(line)).filter((effort) => !open.includes(effort));
    const found = scopeOf(board, landed, name, top);
    if (!found && !rough) return { stop: `no vision, effort or prototype is named ${name}. Here: ${[...board.visions.map((vision) => vision.slug), ...open, ...(board.prototypes ?? []).map((item) => item.prototype)].join(', ') || 'none'}` };
    if (found?.type === 'vision') scope = { kind: 'vision', key: `vision ${found.name}`, title: found.title, ref: base, merged: board.visions.find((vision) => vision.slug === found.name)?.merged ?? [] };
    else if (found?.type === 'effort') {
      const here = board.efforts.find((effort) => effort.effort === found.name);
      scope = here ? { kind: 'effort', key: `effort ${found.name}`, title: found.title, ref: here.branch, folder: here.surface, open: `aep open ${found.name}` } : project(found.title);
    }
    other = found ? rough : null;
  }
  if (rough && !other) scope = { kind: 'prototype', key: `prototype ${rough.prototype}`, title: rough.name, ref: rough.branch, folder: rough.surface, open: `aep prototype ${rough.prototype}`, start: rough.try };
  if (!scope.ref) return { stop: 'no default branch was found, so nothing says which version is the latest' };
  const version = versionOf(board.repo, aep, scope, latestCopy(aep));
  return version ? { aep, version, other: other?.branch ?? null } : { stop: `${scope.ref} has no commit to show` };
}

export function run(root, args = { positional: [], flags: {} }) {
  const stop = (reason) => ({ code: 1, output: { stop: reason, summary: `stopped: ${reason}` } });
  const { flags, positional: [kind, name] } = args;
  const kinds = [...Object.keys(KINDS), 'explain'];
  if (!kinds.includes(kind)) return stop(`aep page <kind> --input <file|->, where kind is one of ${kinds.join(', ')}`);
  let shown = null;
  if (kind === 'version') {
    shown = versionFor(path.dirname(root), root, name);
    if (shown.stop) return stop(shown.stop);
    if (flags.end === true) {
      const ended = endCopy(locate(shown.aep), { clear: flags.clear === true });
      return ended && !ended.removed ? stop(`${ended.surface} stays: ${ended.why}`) : { code: 0, output: { removed: Boolean(ended), summary: ended ? `removed ${ended.surface}, with what it built` : 'the latest version has no copy here' } };
    }
    if (flags.copy === true) {
      if (!['project', 'vision'].includes(shown.version.kind)) return stop(`it runs ${shown.version.where}: --copy is for the default branch`);
      try {
        const surface = copyLatest(shown.aep, shown.version.commit, { clear: flags.clear === true });
        shown.version.where = `in its copy, ${surface}, which goes by itself a day after it was last asked for`;
      } catch (error) {
        return stop(error.message);
      }
    }
    if (typeof flags.input !== 'string') {
      const { version } = shown;
      const text = [
        `${version.title ?? 'The project'}: ${version.short}, ${version.at.slice(0, 16).replace('T', ' ')}${version.kind === 'vision' || version.kind === 'project' ? ', the default branch as last fetched' : `, ${version.ref}`}`,
        `- to run: ${version.where}`,
        ...(version.start ? [`- started last time with: ${version.start}`] : []),
        ...(version.landed.length ? [`- ${version.first ? 'landed, none of it shown to them yet' : 'landed since they last saw it'}: ${version.landed.join('; ')}`] : []),
        ...(shown.other ? [`- a prototype has this name too: aep page version ${shown.other}`] : []),
        `- next: start it, take its pictures, then aep page version${name ? ` ${name}` : ''} --input <file|-> (skills/show)`,
      ].join('\n');
      return { code: 0, output: { version, text: `${text}\n`, summary: `the latest version is ${version.short}` } };
    }
  }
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
  const alone = opensAlone(detectRuntime()?.name);
  let parts;
  let markdown = null;
  if (kind === 'explain') {
    parts = { title: /<h([12])>([\s\S]*?)<\/h\1>/.exec(given)[2].replace(/<[^>]*>/g, ''), body: given.trim() };
  } else if (kind === 'version') {
    const { version } = shown;
    if (!given.start && !version.start) return stop('--input: start is missing: how they start it, a command or an address');
    ({ parts, markdown } = reportPage(kind, given, { ...version, ...(given.title ? { title: given.title } : {}) }));
  } else {
    const facts = name || kind === 'landed' ? factsOf(path.dirname(root), root, name, kind) : {};
    if (facts.stop) return stop(facts.stop);
    if (kind === 'landed' && !facts.title) return stop('landed is about one effort: name it');
    ({ parts, markdown } = reportPage(kind, given, { ...facts, ...(given.title ? { title: given.title } : {}) }));
  }
  const pictures = kind === 'version' ? (given.new ?? []).flatMap((item) => [item.picture, item.before]).filter(Boolean) : [];
  const html = alone ? picturesIn(chatPage(parts, { alone }), pictures) : chatPage(parts);
  // Written out by the agent, a page would hold each picture letter by letter: they go in the message, by their files.
  const below = kind === 'version' && flags.html === true ? picturesOf(given) : '';
  if (below) parts = reportPage(kind, given, { ...shown.version, ...(given.title ? { title: given.title } : {}), apart: true }).parts;
  const page = path.join(root, 'scratch', 'pages', `${kind}.html`);
  fs.mkdirSync(path.dirname(page), { recursive: true });
  fs.writeFileSync(page, withWords(html, markdown ?? wordsIn(laidOut(given))), 'utf8');
  const written = flags.html === true ? writtenPage(parts, settingsOf(root).fields.pages, alone) : null;
  const steps = [howToShow(page, { written: Boolean(written), markdown: Boolean(markdown), alone, title: parts.title, project: path.basename(locate(root).main) })];
  if (below) steps.push('under it: the pictures at the end here, copied into your message as they stand');
  if (shown) {
    const old = given.new.filter((item) => item.picture && fs.statSync(item.picture).mtimeMs < Date.parse(shown.version.made));
    if (old.length) steps.push(`older than this version, so take ${old.length === 1 ? 'it' : 'them'} again from it running: ${old.map((item) => item.picture).join(', ')}`);
    steps.push(shown.version.kind === 'prototype' ? 'then: wait for what they say' : 'then: go on with the work, their silence holds nothing up');
    keepShown(shown.aep, shown.version, given.start ?? shown.version.start);
  }
  const said = `--- for you, not for the report ---\n${steps.join('\n')}\n`;
  return {
    code: 0,
    output: {
      page, markdown, steps, summary: `the page is ${page}`,
      // The page and the Markdown say the same, so only the one asked for is printed.
      text: written ? `${said}\n--- the page ---\n${written}${below ? `\n--- its pictures, for your message ---\n${below}\n` : ''}` : `${markdown ? `${markdown}\n\n` : ''}${said}`,
    },
  };
}
