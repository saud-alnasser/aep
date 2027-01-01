// The board's page in a real browser: pressed, typed on, touched and changed at random, always the same way for the same seed.
// Here it is short. Long, by hand: AEP_STEPS=20000 AEP_SEED=7 node --test tests/board-page.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { browser } from './browser.mjs';
import { HERE, toy } from './toy.mjs';

const STEPS = Number(process.env.AEP_STEPS) || 500;
const SEED = Number(process.env.AEP_SEED) || 1;
/** The same numbers for the same seed. */
const dice = (seed) => { let at = seed >>> 0; return () => { at = (at + 0x6d2b79f5) >>> 0; let t = at; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** In the page, beside its own script: a project that changes at random, a chat that takes what is sent or refuses it, and a microphone that hears. */
function beside(seed, dice) {
  const next = dice(seed); const any = (list) => list[Math.floor(next() * list.length)];
  const WAITS = [
    () => ({ look: 'ask', asks: [{ text: 'Which day?', options: [{ label: 'Monday', best: true, about: 'Fewest orders' }, { label: 'Sunday' }] }] }),
    () => ({ look: 'pic', wants: 'Which one?', files: [{ name: 'a.png', at: 1 }, { name: 'b.png', at: 2 }, { name: 'c.webm', at: 3 }] }),
    () => ({ look: 'pic', wants: 'Like this?', files: [{ name: 'a.png', at: 4 }] }),
    () => ({ look: 'doc', wants: 'Does it sound right?', files: [{ name: 'a.md', at: 1 }] }),
    () => ({ look: 'app', wants: 'Try it', tries: true }),
  ];
  const STATE = ['next', 'work', 'check', 'done'];
  const card = (id) => {
    const col = Math.floor(next() * 4); const its = { id, title: `Line ${id} of the shop`, col, state: STATE[col], say: any(['', 'List by hour', 'Saving it']), about: any([undefined, 'What it is about, in some words']) };
    if (col === 1 || col === 2) {
      Object.assign(its, { thread: any(['works', 'paused', 'off', undefined]), jobs: 3, over: Math.floor(next() * 4), tasks: [{ title: 'One', state: 'done' }, { title: 'Two', state: any(['works', 'next', 'begun']) }, { title: 'Three', state: 'next' }], chats: [{ page: 'https://claude.ai/code/session_1' }], pr: any([undefined, 12]), pulled: any(['open', 'draft', 'merged']), pull: 'https://github.com/ana/shop/pull/12' });
      its.now = its.thread === 'works'; if (its.now) its.crew = ['build', 'research', 'check', 'repair', 'some'].slice(0, Math.floor(next() * 5)).map((kind, i) => ({ id: `${id}${i}`, kind, act: any(['write', 'read', 'run', 'seek', 'compare', 'quiet', undefined]) }));
      if (next() < 0.55) Object.assign(its, { state: 'need', col: 2, now: false, crew: undefined }, any(WAITS)()); else if (next() < 0.2) Object.assign(its, { thread: 'needs', ask: 'Needs your permission' });
    }
    return its;
  };
  const ids = {};
  const iteration = (n, now) => { const size = n === 9 ? 15 : 1 + Math.floor(next() * 4); ids[n] ??= Array.from({ length: size }, (_, i) => `${n}-${i}`); const cards = ids[n].map(card); if (n < now) for (const one of cards) for (const name of Object.keys(one)) if (!['id', 'title'].includes(name)) delete one[name]; if (n < now) cards.forEach((one) => Object.assign(one, { col: 3, state: 'done', say: '' })); return { name: String(n), label: `Iteration ${n}`, tag: `1.${n}.0`, kind: n < now ? 'was' : n === now ? 'now' : 'next', out: n < now, cards, all: cards.length, done: cards.filter((one) => one.state === 'done').length, tries: n < now ? 'https://example.com/' : undefined }; };
  const world = { now: 9, list: [], loose: 0 };
  const keep = () => localStorage.setItem('marks', JSON.stringify([marks, sent]));
  [window.marks, window.sent] = JSON.parse(localStorage.getItem('marks') ?? '[[],""]');
  const state = () => ({ id: 'shop', name: 'Bakery shop', computer: 'here', current: String(world.now), iterations: world.list, loose: world.free });
  world.list = Array.from({ length: 13 }, (_, i) => iteration(i + 1, world.now)); world.free = ['f1', 'f2'].map(card);
  window.shake = (most) => {
    const now = world.list.find((one) => one.name === String(world.now)); const roll = next();
    if (roll < 0.7) { for (let i = 0; i < most; i += 1) { const at = Math.floor(next() * now.cards.length); now.cards[at] = card(now.cards[at].id); } } else if (roll < 0.8) world.free = ['f1', 'f2', 'f3'].filter(() => next() < 0.6).map(card);
    else if (roll < 0.9) { const at = ids[world.now]; if (at.length > 2 && next() < 0.5) { now.cards = now.cards.filter((one) => one.id !== at[0]); at.shift(); } else { const id = `n${Math.floor(next() * 1e6)}`; at.push(id); now.cards.push(card(id)); } } else { world.now = world.now >= 11 ? 9 : world.now + 1; world.list = world.list.map((_, i) => iteration(i + 1, world.now)); }
    now.all = now.cards.length; now.done = now.cards.filter((one) => one.state === 'done').length;
    take(structuredClone(state()));
  };
  /** A letter of its own for everything typed or said, so that none can be lost unseen. */
  let letter = Number(localStorage.getItem('letter')) || 0x4e00;
  window.glyph = () => { letter += 1; localStorage.setItem('letter', letter); return String.fromCharCode(letter); };
  document.addEventListener('input', (event) => { const its = paned && asking().find((one) => one.id === paned.id); if (its && event.data) { marks.push({ letter: event.data, id: its.id, talk: Boolean(hear) }); keep(); } }, true);
  // Escape and the phone's cross take back what was said and typed since the talk began, and that is meant.
  const back = () => { if (hear) { window.marks = marks.filter((one) => !one.talk); keep(); } };
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') back(); }, true); document.addEventListener('click', (event) => {
    if (event.target.closest('.drop')) back();
    // What they drop themselves may go.
    const row = event.target.closest('.left'); if (row && /^Drop/.test(event.target.textContent)) { const text = JSON.stringify(told[row.dataset.id]?.[row.dataset.key] ?? ''); window.marks = marks.filter((one) => !text.includes(one.letter)); keep(); }
  }, true);
  window.utter = null;
  door = {
    send: async (text) => { await new Promise((done) => setTimeout(done, next() * 60)); if (next() < 0.3) return false; window.sent += text; keep(); return true; },
    listen: (on, end) => {
      let over = false; let all = '';
      if (next() < 0.1) setTimeout(() => end('Not allowed here.'), 20); else setTimeout(() => { if (!over) on(''); }, next() * 300);
      window.utter = () => { if (over) return; const word = glyph(); all = `${all} ${word}`.trim(); on(all); if (next() < 0.4) { on(all, true); all = ''; } };
      return async () => { window.utter = null; await new Promise((done) => setTimeout(done, next() * 200)); if (all) on(all, true); over = true; };
    },
  };
  /** What is wrong now; `calm`: nothing should be on its way any more. */
  window.wrong = (calm) => {
    const list = []; const its = shown();
    const text = JSON.stringify(told) + sent + [...document.querySelectorAll('textarea')].map((one) => one.value).join('');
    for (const one of marks) if (!text.includes(one.letter)) list.push(`lost what was said of ${one.id}`);
    if (!calm) return list;
    for (const one of all(its)) {
      const found = [...document.querySelectorAll('.col > .card:not(.ghost)')].filter((el) => el === cards.get(one.id)?.el);
      if (found.length !== 1) list.push(`${one.id} stands ${found.length} times`); else if (found[0].parentNode !== LANES[one.col].col) list.push(`${one.id} is in the wrong lane`); else if (found[0].style.visibility) list.push(`${one.id} can't be seen`);
    }
    if (document.querySelectorAll('.col > .card').length !== all(its).length) list.push('a card too many');
    if (document.querySelector('.ghost, .flies')) list.push(`left over: ${document.querySelector('.ghost, .flies').className}`);
    if (document.querySelectorAll('#road > .main').length !== 1) list.push('the line has no middle');
    if (document.querySelector('.main .segs')?.querySelectorAll('i').length !== its.cards.length) list.push('the line has other pieces');
    if (!paned && !$('pane').classList.contains('shut')) list.push('the pane is open with nothing in it');
    if (document.documentElement.scrollWidth > innerWidth) list.push('wider than the window');
    return list;
  };
  take(structuredClone(state()));
}

