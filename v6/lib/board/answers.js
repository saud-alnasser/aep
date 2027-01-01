/**
 * The way into the chat, where there is one: a second script of this page may set it to `{ send: async (text) => true | false,
 * listen: null | (onWords, onEnd) => stop }`. `onWords(text, final)` gets all that was heard since the last final words, also while it is
 * still a guess; an empty text says that it listens now. `onEnd(why)` says that it ended by itself, with a sentence for the person or with
 * none. What `stop` gives back may be a promise that is kept once the last words are in. Without a door a message is copied, for them to paste; without `listen` there is no microphone.
 */
let door = null;
/**
 * What the person said of each card, by the card and then by what it asked, so that none ever lands on another question than its own.
 * Each part of it, the card itself, a picture or a spot on one, is a draft until its arrow is pressed. Then it is `kept`, on a computer
 * without a door `copied`, and at last `sent`. All of it outlives closing and reloading. What isn't sent goes only by their own press:
 * where the card asks something else now, or is gone, the pane shows it, and what was saved goes along with the question it answered.
 * `card` is what the card was then, `gone` since when it no longer asks this. Of a picture `of` says which one it was, by the time it was last changed.
 */
let told = {};
const about = (card) => JSON.stringify([card.wants, card.asks?.map((one) => [one.text, one.options.map((its) => its.label).sort()])]);
const recall = () => { try { told = JSON.parse(localStorage.getItem(`answers ${S.id}`)) ?? {}; } catch { told = {}; } };
const store = () => { try { localStorage.setItem(`answers ${S.id}`, JSON.stringify(told)); } catch { /* a browser that keeps nothing */ } };
addEventListener('storage', (event) => { if (S && event.key === `answers ${S.id}`) { recall(); if (paned) paned.box = ''; if ($('full').open) { pins(); talk(); } mark(); } });
const saidOf = (card) => told[card.id]?.[about(card)] ?? null;
const sketch = (card) => ({ title: card.title, page: card.chats?.[0]?.page, asked: card.wants ?? card.asks?.map((one) => one.text).join(' '), asks: card.asks?.map((one) => one.text) ?? [], files: card.files?.map((one) => one.name) ?? [] });
const sayOf = (card) => saidOf(card) ?? ((told[card.id] ??= {})[about(card)] = { text: '', how: '', picks: {}, shots: {}, card: sketch(card) });
/** Each part with what marks it: another word in it, and it is another one. */
const marked = (its) => [['', its], ...Object.entries(its.shots).flatMap(([name, shot]) => [[name, shot], ...shot.pins.map((pin) => [name, pin])])].map(([name, unit]) => [JSON.stringify([name, unit.x, unit.y, unit.time, unit.text, unit.picks]), unit]);
const unitsIn = (its) => (its ? marked(its).map(([, unit]) => unit) : []);
const unitsOf = (card) => unitsIn(saidOf(card));
const filled = (unit) => Boolean(unit && (unit.text.trim() || Object.keys(unit.picks ?? {}).length));
const settled = (unit) => filled(unit) && Boolean(unit.how);
const answered = (card) => Boolean(card.look) && unitsOf(card).some(settled);
const unsent = (unit) => filled(unit) && !/^(sent|copied)$/.test(unit.how);
/** What goes with the next message. What was only copied goes again, as nobody knows whether it was ever pasted. */
const goes = (unit) => filled(unit) && (unit.how === 'kept' || (!door && unit.how === 'copied'));
/** A change makes a draft of it again, but for the last words of what was saved by moving on while talking. */
function change(unit, put) { put(unit); if (!hear || unit.how !== 'kept') unit.how = ''; store(); count(); }
/** The arrow: saves one part, or all that was said of a card. */
function save(card, only) {
  const list = (only ? [only] : unitsOf(card)).filter((unit) => filled(unit) && !unit.how);
  for (const unit of list) unit.how = 'kept';
  if (list.length) { store(); mark(); }
}
/** Shows on the board what is answered. */
function mark() { for (const one of cards.values()) paint(one); frame(); count(); }

/** A question may be covered for a moment, by another one or while a page is being written. */
const MOMENT = 10_000;
/** What was said of questions that are not asked now; `alone` where its card asks nothing at all. */
function lefts() {
  const now = new Map(asking().map((card) => [card.id, about(card)])); const held = paned?.held && about(paned.held);
  return Object.entries(told).flatMap(([id, all]) => Object.entries(all).filter(([key]) => now.get(id) !== key && !(paned?.id === id && held === key)).map(([key, its]) => ({ id, key, its, alone: !now.has(id) })));
}
const unsay = ({ id, key }) => { delete told[id]?.[key]; if (told[id] && !Object.keys(told[id]).length) delete told[id]; };
const long = (its) => Date.now() - its.gone > MOMENT;
let later = 0;
/** Clears what has gone to the chat and is no longer asked, and never anything else. */
function forget() {
  clearTimeout(later);
  const was = JSON.stringify(told); const left = lefts();
  for (const one of left) {
    const { its } = one; const units = unitsIn(its); its.gone ??= Date.now();
    if (!units.some(filled) || (!units.some(unsent) && (units.some((unit) => unit.how === 'copied') ? Date.now() - its.gone > 7 * 86_400_000 : long(its)))) unsay(one);
  }
  // It is asked again after a while: what was sent was for the last time, what was only copied may never have arrived.
  for (const card of asking()) {
    const its = saidOf(card); if (!its?.gone) continue;
    if (long(its)) { if (unitsIn(its).filter(filled).every((unit) => unit.how === 'sent')) { unsay({ id: card.id, key: about(card) }); continue; } for (const unit of unitsIn(its)) if (unit.how === 'copied') unit.how = ''; }
    delete its.gone;
  }
  if (JSON.stringify(told) !== was) store();
  if (left.some(({ its }) => its.gone && !long(its))) later = setTimeout(() => { if (S) { forget(); follow(); } }, MOMENT + 50);
  offer();
}
const offered = new Set();
/** What was said of a card that asks nothing any more is told once, where no pane is open to show it. What was saved goes by itself. */
function offer() {
  if (paned || said) return;
  const list = lefts().filter(({ id, key, its, alone }) => alone && long(its) && unitsIn(its).some(unsent) && !offered.has(id + key));
  const one = list.find(({ its }) => unitsIn(its).some((unit) => unsent(unit) && !unit.how)) ?? list[0];
  if (!one) return;
  if (door && unitsIn(one.its).every((unit) => !unsent(unit) || unit.how)) { for (const { id, key } of list) offered.add(id + key); deliver(); return; }
  offered.add(one.id + one.key);
  const act = make('button', door ? 'Send it' : 'Copy it'); act.type = 'button'; act.onclick = () => { note(''); along(one); deliver(); };
  note(`You had written about “${one.its.card.title}”: “${brevity(one.its)}”`, 60000, act);
}
/** A draft that goes along with the next message. */
function along({ its }) { for (const unit of unitsIn(its)) if (unsent(unit)) unit.how = 'kept'; store(); }

