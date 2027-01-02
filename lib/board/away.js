// The board away from its computer: a page of the project's own in Claude. A program on the computer saves what it shows into a
// private Sheet, a sheet for each project, a column for each computer. This page only reads it, and brings what the person answers to the chat.
(async () => {
  const [docs, chat] = await Promise.all([claude.use('mcp'), claude.use('comments')]);
  const bar = make('div'); bar.id = 'away'; bar.hidden = true;
  const line = make('p'); line.setAttribute('role', 'status');
  const press = make('button'); press.hidden = true; press.className = 'press';
  bar.append(line, press);
  document.querySelector('header').before(bar);
  document.head.append(make('style', '#away{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:0 0 12px;font-size:14px;color:var(--mut)}#away[hidden],#away [hidden],.press[hidden]{display:none}#away p{margin:0}#none .press{margin-top:12px}.press{font:inherit;color:var(--ink);background:none;border:1px solid var(--line);border-radius:8px;min-height:34px;padding:4px 10px}@media(pointer:coarse){.press{min-height:44px}}'));
  let problem = '';
  let got = false;
  let rows = [];
  let drawn = '';

  function show() {
    const state = join(rows);
    const text = state && JSON.stringify(state);
    if (text && drawn !== text) { document.getElementById('none').hidden = true; drawn = text; try { take(state); } catch { problem ||= 'This board could not be read.'; } }
    // How old it is always stands there, and where something should have come since, that too.
    const at = Math.max(0, ...rows.map((one) => one.at));
    const lost = drawn && Date.now() - at > QUIET && rows.some((one) => one.works);
    line.textContent = drawn ? [problem, lost ? `Nothing has come from your computer since ${clock(at)}. Work that went on then may have ended.` : `From your computer, as of ${clock(at)}`].filter(Boolean).join(' ') : '';
    document.body.classList.toggle('bare', !drawn);
    if (!drawn) {
      document.getElementById('cols').classList.add('still');
      const [title, more] = problem ? ['The board can’t be shown', problem] : got ? ['Nothing here yet', 'It fills by itself once Claude works in this project on your computer. What a chat in the cloud does shows once it is in main.'] : ['', ''];
      const none = document.getElementById('none');
      none.children[0].textContent = title; none.children[1].textContent = more; none.hidden = !title;
    }
    // A press stands where its reason does.
    const where = drawn ? bar : document.getElementById('none');
    if (press.parentNode !== where) where.append(press);
    bar.hidden = !line.textContent && (press.hidden || !drawn);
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

  if (!docs) { problem = 'Sign in to Claude to see your board.'; show(); return; }
  if (!SHEET) { problem = 'It was put up without its data. Ask Claude: "Set up the Board for this project".'; show(); return; }
  const unpack = async (text) => JSON.parse(await new Response(new Blob([Uint8Array.from(atob(text), (one) => one.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
  /** One computer's column: its first cell says how many parts follow. */
  async function column(cells) {
    const text = (i) => String(cells[i] ?? '').replace(/^'/, '');
    let head; try { head = JSON.parse(text(0)); } catch { return null; }
    try { return { ...head, state: await unpack(Array.from({ length: head.parts }, (_, i) => text(i + 1)).join('')) }; } catch { return head; }
  }
  async function taken(result) {
    // A notice can stand before the answer.
    const answer = [result.payload, ...(result.content ?? []).map((one) => one.text)].map((one) => { try { return typeof one === 'string' ? JSON.parse(one) : one; } catch { return null; } }).find((one) => one?.value?.rows ?? one?.rows);
    const its = (answer?.value ?? answer)?.rows;
    if (!its) throw new Error('no rows');
    const wide = Math.max(0, ...Object.values(its).map((row) => row.length));
    const all = await Promise.all(Array.from({ length: wide }, (_, i) => column(Array.from({ length: 200 }, (__, n) => its[n + 1]?.[i]))));
    rows = all.filter((one) => one && one.at > Date.now() - 60 * 86_400_000); // a computer that is no longer used
    got = true;
    problem = rows.length && rows.every((one) => !one.state) ? 'This board could not be read.' : '';
  }
  const ask = { ref: { object: 'node', id: SHEET.node }, container: { kind: 'project', id: SHEET.id }, engine: 'workbook', payload: { kind: 'readCells', sheet: SHEET.name, range: 'A1:J200' } };
  const WHY = {
    approval_required: 'Claude needs your OK before this page may read its data.', not_in_manifest: 'This page was not allowed to read from Claude Docs, where its data is.', consent_required: 'This page was not allowed to read from Claude Docs, where its data is.',
    needs_reauth: 'Claude Docs wants you to sign in again: Claude’s settings, Connectors.', server_not_connected: 'Claude Docs is switched off for you, and the data is there: Claude’s settings, Connectors.',
  };
  function failed(error) {
    clearTimeout(slow);
    problem = WHY[error.code] ?? (drawn ? 'Claude does not answer just now.' : `Claude Docs does not answer: ${error.message}`);
    if (/^(approval_required|not_in_manifest|consent_required)$/.test(error.code)) {
      press.textContent = 'Allow'; press.hidden = false;
      press.onclick = () => { press.hidden = true; docs.callTool('Claude Docs', 'read', ask).then(came, failed); };
    }
    show();
  }
  const came = (result) => taken(result).then(() => { clearTimeout(slow); if (press.textContent === 'Allow') press.hidden = true; show(); }, () => { clearTimeout(slow); problem = 'This board could not be read.'; show(); });
  const slow = setTimeout(() => { if (!got && !problem) { problem = 'Claude does not answer yet.'; show(); } }, 10_000);
  docs.watchTool('Claude Docs', 'read', ask, (event) => (event.type === 'data' ? came(event.result) : failed(event.error)), { refetchInterval: 30_000 });
})();
