let hear = null; // who listens now. Within one card the talk goes on from picture to spot; another card ends it, as do the arrow, typing, and the stop button
const split = (text) => text.trim().split(/\s+/).filter(Boolean);
/** The words go to what is open. After a move those of the next half second still belong to what was left. */
function listen(first) {
  let port = first; let old = null; let cut = 0; let all = ''; let timer; let over = false; let stop;
  const rest = () => (cut ? split(all).slice(cut).join(' ') : all);
  const settle = () => { clearTimeout(timer); if (!old) return; const was = old; old = null; was.take(rest()); was.end(); cut = split(all).length; };
  const end = (why = '') => { if (over) return; over = true; settle(); if (rest()) port.take(rest()); hear = null; port.end(why); };
  const halt = async () => { try { await (await stop)?.(); } catch { /* it has ended */ } };
  /** At once: what was heard stays as it stands there. */
  const leave = () => { if (over) return; over = true; clearTimeout(timer); old?.end(); hear = null; port.end(); halt(); };
  hear = {
    on: false, ends: false, leave,
    /** Takes back what was heard. */
    cancel() { port.undo(); leave(); },
    to(next) { settle(); old = port; port = next; port.draw(); timer = setTimeout(settle, 500); },
    /** Patiently: the last words are still to come in. */
    async stop() { hear.ends = true; port.ending(); await Promise.race([halt(), new Promise((go) => setTimeout(go, 1500))]); end(); },
  };
  port.draw();
  const on = (text, final = false) => { if (over) return; hear.on = true; if (!text) { port.draw(); return; } all = text; if (final) { (old ?? port).take(rest()); all = ''; cut = 0; } else (old ?? port).hint(rest()); };
  try { stop = door.listen(on, end); Promise.resolve(stop).catch(() => end('That didn’t work. Press the microphone to try again.')); } catch { end('That didn’t work. Press the microphone to try again.'); }
}
/** Each word that arrives lifts the line; silence is dots. The page never gets the sound itself. */
function wave(canvas) {
  const bars = []; let up = 0; let done = false; let last = 0;
  const tick = (now) => {
    if (done) return;
    requestAnimationFrame(tick);
    if (now - last < 70) return;
    last = now;
    const [w, h, d] = [canvas.clientWidth, canvas.clientHeight, devicePixelRatio || 1]; const n = Math.floor(w / 6);
    if (!n) return;
    if (canvas.width !== Math.round(w * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    bars.push(up > 0.05 ? up * (0.45 + Math.random() * 0.55) : 0); up *= 0.86; while (bars.length > n) bars.shift();
    const pen = canvas.getContext('2d');
    pen.setTransform(d, 0, 0, d, 0, 0); pen.clearRect(0, 0, w, h); pen.fillStyle = getComputedStyle(canvas).color;
    for (let i = 0; i < n; i++) { const high = Math.max(2, (bars[bars.length - n + i] || 0) * (h - 4)); pen.beginPath(); pen.roundRect(i * 6 + 2, (h - high) / 2, 2, high, 1); pen.fill(); }
  };
  requestAnimationFrame(tick);
  return { hit: (by) => { up = Math.min(1, Math.max(up, 0.45) + by); }, end: () => { done = true; } };
}
const MIC = '<path d="M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>';
/** The box as in the app: type, or press the microphone and talk. The arrow saves, and stands there only where there is an answer. Enter does the same. */
function box(hint, text, put, next) {
  const form = make('form', '', 'say'); const [inside, wrap, acts] = [make('div', '', 'in'), make('div', '', 'wr'), make('div', '', 'acts')];
  const area = make('textarea'); area.rows = 1; area.placeholder = hint; area.setAttribute('aria-label', hint); area.value = text; area.dir = 'auto';
  const heard = make('div', '', 'hears'); const why = make('span', '', 'why'); why.setAttribute('role', 'status');
  const go = button('Save', '<path d="M12 19V5.5M6 11.5l6-6 6 6"/>', '', 'send'); go.type = 'submit'; go.hidden = true;
  wrap.append(area, heard); inside.append(wrap, acts); form.append(inside, why);
  const fit = () => {
    if (!area.value) form.classList.remove('tall');
    area.style.height = 'auto';
    if (area.value && area.scrollHeight > 30 && !form.classList.contains('tall')) { form.classList.add('tall'); area.style.height = 'auto'; }
    area.style.height = `${Math.min(area.scrollHeight, 154)}px`;
  };
  const set = () => { fit(); count(); };
  let typed = null;
  if (door?.listen) {
    const wire = make('canvas', '', 'wave'); const mic = button('Dictate', MIC, '', 'mic'); const stop = button('Stop dictating', '', '', 'stop'); stop.append(make('i'));
    for (const its of [mic, stop]) hints(its, its.getAttribute('aria-label'), false);
    acts.append(wire, mic, stop);
    // This box as the place where words land: where the cursor is, not only at the end.
    const port = () => {
      const was = [area.value, area.selectionStart];
      let [before, after, guess] = [area.value.slice(0, area.selectionStart), area.value.slice(area.selectionEnd), ''];
      const moves = wave(wire); let heardAny = false;
      const join = (words) => (!before || /\s$/.test(before) ? words.replace(/^\s+/, '') : words && !/^[\s.,!?;:،؟]/.test(words) ? ` ${words}` : words);
      const show = () => {
        const sure = before + join(guess); const gap = heardAny && after && !/\s$/.test(sure) && !/^[\s.,!?;:،؟]/.test(after) ? ' ' : ''; area.value = sure + gap + after; area.setSelectionRange(sure.length, sure.length); put(area.value);
        const caret = make('b');
        if (area.value) heard.replaceChildren(before, make('i', join(guess)), caret, area.value.slice(sure.length)); else heard.replaceChildren(caret, make('em', hear?.on ? 'Listening…' : 'One moment…'));
        heard.scrollTop = Math.max(0, caret.offsetTop - heard.clientHeight + 30);
        set();
      };
      typed = () => hear?.leave();
      form.classList.add('live'); why.textContent = '';
      return {
        draw: show,
        hint(words) { if (words.length !== guess.length) moves.hit(0.25 + Math.min(0.4, Math.abs(words.length - guess.length) / 20)); guess = words; heardAny ||= Boolean(words); show(); },
        take(words) { before += join(words); guess = ''; heardAny ||= Boolean(words); show(); },
        undo() { area.value = was[0]; area.setSelectionRange(was[1], was[1]); put(was[0]); },
        ending() { form.classList.add('ending'); },
        end(text) { moves.end(); typed = null; form.classList.remove('live', 'ending'); why.textContent = text || ''; if (form.isConnected) set(); },
      };
    };
    form.carry = () => { if (hear && !hear.ends) hear.to(port()); };
    mic.onclick = async () => { area.focus({ preventScroll: true }); await hear?.stop(); listen(port()); };
    stop.onclick = () => { hear?.stop(); area.focus({ preventScroll: true }); };
  }
  acts.append(go);
  area.oninput = () => { put(area.value); why.textContent = ''; typed?.(); set(); };
  area.onkeydown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); next(); } else if (event.key === 'Escape' && hear) { event.preventDefault(); event.stopPropagation(); hear.cancel(); } else if (!area.value && /^[1-9]$/.test(event.key) && !$('full').open && pick(0, Number(event.key) - 1)) event.preventDefault();
  };
  form.onsubmit = (event) => { event.preventDefault(); next(); };
  form.onclick = (event) => { if (!event.target.closest('button, textarea')) area.focus(); };
  form.ready = () => { set(); form.carry?.(); };
  return form;
}
const typing = () => !matchMedia('(pointer:coarse)').matches;