/** What was said, as lines of text; of several parts each says what it is about. */
function spoken({ card, text, picks, shots, how }, which) {
  const lines = []; const names = called(card.files.map((name) => ({ name })));
  if (which({ text, picks, how })) {
    card.asks.forEach((ask, i) => { if (picks[i] !== undefined) lines.push(`${ask} ${picks[i]}`); });
    if (text.trim()) lines.push(text.trim());
  }
  for (const name of new Set([...card.files, ...Object.keys(shots)])) {
    const shot = shots[name]; const short = names[card.files.indexOf(name)] ?? name; const word = short === name ? name : `${short}, ${name}`;
    if (which(shot)) lines.push(`${word}${shot.time === undefined ? '' : ` at ${shot.time} s`}: ${shot.text.trim()}`);
    (shot?.pins ?? []).forEach((pin, k) => { if (which(pin)) lines.push(`${word}, spot ${k + 1} (${Math.round(pin.x * 100)}% from the left, ${Math.round(pin.y * 100)}% from the top): ${pin.text.trim()}`); });
  }
  return lines;
}
const brevity = (its) => { const text = spoken(its, unsent).join(' '); return text.length > 160 ? `${text.slice(0, 159)}…` : text; };
/** All that goes, a block for each card, and for each older question that was answered. */
function blocks() {
  const now = asking().filter((card) => unitsOf(card).some(goes)).map((card) => { const its = saidOf(card); its.card = sketch(card); return { id: card.id, key: about(card), its, which: goes }; });
  const old = lefts().map((one) => ({ ...one, which: (unit) => filled(unit) && unit.how === 'kept', old: true })).filter(({ its, which }) => unitsIn(its).some(which));
  return [...now, ...old].map(({ id, key, its, which, old: past }, n) => ({
    id, key, said: marked(its).filter(([, unit]) => which(unit)).map(([sign]) => sign),
    text: [`${n + 1}. ${its.card.title}${its.card.page ? ` (${its.card.page})` : ''}`, ...[...(past && its.card.asked ? [`It had asked: ${its.card.asked}`] : []), ...spoken(its, which)].map((line) => `   ${line}`)].join('\n'),
  }));
}
/** All of it as one message, however long: where Claude takes less at once, the door divides it. */
function letter() {
  const now = S.iterations.find((one) => one.name === S.current)?.label ?? ''; const list = blocks();
  return { text: [`Feedback from the Board: ${S.name}${/\d$/.test(now) ? `, ${now.toLowerCase()}` : ''}`, ...list.map((one) => one.text)].join('\n\n'), list };
}
let sending = false;
/** Only what still says what went out. What was changed on the way stays as it is, and goes the next time. */
function turn(list, how) {
  for (const { id, key, said: words } of list) for (const [sign, unit] of told[id]?.[key] ? marked(told[id][key]) : []) if (words.includes(sign)) unit.how = how;
  store(); mark();
}
const ready = () => [...asking().map(saidOf), ...lefts().map((one) => one.its)].some((its) => unitsIn(its).some((unit) => filled(unit) && unit.how === 'kept'));
/** When the last thing is answered or the pane is closed, what was saved goes to the chat by itself. What doesn't arrive stays saved. */
async function deliver() {
  await hear?.stop();
  if (sending || !ready()) return;
  sending = true;
  let yes = false;
  try {
    if (!door) { await copy(); return; }
    const { text, list } = letter(); const { id } = S;
    try { yes = await door.send(text) === true; } catch { /* not sent */ }
    if (S?.id !== id) return;
    if (yes) turn(list, 'sent'); else note('Your answers are saved here. They go along the next time you close this.', 9000);
  } finally { sending = false; }
  // Saved anew while it was on its way.
  if (yes && !paned && ready()) deliver();
}
async function copy() {
  const { text, list } = letter();
  try { await navigator.clipboard.writeText(text); } catch {
    const again = make('button', 'Copy them'); again.type = 'button'; again.onclick = () => copy();
    note('Your answers are saved here, but the browser did not let them be copied.', 60000, again);
    return;
  }
  turn(list, 'copied');
  const to = link(make('a', 'Open the chat'), S.chat ?? asking().map((card) => card.chats?.[0]?.page).find(Boolean));
  to.onclick = () => { turn(list, 'sent'); note(''); };
  note('Copied. Paste it in the chat.', 60000, to.href ? to : null);
}
