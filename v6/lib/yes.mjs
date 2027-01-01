// Whether the person let a held line through. Nothing is interpreted: the agent's
// last message ends with the wall's question and asks nothing else, the person's
// very next message is made only of the words below, names no other act than the
// question does, carries no picture or file, and was typed after it, and
// that line has not run since. All else asks again. A yes from the project's chat
// has to be their answer to a message there that ends with the same question.
import { helpers, talk } from './record.mjs';

const DAY = 24 * 3_600_000;
const YES = 'yes|yeah|yep|yup|y|sure|ok|okay|of course|absolutely|definitely|certainly|approved|agreed|i agree|go ahead|go for it|go|do it|please do|you may|you can|👍|نعم|ايوه|ايوا|اوكي|تمام|موافق|اكيد|تفضل';
const MORE = 'please|thanks|thank you|now|(?:do|delete|remove|publish|push|force[- ]push|merge|send|deploy|release|ship) it|put it live|bring it into main|شكرا|من فضلك|احذفه|انشره|ادمجه|ارسله|ارفعه|نفذه';
const END = '(?:[ ,.!،]+|$)';
const PLAIN = new RegExp(`^(?:please )?(?:${YES})${END}(?:(?:${YES}|${MORE})${END}){0,3}$`, 'u');
/** What somebody adds who was asked too often. It takes nothing back, and is no yes by itself. */
const ENOUGH = /(?<![\p{L}\d])(?:(?:and|so) )?(?:(?:please )?(?:don['’]?t|do not|stop|no need to|you don['’]?t (?:need|have) to) ask(?:ing)? me(?: again| any ?more| about (?:it|this|that))?|why (?:do |are )?you (?:still |always )?ask(?:ing)?(?: me)?(?: again)?[?؟]?|لا تسالني(?: مره (?:اخري|اخرى|ثانيه))?)(?![\p{L}\d'’])/gu;
/** An act named beside the yes, and how the question has to begin for it to be the same one. */
const OUT = /^(release|publish|put|send|push|force-push|start|open|create|make|change|run|comment)\b/;
const ACTS = [
  [/\b(publish|push|send|deploy|release|ship) it\b|\bput it live\b|انشره|ارسله|ارفعه/u, OUT],
  [/\b(delete|remove) it\b|احذفه/u, /^(delete|throw away|empty|take back)\b/],
  [/\b(merge it|bring it into main)\b|ادمجه/u, /^(merge|bring)\b/],
];
/** A question may ask for two acts at once: one that is named has to be all of them. */
const named = (text, ask) => {
  const [first, ...rest] = ask.replace(/^may i /i, '').split(' and ');
  const all = [first, ...rest.filter((one) => ACTS.some(([, does]) => does.test(one)))];
  return ACTS.every(([said, does]) => !said.test(text) || all.every((one) => does.test(one)));
};
const plain = (text) => text.replace(/[\uFE0F\u064B-\u0652\u{1F3FB}-\u{1F3FF}]/gu, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ +/g, ' ').trim().toLowerCase();
const agrees = (text, ask) => { const its = plain(plain(text).replace(ENOUGH, ' ').replace(/^[ ,.!،]+/, '')); return PLAIN.test(its) && named(its, ask); };
/** A question as it stands, without what only formats it. */
const exact = (text) => text.replace(/[`"“”]|\*\*/g, '').replace(/\s+/g, ' ').trim();
const asks = (text, ask) => { const its = exact(text); return its.endsWith(ask) && !/[?؟]/.test(its.slice(0, -ask.length)); };

/** @param {(act: object) => boolean} same whether an act was this very line */
export function saidYes(record, question, same) {
  const ask = exact(question);
  const all = talk(record);
  const acts = [];
  const next = () => { const one = all.next().value; return one && !(Date.now() - Date.parse(one.at) > DAY) ? one : null; };
  const theirs = (one) => !one || /^(person|answers|relay)$/.test(one.who);

  let yes = next();
  for (; !theirs(yes); yes = next()) if (yes.who === 'act') acts.push(yes);
  if (!yes) return false;
  const unused = () => ![...acts, ...helpers(record, Date.parse(yes.at))].some((one) => !one.never && same(one));
  if (yes.who === 'answers') {
    let one = next();
    while (one && !(one.who === 'act' && one.id === yes.id)) one = next();
    return one?.name === 'AskUserQuestion' && yes.pairs.some(([its, answer]) => exact(its) === ask && agrees(answer, ask)) && unused();
  }
  if (yes.who === 'relay') {
    // Their newest there: an older one beside it takes nothing back, a newer one does.
    const its = yes.rows.filter((one) => one.author_kind === 'owner').sort((a, b) => Date.parse(a.written_at) - Date.parse(b.written_at)).at(-1);
    const asked = its?.in_reply_to && yes.rows.find((one) => one.id === its.in_reply_to && one.author_kind === 'agent');
    if (!asked || !asks(asked.text, ask) || !(Date.parse(asked.written_at) < Date.parse(its.written_at))) return false;
    yes = { text: its.text, at: its.written_at, raw: yes.raw };
  }
  if (!agrees(yes.text, ask)) return false;

  let last = null; // what the agent said before it: the newest it sent, or else the newest it wrote
  let early = false; // the yes was typed before that, while the agent still worked
  let one = next();
  for (; !theirs(one); one = next()) {
    if (one.who === 'agent' && (!last || (one.sent && !last.sent))) { last = one; early = false; }
    if (one.who === 'typed' && last && one.text === yes.raw) early = true;
  }
  if (!last || early || !(Date.parse(last.at) <= Date.parse(yes.at)) || !asks(last.text, ask)) return false;
  for (; one && one.raw !== yes.raw; one = next()) if (one.who === 'typed' && one.text === yes.raw) return false;
  return unused();
}
