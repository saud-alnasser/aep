// The board away from its computer. Where this page is installed as an app, it starts lib/feed.mjs and writes what that says;
// every other device reads. Each computer has one document for each project, `boards/<project>--<computer>`, and writes no other.
(async () => {
  const BEAT = 60_000; // the sender says at least this often that it is there
  const [db, desktop] = await Promise.all([claude.use('db'), claude.use('desktop')]);
  const bar = make('div'); bar.id = 'away'; bar.hidden = true;
  const pick = make('select'); pick.setAttribute('aria-label', 'Project'); pick.hidden = true;
  const line = make('p'); line.setAttribute('role', 'status');
  const press = make('button'); press.hidden = true;
  bar.append(pick, line, press);
  document.querySelector('header').before(bar);
  const style = make('style', '#away{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:0 0 12px;font-size:14px;color:var(--mut)}#away[hidden],#away [hidden]{display:none}#away p{margin:0}#away :is(select,button){font:inherit;color:var(--ink);background:var(--lane);border:1px solid var(--line);border-radius:8px;min-height:40px;padding:0 12px}.bare :is(#key,#road,.head){visibility:hidden}');
  document.head.append(style);
  let problem = '';
  let got = false;
  const boards = new Map(); // project: the rows of its computers
  let drawn = '';
  let later;
  const last = { get: () => { try { return localStorage.getItem('board project'); } catch { return null; } }, set: (name) => { try { localStorage.setItem('board project', name); } catch { /* kept nowhere */ } } };
  // A project's own page names it, and then no other one is ever shown in its place.
  let fixed = decodeURIComponent(location.hash.slice(1));
  let name = fixed || last.get();

  function show() {
    const names = [...boards.keys()].sort();
    if (!boards.has(name) && !fixed) name = names[0];
    if (names.join() !== [...pick.options].map((one) => one.value).join()) pick.replaceChildren(...names.map((one) => new Option(one, one)));
    pick.hidden = Boolean(fixed) || names.length < 2;
    if (name) pick.value = name;
    const rows = boards.get(name) ?? [];
    const state = join(rows);
    if (state) state.id = name;
    const text = state && JSON.stringify(state);
    if (text && drawn !== text) { document.getElementById('none').hidden = true; drawn = text; try { take(state); } catch { problem ||= 'This board could not be read.'; } }
    const at = Math.max(0, ...rows.map((one) => one.at));
    const late = rows.length && Date.now() - at > QUIET;
    const wrong = problem || rows.find((one) => one.trouble)?.trouble || '';
    line.textContent = drawn ? wrong || (late ? `Last heard from ${rows.map((one) => one.place).join(', ')} ${clock(at)}` : '') : '';
    // Nothing to show yet: one thing in the middle says what is missing, where a new project has its question.
    document.body.classList.toggle('bare', !drawn);
    if (!drawn) document.getElementById('cols').classList.add('still');
    if (!drawn) {
      const [title, text] = wrong ? ['The board can’t be shown', wrong] : !got ? ['', ''] : boards.size ? [`No board for ${name} yet`, 'It comes by itself once Claude works in this project on your computer.'] : ['Your computer has sent nothing yet', 'Open “Boards” in the Claude app there and press “Send my boards from this computer”.'];
      const none = document.getElementById('none');
      none.firstChild.textContent = title; none.lastChild.textContent = text; none.hidden = !title;
    }
    bar.hidden = pick.hidden && press.hidden && !line.textContent;
  }
  pick.onchange = () => { name = pick.value; last.set(name); show(); };
  setInterval(show, 20_000);
  addEventListener('hashchange', () => { fixed = decodeURIComponent(location.hash.slice(1)); name = fixed || name; show(); });
  // Shown inside a project's own small page, that one brings what they said into the project's chat. By itself this page can't.
  const embed = await claude.use('embed');
  const asked = new Map();
  if (embed?.onInput && embed.input()) {
    embed.onInput((its) => { asked.get(its?.heard)?.(its?.ok); });
    // It says at once that it has the text. Without that word it isn't there; with it, it may wait for a press, and nothing is sent twice.
    door = { listen: null, send: (text) => new Promise((done) => { const id = crypto.randomUUID(); const wait = setTimeout(() => { asked.delete(id); done(false); }, 15_000); asked.set(id, (ok) => { clearTimeout(wait); if (typeof ok === 'boolean') { asked.delete(id); done(ok); } }); embed.emit({ say: text, id }); }) };
  }
  if (!db) { problem = 'Sign in to Claude to see your board.'; show(); return; }
  const slow = setTimeout(() => { problem = 'Claude does not answer yet.'; show(); }, 10_000);
  db.collection('boards').onSnapshot((all) => {
    clearTimeout(slow); problem = ''; got ||= !all.metadata.fromCache;
    boards.clear();
    for (const one of all.docs) {
      const its = one.data();
      if (Date.now() - its.at > 14 * 86_400_000) continue; // a computer that is no longer used
      try { its.state = its.text && JSON.parse(its.text); } catch { its.trouble ??= 'This board could not be read.'; }
      if (!boards.has(its.project)) boards.set(its.project, []);
      boards.get(its.project).push(its);
    }
    clearTimeout(later); later = setTimeout(show, 50); // several computers at once are one change
  }, (error) => { clearTimeout(slow); problem = `The board can't be read: ${error.message}`; show(); });

  if (!desktop?.childProcess) {
    const state = await desktop?.install?.state().catch(() => null);
    if (state === 'available') {
      press.textContent = 'Install on this computer'; press.hidden = false; show();
      press.onclick = () => desktop.install.request().then((its) => { if (its === 'installed') { press.hidden = true; show(); } }, () => {});
    }
    return;
  }

  // From here on this is the sender. One write at a time for each project, always the newest.
  const next = new Map();
  const sent = new Map();
  const busy = new Set();
  async function send(key) {
    if (busy.has(key)) return;
    busy.add(key);
    while (next.has(key)) {
      const one = next.get(key); next.delete(key);
      try {
        if (one.gone) { await db.doc(`boards/${key}`).delete(); sent.delete(key); } else { const its = { at: Date.now(), ...one }; await db.doc(`boards/${key}`).set(its); sent.set(key, one); }
        if (problem) { problem = ''; show(); }
      } catch (error) {
        problem = `Could not send just now: ${error.message}`; show();
        if (!next.has(key)) next.set(key, one);
        await new Promise((done) => { setTimeout(done, 10_000); });
      }
    }
    busy.delete(key);
  }
  const put = (key, one) => { next.set(key, one); send(key); };
  // Only what is really being read is said to be so: without the reader, or in trouble, a board grows old as it is.
  let reads = false;
  setInterval(() => { if (reads) for (const [key, one] of sent) if (!next.has(key) && !one.trouble) put(key, one); }, BEAT);
  const known = new Map(); // when each board was last read whole
  function start() {
    press.hidden = true; show();
    let rest = '';
    let wrong = '';
    const its = desktop.childProcess.spawn('node', ['feed.mjs'], { cwd: '~/.aep/six/lib' });
    reads = true;
    its.stdout.on('data', (part) => {
      const rows = (rest + part).split('\n'); rest = rows.pop();
      for (const row of rows) { let one; try { one = JSON.parse(row); } catch { continue; } const key = `${one.name}--${one.place}`; const its = { project: one.name, place: one.place }; if (one.state) known.set(key, Date.now()); put(key, one.gone ? { gone: true } : one.state ? { ...its, main: one.main, text: JSON.stringify(one.state) } : { ...sent.get(key), ...its, trouble: one.trouble, at: known.get(key) ?? 0 }); }
    });
    its.stderr.on('data', (part) => { wrong = (wrong + part).slice(-300); });
    let over = false;
    const end = (why) => { if (over) return; over = true; reads = false; problem = why; press.textContent = 'Start again'; press.hidden = false; press.onclick = () => { problem = ''; start(); }; show(); };
    its.on('error', (error) => end(/^EPERM/.test(error.message) ? 'This app may not read your projects yet.' : `It did not start: ${error.message}`));
    its.on('exit', () => end(`It stopped. ${wrong}`));
  }
  // Asking needs a press; once allowed it starts by itself.
  if (await desktop.permissions.state('full-access').catch(() => null) === 'granted') start();
  else { press.textContent = 'Send my boards from this computer'; press.hidden = false; press.onclick = start; show(); }
})();