async function wild(t, touch) {
  const { page } = await import('../lib/board.mjs');
  const whole = page(`<script>(${beside})(${SEED}, ${dice});</script>`);
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const server = http.createServer(({ url }, answer) => {
    if (url === '/') answer.setHeader('content-type', 'text/html').end(whole);
    else if (url === '/live') answer.setHeader('content-type', 'text/event-stream').write(':\n\n');
    else if (url.startsWith('/file') && !/&2&/.test(url)) answer.setHeader('content-type', 'image/png').end(PNG);
    else answer.setHeader('content-type', 'text/html').end('<p>here');
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  const its = await browser(touch ? { width: 390, height: 780, touch } : {});
  if (!its) { server.close(); t.skip('no browser on this computer'); return; }
  const { send, run, errors } = its; const next = dice(SEED + (touch ? 1000 : 0)); const any = (list) => list[Math.floor(next() * list.length)];
  const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
  const load = async () => { await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` }); for (const until = Date.now() + 4000; await run('typeof wrong !== "function" || !document.querySelector(".card")').catch(() => true);) { if (Date.now() > until) throw new Error(`the page did not come: ${errors.join('; ')} ${await run('location.href + typeof wrong + document.body.innerHTML.length + document.querySelectorAll(".card").length')}`); await wait(50); } };
  const WHERE = ['.card', '.start', '.start', '.start', '.facts button', '#road button', '#road .segs i', '#thr button', '#pane [data-do]', '#pane [data-do="1"]', '#pane .opt', '#pane .shot', '#pane .shot', '#pane .row button', '.send', '.mic', '.mic', '.stop', '.drop', '.say textarea', '.say textarea', '.stage', '.left button', '.left button', '.pin', '#full [data-do]', '#full nav button', '.bar-top', '#try', 'body'];
  /** The middle of something that can be pressed, or null. */
  const place = (what, n) => run(`(() => { const list = [...document.querySelectorAll(${JSON.stringify(what)})].filter((el) => { const at = el.getBoundingClientRect(); return at.width && at.bottom > 0 && at.top < innerHeight && at.right > 0 && at.left < innerWidth; }); const el = list[Math.floor(${n} * list.length)]; if (!el) return null; const at = el.getBoundingClientRect(); return [Math.max(2, Math.min(innerWidth - 3, at.left + at.width / 2)), Math.max(2, Math.min(innerHeight - 3, at.top + at.height / 2))]; })()`);
  const mouse = (type, x, y, more = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...more });
  const finger = (type, ...points) => send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const key = async (name, text) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, ...(text ? { text } : {}), windowsVirtualKeyCode: { Enter: 13, Escape: 27, Tab: 9, ArrowLeft: 37, ArrowRight: 39, Home: 36, ' ': 32 }[name] ?? 0 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name }); };
  const press = async (x, y) => { if (touch) { await finger('touchStart', [x, y]); await finger('touchEnd'); } else { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 }); await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 }); } };
  const draw = async ([x, y], [X, Y], slow) => { const many = 5; if (touch) await finger('touchStart', [x, y]); else { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 }); } for (let i = 1; i <= many; i += 1) { const at = [x + (X - x) * i / many, y + (Y - y) * i / many]; if (touch) await finger('touchMove', at); else await mouse('mouseMoved', ...at, { button: 'left', buttons: 1 }); if (slow) await wait(15); } if (touch) await finger('touchEnd'); else await mouse('mouseReleased', X, Y, { button: 'left', clickCount: 1 }); };
  const did = [];
  const DO = [
    [40, async () => { const what = any(WHERE); const at = await place(what, next()); did.push(`press ${what}`); if (at) await press(...at); }],
    [12, async () => { const text = await run('document.activeElement?.localName === "textarea" ? glyph() : ""'); did.push('type'); if (text) await send('Input.insertText', { text }); }],
    [8, async () => { const name = any(['Enter', 'Enter', 'Escape', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', '1', '2', '+', '-', ' ']); did.push(`key ${name}`); await key(name, name === 'Enter' ? '\r' : name.length === 1 && !await run('document.activeElement?.localName === "textarea"') ? name : undefined); }],
    [10, async () => { did.push('the project changes'); await run(`shake(${1 + Math.floor(next() * 4)})`); }],
    [8, async () => { did.push('a word is heard'); await run('window.utter?.()'); }],
    [8, async () => { const what = any(['#road', '#road', '.stage', '.stage', '.bar-top', '.col']); const at = await place(what, next()); did.push(`drag ${what}`); if (at) await draw(at, [at[0] + (next() - 0.5) * 500, at[1] + (next() - 0.3) * 400].map((one) => Math.max(1, one)), next() < 0.5); }],
    [4, async () => { const at = await place('.stage, .col, #road', next()); did.push(touch ? 'pinch' : 'wheel'); if (!at) return; const [x, y] = at; if (!touch) { await mouse('mouseWheel', x, y, { deltaX: 0, deltaY: (next() - 0.5) * 800 }); return; } await finger('touchStart', [x - 30, y], [x + 30, y]); await finger('touchMove', [x - 80, y], [x + 80, y]); await finger('touchEnd'); }],
    [2, async () => { const at = await place('.card, .start, #thr button', next()); did.push('hold'); if (!at) return; if (touch) { await finger('touchStart', at); await wait(450); await finger('touchEnd'); } else { await mouse('mouseMoved', ...at); await wait(300); } }],
    [6, async () => { did.push('wait'); await wait(next() * 250); }],
    [0.6, async () => { did.push('reload'); await run('hear ? 1 : 0') || await load(); }],
  ];
  const sum = DO.reduce((all, [part]) => all + part, 0);
  const fine = (list, step) => assert.deepEqual([...errors, ...list], [], `seed ${SEED}, step ${step}, after: ${did.slice(-12).join(', ')}`);
  /** What the page says of itself. */
  const wrong = (calm) => run(`typeof wrong === 'function' ? wrong(${calm}) : ['the page is gone: ' + location.href]`);
  try {
    await load();
    // Where a press leads out, it leads nowhere here.
    await send('Page.addScriptToEvaluateOnNewDocument', { source: "addEventListener('click', (event) => { if (event.target.closest?.('a[href]')) event.preventDefault(); }, true); window.addEventListener('unhandledrejection', (event) => console.error(String(event.reason?.stack ?? event.reason)));" });
    await load();
    for (let step = 1; step <= STEPS; step += 1) {
      let at = next() * sum; const [, go] = DO.find(([part]) => (at -= part) < 0) ?? DO[0];
      await go();
      if (step % 50) { if (errors.length || step % 10 === 0) fine(await wrong(false), step); continue; }
      // Let it come to rest, and then all has its place.
      for (const until = Date.now() + 7000; (await wrong(true)).length && Date.now() < until;) await wait(150);
      fine(await wrong(true), step);
    }
  } finally { await its.end(); server.closeAllConnections(); server.close(); }
}

test('whatever is pressed, typed or changed on the page, nothing breaks, each card has its place and no answer is lost', (t) => wild(t, false));
test('the same by touch, on a phone', (t) => wild(t, true));

test('the stage of the version that is looked at stands beside the name, never cut, and its label has the room it needs', async (t) => {
  const at = toy({ files: {} }); const its = await browser({ width: 390, height: 844 });
  if (!its) { at.away(); t.skip('no browser on this computer'); return; }
  const server = spawn(process.execPath, [path.join(HERE, 'board.mjs'), at.root, '--here'], { env: { ...at.env, AEP_OPENED: path.join(at.top, 'opened') } });
  try {
    const url = await new Promise((done) => { server.stdout.on('data', (text) => { const found = /http\S+/.exec(text); if (found) done(found[0]); }); });
    await its.send('Page.navigate', { url });
    for (let i = 0; i < 100 && !(await its.run('typeof S !== "undefined" && Boolean(S)').catch(() => false)); i += 1) await new Promise((done) => setTimeout(done, 100));
    const one = (n, more) => ({ name: `i${n}`, label: `Iteration ${n}`, kind: 'was', out: true, tag: `${n}.0.0`, all: 1, done: 1, cards: [{ id: `c${n}`, title: 'A line', col: 3, state: 'done', say: '' }], ...more });
    const wish = { name: 'later', label: 'Later', kind: 'later', all: 1, done: 0, cards: [{ id: 'l', title: 'An idea', col: 0, state: 'next', say: '' }] };
    const LOOK = `(() => { const el = $('stage'); return el.hidden ? null : [el.textContent, el.className, el.dataset.tip]; })()`;
    const shows = (stage, more) => its.run(`take(${JSON.stringify({ id: 'x', name: 'Bakery shop', computer: 'here', current: 'i3', loose: [], iterations: [one(1), one(2, { stage: 'alpha' }), one(3, { kind: 'now', out: undefined, stage }), wish], ...more })}); ${LOOK}`);
    const BETA = ['Beta', 'tag', 'Version 3.0.0 is not out yet.\nPeople begin to rely on it, faults go first'];
    assert.deepEqual(await shows('beta'), BETA);
    const picks = (name) => its.run(`show('${name}'); ${LOOK}`);
    assert.deepEqual(await picks('i2'), ['Alpha', 'tag out', 'Version 2.0.0 is out.\nA few people try it, it may break']);
    assert.equal(await picks('i1'), null, 'nobody wrote its stage'); assert.equal(await picks('later'), null);
    assert.deepEqual(await picks('i3'), BETA);
    assert.deepEqual(await shows(null), ['No stage yet', 'tag', 'Version 3.0.0 is not out yet.\nNobody set it, so it is treated like production']);
    assert.equal(await shows(undefined), null, 'sent by an older AEP: nothing is claimed');
    // A long name gives way, the badge never; the box of its label is as high as its two lines.
    await shows('beta', { name: 'Bakery shop for the whole neighbourhood and beyond' });
    assert.deepEqual(await its.run(`new Promise((done) => { hint($('stage'), 0); setTimeout(() => done([clipped(document.querySelector('h1')), clipped($('stage')) || $('stage').getBoundingClientRect().right > innerWidth, $('tip').offsetHeight]), 600); })`), [true, false, 40]);
    // It comes out: dashed until its number on the line turns green, and then with it.
    const next = { id: 'x', name: 'Bakery shop', computer: 'here', current: 'i4', loose: [], iterations: [one(2, { stage: 'alpha' }), one(3, { stage: 'beta' }), one(4, { kind: 'now', out: undefined, stage: 'production' })] };
    // Watched from the very moment it comes, on a slow computer too, and until the next one is shown.
    const seen = await its.run(`new Promise((done) => { const all = []; const look = () => { const now = [document.querySelector('#road .main .tag').className, $('stage').className, $('stage').textContent].join(); if (all.at(-1) !== now) all.push(now); if (/Production$/.test(now) || Date.now() > end) { clearInterval(at); done(all); } }; const end = Date.now() + 30000; const at = setInterval(look, 20); take(${JSON.stringify(next)}); look(); })`);
    assert.deepEqual(seen, ['tag,tag,Beta', 'tag out settle,tag out settle,Beta', 'tag,tag,Production']);
    assert.deepEqual(its.errors, []);
  } finally { server.kill(); await its.end(); at.away(); }
});

test('a whole round on the open page: a job begins, needs the person, goes in, the iteration is accepted, a feature goes, the next begins', async (t) => {
  const PAGE = (n, lines, next = '') => `# Bakery shop: iteration ${n}, for the street\n\n- agreed: 2027-01-03, ${lines.length} lines\n\n## must\n\n${lines.map((one) => `- ${one}\n`).join('')}\n## next\n\n${next}`;
  const feature = (title, n) => `---\narea: selling\niteration: i${n}\nproof: \`test/a.mjs\`\n---\n# ${title}\n\nA sentence on it.\n`;
  const job = (serves, more = '') => `# The list for the baker\n\n## goal\n\n- serves: ${serves}\n${more}\n## next\n\n- List by hour\n`;
  const at = toy({ files: { '.aep/finish.md': PAGE(2, ['[x] Pay by card. Shown: `test/a.mjs`', '[ ] Orders by hour'], '- a weekly order\n'), '.aep/features/see.md': feature('See all breads', 1), '.aep/features/old.md': feature('A paper list', 1), '.aep/iterations.md': '# Iterations\n\n- i1, accepted 2027-01-01, out as 2.0.0: breads\n', '.aep/project.md': '- check: node check.mjs\n', 'check.mjs': '', 'test/a.mjs': '', 'shop.html': '<h1>shop' } });
  const its = await browser();
  if (!its) { at.away(); t.skip('no browser on this computer'); return; }
  const server = spawn(process.execPath, [path.join(HERE, 'board.mjs'), at.root, '--here'], { env: { ...at.env, AEP_OPENED: path.join(at.top, 'opened') } });
  try {
    const url = await new Promise((done) => { server.stdout.on('data', (text) => { const found = /http\S+/.exec(text); if (found) done(found[0]); }); });
    await its.send('Page.navigate', { url });
    /** The page shows it by itself, the same page all along; what it shows is where each card stands. */
    const shows = async (what, want) => {
      const look = '(typeof cards === "undefined" ? null : { same: window.still ?? 0, name: document.querySelector("#road [aria-pressed=true]")?.textContent ?? "", lanes: Object.fromEntries([...document.querySelectorAll(".col > .card:not(.ghost)")].map((el) => [el.querySelector("b").textContent, `${el.closest("section").querySelector("h2").textContent.replace(/[^A-Za-z].*/, "")}: ${el.querySelector("small")?.textContent ?? ""}`])) })';
      let now; const from = Date.now();
      do { now = await its.run(look).catch(() => null); if (now && Object.entries(want).every(([title, where]) => (where ? where.test(now.lanes[title] ?? '') : !(title in now.lanes)))) { if (what === 'it opens') await its.run('window.still = 1'); else assert.equal(now.same, 1, 'the page was loaded again'); return; } await new Promise((done) => { setTimeout(done, 50); }); } while (Date.now() - from < 8000);
      assert.fail(`${what}: ${JSON.stringify(now)}; ${its.errors.join('; ')}`);
    };
    const TREE = '.aep/worktrees/12-orders'; const write = (name, text) => at.chat.write(name, text); const main = (words) => { at.git('add', '-A'); at.git('commit', '-qm', words); };
    await shows('it opens', { 'Orders by hour': /^Next/, 'Pay by card': /^Done/ });
    at.chat.ran(`git worktree add -q -b 12-orders ${TREE} main`); write(`${TREE}/.aep/jobs/12-orders.md`, job('Orders by hour'));
    await shows('a job begins', { 'Orders by hour': /^Working: List by hour/ });
    write(`${TREE}/.aep/jobs/12-orders.md`, job('Orders by hour', '- needs you: look at the list in shop.html\n'));
    await shows('it needs the person', { 'Orders by hour': /^Checking: Needs your feedback/ });
    write(`${TREE}/.aep/finish.md`, PAGE(2, ['[x] Pay by card. Shown: `test/a.mjs`', '[x] Orders by hour. Shown: `test/a.mjs`'], '- a weekly order\n'));
    write(`${TREE}/.aep/jobs/12-orders.md`, job('Orders by hour'));
    at.chat.ran(`cd ${TREE} && mkdir -p .aep/jobs/done && mv .aep/jobs/12-orders.md .aep/jobs/done/ && git add -A && git commit -qm done`);
    await shows('it is finished, not in yet', { 'Orders by hour': /^Checking: Finished, not in main yet/ });
    at.chat.ran('git merge -q 12-orders'); at.git('worktree', 'remove', '--force', TREE);
    await shows('it went in', { 'Orders by hour': /^Done/, 'Pay by card': /^Done/ });
    // Accepted: its lines become pages, a line says so, and a paper list is no longer needed.
    at.put({ '.aep/finish.md': PAGE(3, ['[ ] A weekly order']), '.aep/features/pay.md': feature('Pay by card', 2), '.aep/features/orders.md': feature('Orders by hour', 2) });
    fs.appendFileSync(path.join(at.root, '.aep/iterations.md'), '- i2, accepted 2027-02-01, not out yet: paying\n'); fs.rmSync(path.join(at.root, '.aep/jobs/done/12-orders.md')); main('accepted');
    await shows('the next iteration begins', { 'A weekly order': /^Next/, 'Orders by hour': null });
    const old = () => its.run('S.iterations.filter((one) => one.cards.length).map((one) => `${one.label}: ${one.cards.map((card) => card.title).sort().join(", ")}`).join("; ")');
    assert.equal(await old(), 'Iteration 1: A paper list, See all breads; Iteration 2: Orders by hour, Pay by card; Iteration 3: A weekly order');
    fs.rmSync(path.join(at.root, '.aep/features/old.md')); main('no more paper');
    for (const until = Date.now() + 8000; /paper/.test(await old()) && Date.now() < until;) await new Promise((done) => { setTimeout(done, 50); });
    assert.equal(await old(), 'Iteration 1: See all breads; Iteration 2: Orders by hour, Pay by card; Iteration 3: A weekly order');
    at.chat.ran('git worktree add -q -b 13-week .aep/worktrees/13-week main'); write('.aep/worktrees/13-week/.aep/jobs/13-week.md', job('A weekly order'));
    await shows('its first job begins', { 'A weekly order': /^Working: List by hour/ });
    assert.deepEqual(its.errors, []);
  } finally { server.kill(); await its.end(); at.away(); }
});
