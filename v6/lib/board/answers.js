/**
 * The way into the chat, where there is one: a second script of this page may set it to `{ send: async (text) => true | false,
 * listen: null | (onWords, onEnd) => stop }`. `onWords(text, final)` gets all that was heard since the last final words, also while it is
 * still a guess; an empty text says that it listens now. `onEnd(why)` says that it ended by itself, with a sentence for the person or with
 * none. What `stop` gives back may be a promise that is kept once the last words are in. Without a door a message is copied, for them to paste; without `listen` there is no microphone.
 */
let door = null;
const MOST = 4000; // bytes that one message into the chat may have
/**
 * What the person said of each card. Each part of it, the card itself, a picture or a spot on one, is a draft until its arrow is pressed.
 * Then it is `kept`, on a computer without a door `copied`, and at last `sent`. All of it outlives closing and reloading, and none ever
 * lands on another question than its own. Of a picture `of` says which one it was, by the time it was last changed.
 */
let told = {};
const about = (card) => JSON.stringify([card.wants, card.asks?.map((one) => one.text)]);
const recall = () => { try { told = JSON.parse(localStorage.getItem(`said ${S.id}`)) ?? {}; } catch { told = {}; } };
const store = () => { try { localStorage.setItem(`said ${S.id}`, JSON.stringify(told)); } catch { /* a browser that keeps nothing */ } };
addEventListener('storage', (event) => { if (S && event.key === `said ${S.id}`) { recall(); mark(); } });
const saidOf = (card) => (told[card.id]?.about === about(card) ? told[card.id] : null);
const sayOf = (card) => saidOf(card) ?? (told[card.id] = { about: about(card), text: '', how: '', picks: {}, shots: {} });
const unitsOf = (card) => { const its = saidOf(card); return its ? [its, ...Object.values(its.shots).flatMap((shot) => [shot, ...shot.pins])] : []; };
const filled = (unit) => Boolean(unit && (unit.text.trim() || Object.keys(unit.picks ?? {}).length));
const settled = (unit) => filled(unit) && Boolean(unit.how);
const answered = (card) => Boolean(card.look) && unitsOf(card).some(settled);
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
/** What is gone from the board, or asks something else now, takes its answer along. */
function forget() {
  const now = new Map([...S.iterations.flatMap((one) => one.cards), ...S.loose].map((card) => [card.id, card]));
  const old = Object.keys(told).filter((id) => { const card = now.get(id); return !card || (card.look ? told[id].about !== about(card) : card.thread !== 'needs'); });
  if (old.length) { old.forEach((id) => delete told[id]); store(); }
}

/** All that goes, a block for each card. */
function blocks() {
  return asking().filter((card) => unitsOf(card).some(goes)).map((card, n) => {
    const its = saidOf(card); const page = card.chats?.[0]?.page; const names = card.files ? called(card.files) : [];
    const lines = [`${n + 1}. ${card.title}${page ? ` (${page})` : ''}`];
    if (goes(its)) {
      (card.asks ?? []).forEach(({ text, options }, i) => { if (options[its.picks[i]]) lines.push(`   ${text} ${options[its.picks[i]].label}`); });
      if (its.text.trim()) lines.push(`   ${its.text.trim()}`);
    }
    (card.files ?? []).forEach(({ name }, i) => {
      const shot = its.shots[name]; const word = names[i] === name ? name : `${names[i]}, ${name}`;
      if (goes(shot)) lines.push(`   ${word}${shot.time === undefined ? '' : ` at ${shot.time} s`}: ${shot.text.trim()}`);
      (shot?.pins ?? []).forEach((pin, k) => { if (goes(pin)) lines.push(`   ${word}, spot ${k + 1} (${Math.round(pin.x * 100)}% from the left, ${Math.round(pin.y * 100)}% from the top): ${pin.text.trim()}`); });
    });
    return { text: lines.join('\n'), units: unitsOf(card).filter(goes) };
  });
}
const size = (text) => new TextEncoder().encode(text).length;
/** As one message, or as several where one would be too long: a new one begins with a card, and a longer card goes on in the next. */
function letters() {
  const now = S.iterations.find((one) => one.name === S.current)?.label ?? '';
  const head = `Feedback from the Board: ${S.name}${/\d$/.test(now) ? `, ${now.toLowerCase()}` : ''}`;
  const room = (door ? MOST : Infinity) - size(head) - 2;
  const list = [];
  for (const { text, units } of blocks()) {
    const last = list.at(-1);
    if (last && size(last.text) + 2 + size(text) <= room) { last.text += `\n\n${text}`; last.units.push(...units); continue; }
    let part = ''; let fills = 0;
    for (const letter of text) { const more = size(letter); if (fills + more > room) { list.push({ text: part, units: [] }); part = ''; fills = 0; } part += letter; fills += more; }
    list.push({ text: part, units: [...units] });
  }
  return list.map((one) => ({ ...one, text: `${head}\n\n${one.text}` }));
}
let sending = false;
const turn = (units, how) => { for (const unit of units) unit.how = how; store(); };
/** When the last thing is answered or the pane is closed, what was saved goes to the chat by itself. What doesn't arrive stays saved. */
async function deliver() {
  await hear?.stop();
  if (sending || !asking().some((card) => unitsOf(card).some((unit) => filled(unit) && unit.how === 'kept'))) return;
  sending = true;
  try {
    const list = letters();
    if (!door) { await copy(list); return; }
    for (const { text, units } of list) {
      let yes = false;
      try { yes = await door.send(text) === true; } catch { /* not sent */ }
      if (!yes) { note('Your answers are saved here. They go along the next time you close this.', 9000); return; }
      turn(units, 'sent');
    }
  } finally { sending = false; }
}
async function copy(list) {
  const units = list.flatMap((one) => one.units);
  try { await navigator.clipboard.writeText(list.map((one) => one.text).join('\n\n')); } catch {
    const again = make('button', 'Copy them'); again.type = 'button'; again.onclick = () => copy(list);
    note('Your answers are saved here, but the browser did not let them be copied.', 60000, again);
    return;
  }
  turn(units, 'copied');
  const to = link(make('a', 'Open the chat'), S.chat ?? asking().map((card) => card.chats?.[0]?.page).find(Boolean));
  to.onclick = () => { turn(units, 'sent'); note(''); };
  note('Copied. Paste it in the chat.', 60000, to.href ? to : null);
}
