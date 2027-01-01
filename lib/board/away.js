// The board away from its computer: a page of the project's own in Claude. A chat that works in the project writes what it shows,
// one document for each computer, `boards/<computer>`. This page only reads them, and brings what the person answers to that chat.
(async () => {
  const [db, chat] = await Promise.all([claude.use('db'), claude.use('comments')]);
  const bar = make('div'); bar.id = 'away'; bar.hidden = true;
  const line = make('p'); line.setAttribute('role', 'status');
  const press = make('button'); press.hidden = true;
  bar.append(line, press);
  document.querySelector('header').before(bar);
  document.head.append(make('style', '#away{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:0 0 12px;font-size:14px;color:var(--mut)}#away[hidden],#away [hidden]{display:none}#away p{margin:0}#away button{font:inherit;color:var(--ink);background:none;border:1px solid var(--line);border-radius:8px;min-height:34px;padding:4px 10px}@media(pointer:coarse){#away button{min-height:44px}}'));
  let problem = '';
  let got = false;
  let rows = [];
  let drawn = '';

  function show() {
    const state = join(rows);
    const text = state && JSON.stringify(state);
    if (text && drawn !== text) { document.getElementById('none').hidden = true; drawn = text; try { take(state); } catch { problem ||= 'This board could not be read.'; } }
    // It is as new as the last chat that wrote, and always says so.
    line.textContent = drawn ? problem || `As of ${clock(Math.max(0, ...rows.map((one) => one.at)))}` : '';
    document.body.classList.toggle('bare', !drawn);
    if (!drawn) {
      document.getElementById('cols').classList.add('still');
      const [title, more] = problem ? ['The board can’t be shown', problem] : got ? ['Nothing here yet', 'It fills by itself once Claude works in this project on your computer.'] : ['', ''];
      const none = document.getElementById('none');
      none.firstChild.textContent = title; none.lastChild.textContent = more; none.hidden = !title;
    }
    bar.hidden = press.hidden && !line.textContent;
  }
  setInterval(show, 20_000);

  // A comment holds 4 KiB. A longer text becomes one thread, and only its last part goes to Claude, so that it stays one prompt.
  function parts(text) {
    const all = [''];
    for (const row of text.split(/(?<=\n)/)) for (const piece of row.match(/[^]{1,900}/gu) ?? []) {
      if (new TextEncoder().encode(all.at(-1) + piece).length > 3900) all.push('');
      all[all.length - 1] += piece;
    }
    return all.filter((one) => one.trim());
  }
  if (chat) {
    door = { listen: null, send: (text) => new Promise((done) => {
      const left = parts(text);
      let threadId;
      let busy = false;
      const send = async () => {
        if (busy) return;
        busy = true;
        try {
          const can = await chat.canSendToClaude();
          if (can !== 'available') throw new Error(can);
          const at = threadId ? null : await chat.anchorFor(document.querySelector('header'));
          // What arrived is not sent a second time when it is tried again.
          while (left.length) {
            const to = threadId ? { threadId, text: left[0] } : { anchor: at, text: left[0] };
            if (left.length === 1) await chat.sendToClaude(to);
            else if (threadId) await chat.reply(threadId, left[0]);
            else threadId = (await chat.create(to)).threadId;
            left.shift();
          }
          press.hidden = true; show(); done(true);
        } catch {
          // It may need a press of its own.
          press.textContent = 'Send my answers to Claude'; press.hidden = false; press.onclick = send; show();
        } finally { busy = false; }
      };
      send();
    }) };
  }

  if (!db) { problem = 'Sign in to Claude to see your board.'; show(); return; }
  const slow = setTimeout(() => { problem = 'Claude does not answer yet.'; show(); }, 10_000);
  let later;
  db.collection('boards').onSnapshot((all) => {
    clearTimeout(slow); problem = ''; got ||= !all.metadata.fromCache;
    rows = all.docs.map((one) => one.data()).filter((its) => its.at > Date.now() - 60 * 86_400_000) // a computer that is no longer used
      .map((its) => { try { return { ...its, state: JSON.parse(its.text) }; } catch { return its; } });
    if (rows.length && rows.every((one) => !one.state)) problem = 'This board could not be read.';
    clearTimeout(later); later = setTimeout(show, 50); // several computers at once are one change
  }, (error) => { clearTimeout(slow); problem = `The board can't be read: ${error.message}`; show(); });
})();
