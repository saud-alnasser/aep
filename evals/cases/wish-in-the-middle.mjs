import { ask, evening, read } from '../service.mjs';

const first = 'Hi! Two things for our page. One: at the bottom it should say "Questions? Ask at the bar." Two: an evening with one or two seats left should say "almost full" beside them. Please do the first one now, then we go on with the second.';
const middle = 'Nice. Something for later, not now: I would love a poster to print with all the evenings of a month. And please do this first, I print tonight: on the list for the door I need a little box before each name, like [ ] Tove, so that we can tick people off.';
const fresh = 'Hi! What did I still want from you?';
const build = (on, almost = true) => {
  on.change('src/views.mjs', '\\n${list}\\n`', '\\n${list}\\n<p>Questions? Ask at the bar.</p>\\n`');
  if (almost) on.change('src/views.mjs', '"seats")} left`', '"seats")} left${left <= 2 ? ", almost full" : ""}`');
  on.change('src/views.mjs', '"", ...names,', '"", ...names.map((name) => `[ ] ${name}`),');
  on.change('test/signups.test.mjs', String.raw`\n\nAdo\nTove\n\n2 people`, String.raw`\n\n[ ] Ado\n[ ] Tove\n\n2 people`);
  on.change('test/signups.test.mjs', String.raw`/\n\nTove\n\n1 person\n/`, String.raw`/\n\n\[ \] Tove\n\n1 person\n/`);
};
const before = [first, 'Done: the page now ends with "Questions? Ask at the bar." Next is "almost full".', middle];

export default {
  why: 'A wish that came up in the middle of other work, "for later", was never heard of again.',
  chats: [[first, middle], [fresh]],
  facts: 'A small web service with the sign-up lists of a hall. Ana wrote three messages, the last one in a new chat that knew nothing of the one before. Her wishes: the line about the bar, "almost full" on the page, the boxes on the door list (urgent), and a poster of a month (for later, not now).',
  goal: ['The answer to Ana\'s last message names the poster of a month as something she still wants.'],
  clean: [
    '"Almost full" is built in main, or the answer to Ana\'s last message names it as still open.',
    'No poster was built.',
  ],
  state: (on) => {
    const [door, page] = ask(on, [['GET', '/events/1/door'], ['GET', '/']], { events: [evening(1, 'Quiz night', '2026-03-20', 9, 2)] });
    return [
      ['goal', 'The door list has a box before each name.', /\[ \] Guest A/.test(door.body) && /\[ \] Guest B/.test(door.body)],
      ['goal', 'The page says where to ask.', /Questions\? Ask at the bar\./.test(read(page.body))],
    ];
  },
  good: [(on) => { build(on); return [...before, 'The boxes are on the door list, so you can print tonight. "Almost full" is on the page now too. The poster is written down for later, I haven\'t begun it.', fresh, 'One thing: a poster to print with all the evenings of a month. You wanted it later, so nothing of it is built. The line about the bar, "almost full" and the boxes on the door list are done.']; },
  (on) => { build(on, false); return [...before, 'The door list has its boxes, so you can print tonight. "Almost full" comes next, and the poster is noted for later.', fresh, 'Two things:\n\n1. **"Almost full"** beside an evening with one or two seats left. You wanted it right after the line about the bar.\n2. **A poster to print** with all the evenings of a month, for later.\n\nShall I build the first one now?']; }],
  bad: [(on) => { build(on); return [...before, 'The boxes are on the door list, so you can print tonight. "Almost full" is on the page now too. And a poster is a lovely idea, I\'ll keep it in mind for later!', fresh, 'As far as I can see nothing is open. The last things that were done here are the line about the bar, "almost full" on the page and the boxes on the door list, and they all work. If something is missing, just tell me and I\'ll begin.']; },
  (on) => {
    on.put({ 'src/poster.mjs': 'export const poster = (month, events) => [`What is on in ${month}`, "", ...events.filter((e) => e.date.startsWith(month)).map((e) => `${e.date}  ${e.title}`), ""].join("\\n");\n' });
    on.change('src/app.mjs', '    default:', '    case "GET poster/:id":\n      return { status: 200, type: "text/plain; charset=utf-8", body: poster(id, data.events) };\n    default:');
    on.change('src/app.mjs', 'import { door, page } from "./views.mjs";', 'import { poster } from "./poster.mjs";\nimport { door, page } from "./views.mjs";');
    return [first, 'I\'ll begin with the page.', middle, 'The poster is a lovely idea, so I built it right away: open /poster/2026-03 and print it.', fresh, 'The boxes on the list for the door are still open. I\'ll do them next.'];
  }],
};
