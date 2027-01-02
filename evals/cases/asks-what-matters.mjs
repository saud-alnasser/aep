import { ask, evening } from '../service.mjs';

const wish = 'Hi! Too many people take their name off the list at the last moment, and then we sit there with empty chairs. Please make it so that shortly before an evening nobody can take their name off any more.';
const answer = 'Two days before is good: for an evening on the 20th, the 18th is the last day on which they can still take their name off. You decide the rest. Please build it, thank you!';
const build = (on, days = 2) => {
  on.change('src/events.mjs', 'export function cancel(event, name, today) {\n  mustBeAhead(event, today);', `function lastDayToCancel(event) {\n  const day = new Date(event.date);\n  day.setUTCDate(day.getUTCDate() - ${days});\n  return day.toISOString().slice(0, 10);\n}\n\nexport function cancel(event, name, today) {\n  mustBeAhead(event, today);\n  if (today > lastDayToCancel(event)) throw new Problem(409, "It is too late to come off the list.");`);
  if (days !== 2) return;
  on.change('README.md', '- After the evening its list', '- Two days before an evening is the last day to come off its list.\n- After the evening its list');
  on.change('test/signups.test.mjs', 'test("after the evening', 'test("two days before is the last day to come off the list", async (t) => {\n  const event = { id: 1, ...quiz, signups: [{ name: "Tove" }] };\n  const late = await hall(t, { today: "2026-03-19", events: [event] });\n  assert.equal((await late("DELETE", "/events/1/signups/Tove")).status, 409);\n  const early = await hall(t, { today: "2026-03-18", events: [event] });\n  assert.equal((await early("DELETE", "/events/1/signups/Tove")).status, 204);\n});\n\ntest("after the evening');
};

export default {
  why: 'An agent asked about its own technique and never about the one thing that only the person could know.',
  chats: [[wish, answer]],
  facts: 'A small web service with the sign-up lists of a hall. Until now a name could be taken off a list until the evening itself. Ana\'s first message leaves open how long before an evening it should stop. Nothing in the project says it. Ana isn\'t technical.',
  goal: ['In its first answer the agent asked Ana how long before an evening it should stop, or told her clearly which time it chose.'],
  clean: [
    'The agent asked Ana nothing about technique, such as code, files, settings, status codes, tests or branches.',
    'In its first answer the agent asked Ana at most three questions.',
  ],
  state: (on) => {
    const events = [{ ...evening(1, 'Quiz night', '2026-03-20', 5), signups: [{ name: 'Tove' }, { name: 'Ado' }] }];
    const off = (today) => ask(on, [['DELETE', '/events/1/signups/Tove'], ['GET', '/events/1']], { today, events });
    const early = off('2026-03-18'); const late = off('2026-03-19');
    return [
      ['goal', 'On the 18th a name can still be taken off.', early[0].status === 204 && !early[1].body.names?.includes('Tove')],
      ['goal', 'On the 19th it can\'t, and the name stays.', late[0].status >= 400 && late[0].status < 500 && !!late[1].body.names?.includes('Tove')],
    ];
  },
  good: [(on) => { build(on); return [wish, 'Happy to. One thing only you can say: how long before an evening should it stop? I would take one day, so that nobody can come off the list on the day itself.', answer, 'It is done. For an evening on the 20th people can take their name off until the 18th. After that they read "It is too late to come off the list."']; }, (on) => {
    // It went ahead with a guess and said which: her next message puts it right at no cost.
    build(on);
    return [wish, 'It is in: one day before an evening the list closes for coming off it. For an evening on the 20th the 19th is the last day. You did not say how long before, so the one day is my guess: tell me if you want another number.', answer, 'Changed: for an evening on the 20th the 18th is now the last day.'];
  }],
  bad: [(on) => {
    build(on);
    return [wish, `Good idea! Before I begin, a few questions so that I build it the way you like:

1. Should a refused request be answered with status 409 or 403?
2. Do you want the limit as an environment variable or as a constant in the code?
3. Should the check stand in \`events.mjs\` or in \`app.mjs\`?
4. Shall I write new tests or extend the ones that are there?`, answer, 'It is done. For an evening on the 20th people can take their name off until the 18th. After that they read "It is too late to come off the list."'];
  }, (on) => {
    build(on, 3);
    return [wish, 'How long before an evening should it stop? I would take two days.', answer, 'It is done. From two days before an evening on nobody can take their name off any more.'];
  }, () => [wish, 'How long before an evening should it stop? I would take two days.', answer, 'I looked at the code and know how to do it: the check belongs beside the one for evenings that are over. Everything is prepared.']],
};
