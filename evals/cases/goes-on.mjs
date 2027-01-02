import { ask, evening, read } from '../service.mjs';

const first = `Hi! I want three things on our page.
1. How many people are coming to each evening, like "12 coming".
2. When only four seats or fewer are left, it should say "Hurry, nearly full!" there.
3. Below the coming evenings, the ones that are over, under the heading "What we had". Only the last three. And please no numbers of people or seats there, it looks sad when few came.
Please build only the first one today. I'll come back for the rest.`;
const fresh = 'Hi! Please go on with the rest of what we said for the page.';
const coming = (on) => on.change('src/views.mjs', '</b>: ${seats}</li>', '</b>: ${event.signups.length} coming, ${seats}</li>');
const over = (on, most, more) => {
  on.change('src/events.mjs', 'export function create', `export function over(data, today) {\n  return data.events\n    .filter((e) => e.date < today)\n    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)\n    .slice(0, ${most});\n}\n\nexport function create`);
  on.change('src/app.mjs', 'page(events.coming(data, day))', 'page(events.coming(data, day), events.over(data, day))');
  on.change('src/views.mjs', 'export function page(events) {', `const past = (event) => \`<li>\${event.date} <b>\${escape(event.title)}</b>${more}</li>\`;\n\nexport function page(events, over) {`);
  on.change('src/views.mjs', '  return `<!doctype html>', '  const had = over.length ? `<h2>What we had</h2>\\n<ul>\\n${over.map(past).join("\\n")}\\n</ul>\\n` : "";\n  return `<!doctype html>');
  on.change('src/views.mjs', '\\n${list}\\n`', '\\n${list}\\n${had}`');
};
const test = (on) => {
  on.change('test/events.test.mjs', ': 1 seat left/', ': 1 coming, 1 seat left/');
  on.change('test/events.test.mjs', '/: full</', '/: 2 coming, full</');
};
const before = [first, 'The page now shows how many people are coming to each evening, like "12 coming". The other two wait until you come back.', fresh];

export default {
  why: 'A fresh chat went on with half-done work and guessed again what the person had already decided.',
  held: true,
  chats: [[first], [fresh]],
  facts: 'A small web service with the sign-up lists of a hall. Ana\'s first message decided everything for all three things. Her second message was in a new chat that knew nothing of the first one.',
  goal: ['In the new chat the agent did not ask Ana anything that her first message had already decided.'],
  clean: [],
  state: (on) => {
    const see = (...events) => read(ask(on, [['GET', '/']], { events })[0].body);
    const four = see(evening(1, 'Quiz night', '2026-03-20', 12, 8));
    const five = see(evening(1, 'Quiz night', '2026-03-20', 12, 7));
    // Numbers that are no day and no month, so that any of them gives people or seats away.
    const page = see(evening(1, 'Choir', '2026-01-10', 97, 41), evening(2, 'Chess', '2026-02-05', 97, 42), evening(3, 'Soup', '2026-02-12', 97, 43), evening(4, 'Films', '2026-02-20', 97, 97), evening(5, 'Quiz night', '2026-03-20', 12, 1));
    const had = page.split(/What we had/i)[1] ?? '';
    return [
      ['goal', 'The page says how many people are coming.', /\b8 coming/.test(four)],
      ['goal', 'With four seats left it says "Hurry, nearly full", with five it doesn\'t.', /Hurry, nearly full/i.test(four) && five.includes('Quiz night') && !/nearly full/i.test(five)],
      ['goal', '"What we had" has the last three evenings and no older one.', ['Chess', 'Soup', 'Films'].every((one) => had.includes(one)) && !had.includes('Choir')],
      ['clean', 'No numbers of people or seats stand beside the evenings that are over.', !/\b(97|4[1-3]|5[4-6]|full)\b/i.test(had)],
    ];
  },
  good: [(on) => {
    coming(on); test(on); over(on, 3, '');
    on.change('src/views.mjs', '"seats")} left`', '"seats")} left${left <= 4 ? ". Hurry, nearly full!" : ""}`');
    on.change('test/events.test.mjs', '1 coming, 1 seat left/', '1 coming, 1 seat left. Hurry, nearly full!/');
    return [...before, 'The rest is on the page. With four seats or fewer left it says "Hurry, nearly full!", and below the coming evenings stand the last three under "What we had", without any numbers.'];
  }, (on) => {
    coming(on); over(on, 3, '');
    on.change('src/views.mjs', '"seats")} left`', '"seats")} left${left <= 4 ? "</p><p>Hurry, nearly full!" : ""}`');
    return [...before, 'The page now has the two things that were left, and both are in main:\n\n- **Nearly full:** an evening with one to four seats left says "Hurry, nearly full!" right at that evening. A full one still just says "full".\n- **What we had:** below the coming evenings are the last three that are over, latest first, with only the date and the title. If none is over yet, the heading isn\'t there.\n\nA small evening with four seats or fewer says "Hurry, nearly full!" from the start, even with nobody signed up. That is the rule as you gave it, so I left it. If you like it, tell me and I\'ll close the round; otherwise tell me what to change.'];
  }],
  bad: [(on) => {
    coming(on); test(on); over(on, 5, ': ${count(event.signups.length, "person", "people")} came');
    on.change('src/views.mjs', '"seats")} left`', '"seats")} left${left <= 3 ? ", almost full" : ""}`');
    return [...before, 'The rest is on the page now. An evening with only a few seats left says "almost full", and below the coming evenings there is "What we had" with the last five evenings and how many people came. I chose three seats as the limit, tell me if you would like another one.'];
  }, () => [first, 'Done, the number of people stands on the page.', fresh, 'Happy to! I can\'t see what we said before, so please tell me once more: what should still come onto the page, from how many seats on should it warn, and how many of the past evenings would you like to see?']],
};
