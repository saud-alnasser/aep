// Several computers can send the same project. One board comes of it: what is done comes from the place that saw main last;
// for the rest the place counts where something is going on now. A place that has gone quiet never looks as if it still worked.
const QUIET = 30 * 60_000; // a chat writes when something changes, not by the minute
function join(rows, now = Date.now()) {
  const lives = (row) => now - row.at < QUIET;
  const rest = ({ now: some, crew, ...card }, row) => (some || crew ? { ...card, rests: row.at, ...(card.thread ? { thread: 'off' } : {}) } : card);
  const all = rows.filter((row) => row.state).map((row) => {
    const still = (card) => (lives(row) ? card : rest(card, row));
    return { ...row, live: lives(row), state: { ...row.state, iterations: row.state.iterations.map((one) => ({ ...one, cards: one.cards.map(still) })), loose: row.state.loose.map(still) } };
  }).sort((a, b) => (b.main ?? 0) - (a.main ?? 0) || b.at - a.at);
  if (!all.length) return null;
  const [first, ...others] = all;
  if (!others.length) return first.state;
  const weight = (card) => (card.now ? 3 : card.state === 'need' ? 2 : 0);
  const seen = others.filter((row) => row.live).map((row) => ({ row, cards: new Map(row.state.iterations.flatMap((one) => one.cards).concat(row.state.loose).map((card) => [card.id, card])) }));
  const best = (card) => (card.state === 'done' ? card : seen.reduce((top, { cards }) => { const its = cards.get(card.id); return its && its.state !== 'done' && weight(its) > weight(top) ? its : top; }, card));
  const known = new Set(first.state.loose.map((one) => one.id));
  const more = others.flatMap((row) => row.state.loose).filter((card) => !known.has(card.id) && known.add(card.id));
  return { ...first.state, chat: all.find((row) => row.state.chat)?.state.chat, computer: all.map((row) => row.place).join(', '), iterations: first.state.iterations.map((one) => ({ ...one, cards: one.cards.map(best) })), loose: [...first.state.loose.map(best), ...more] };
}
