let hear = null; // who listens now. Within one card the talk goes on from picture to spot; another card ends it, as do the arrow and the stop button. Typing doesn't
let free = Promise.resolve(); // kept once the one before has really closed: its end would end the next one
const split = (text) => text.trim().split(/\s+/).filter(Boolean);
/** The words go to what is open. After a move those of the next half second still belong to what was left. */
function listen(first) {
  let port = first; let old = null; let cut = 0; let all = ''; let timer; let over = false; let stop;
  const blue = setTimeout(() => { if (!hear?.on) port.blue(false); }, 150);
  const lost = setTimeout(() => { if (!over && !hear.on) { const its = port; leave(); its.end('The dictation isn’t connecting. What you wrote is kept. Press the microphone to try again.'); } }, 15000);
  const rest = () => (cut ? split(all).slice(cut).join(' ') : all);
  const settle = () => { clearTimeout(timer); if (!old) return; const was = old; old = null; was.take(rest()); was.end(); cut = split(all).length; };
  const end = (why = '') => { if (over) return; over = true; clearTimeout(blue); clearTimeout(lost); settle(); if (rest()) port.take(rest()); hear = null; port.end(why); };
  const halt = async () => { try { await (await stop)?.(); } catch { /* it has ended */ } };
  /** At once: what was heard stays as it stands there. */
  const leave = () => { if (over) return; over = true; for (const one of [blue, lost, timer]) clearTimeout(one); old?.end(); hear = null; port.end(); free = Promise.race([halt(), new Promise((go) => setTimeout(go, 1500))]); };
  hear = {
    on: false, ends: null, leave,
    /** Takes back what was heard. */
    cancel() { port.undo(); leave(); },
    /** What was heard so far has its place; the next words are new ones. */
    hold() { settle(); cut = split(all).length; },
    get of() { return port.of; },
    /** The box of something that is talked of, or was a moment ago, is made anew: what was heard so far has its place before that. */
    back(of) { if (port.of === of || old?.of === of) hear.hold(); },
    /** The same thing in a new box: the talk goes on there, also where it is just ending. */
    again(next) { port.end(); port = next; port.draw(); if (hear.ends) port.ending(); },
    to(next) { settle(); old = port; port = next; port.draw(); timer = setTimeout(settle, 500); },
    /** Patiently: the last words are still to come in. */
    stop: () => hear.ends ??= (async () => { port.ending(); await Promise.race([halt(), new Promise((go) => setTimeout(go, 2500))]); end(); })(),
  };
  port.draw();
  const on = (text, final = false) => { if (over) return; if (!hear.on) { hear.on = true; port.blue(false); } if (!text) { port.draw(); return; } all = text; if (final) { (old ?? port).take(rest()); all = ''; cut = 0; } else (old ?? port).hint(rest()); };
  free.then(() => (over ? null : stop = door.listen(on, end))).catch(() => end('That didn’t work. Press the microphone to try again.'));
}
/** Sent while talking: the words turn certain and stand for a moment before the box folds. */
const seen = () => (still.matches ? null : new Promise((on) => setTimeout(on, 150)));
/** A phone has a box of its own, as in the app there: a pill with round buttons, and the keyboard stays away while one talks. */
const hand = matchMedia('(pointer:coarse) and (max-width:560px)');
/** A dot enters beside the button every 83 ms and slides on evenly; each word that arrives lifts it. The page never gets the sound itself. */
function wave(canvas, on) {
  const phone = hand.matches; const [STEP, GAP, WIDE] = phone ? [83, 5.9, 3] : [83, 6.6, 2]; const bars = phone ? Array(90).fill(0) : []; let up = 0; let done = false; let last = 0;
  const tick = (now) => {
    if (done) return;
    requestAnimationFrame(tick);
    if (!on()) { last = now; if (!phone) return; }
    const [w, h, d] = [canvas.clientWidth, canvas.clientHeight, devicePixelRatio || 1];
    if (!w) return;
    last ||= now; if (now - last > 2000) last = now - STEP;
    for (; now - last >= STEP; last += STEP) { bars.push(up > 0.06 ? up * (Math.random() < 0.22 ? 0.12 : 0.35 + Math.random() * 0.65) : 0); up *= 0.84; if (bars.length > (phone ? 90 : w / GAP + 2)) bars.shift(); }
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    const pen = canvas.getContext('2d'); const past = still.matches ? 0 : (now - last) / STEP * GAP;
    pen.setTransform(d, 0, 0, d, 0, 0); pen.clearRect(0, 0, w, h); pen.fillStyle = getComputedStyle(canvas).color;
    bars.forEach((bar, i) => {
      const x = w - 2 - (bars.length - 1 - i) * GAP - past; const high = Math.max(WIDE, bar * (h - 1));
      if (x < 0) return;
      pen.globalAlpha = Math.min(1, x / 12) * (phone && bar < 0.05 ? 0.62 : 1); pen.beginPath(); pen.roundRect(x, (h - high) / 2, WIDE, high, WIDE / 2); pen.fill();
    });
  };
  requestAnimationFrame(tick);
  return { hit: (by) => { up = Math.min(1, Math.max(up, 0.5) + by); }, end: () => { done = true; } };
}
const MIC = '<path class="cap" d="M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3z"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>';
/** What turns on the arrow of a phone while the last words come in. */
const rays = () => draw(Array.from({ length: 8 }, (_, i) => `<path d="M12 3.5v4" opacity="${0.25 + 0.75 * i / 7}" transform="rotate(${i * 45} 12 12)"/>`).join(''), 24, 'rays');
/** The box as in the app: type, or press the microphone and talk, or both: the words come in where the cursor is. What is not certain yet is slanted. The arrow saves, and stands there only where there is an answer. Enter does the same. `of` names what it is about. */
function box(of, hint, text, put, next) {
  const form = make('form', '', 'say'); const [inside, wrap, acts] = [make('div', '', 'in'), make('div', '', 'wr'), make('div', '', 'acts')];
  const area = make('textarea'); area.rows = 1; area.placeholder = hint; area.setAttribute('aria-label', hint); area.value = text; area.dir = 'auto';
  const heard = make('div', '', 'hears'); const why = make('span', '', 'why'); why.setAttribute('role', 'status');
  const save = button('Save', '<path d="M12 19V5.5M6 11.5l6-6 6 6"/>', '', 'send'); save.type = 'submit'; save.hidden = true; save.append(rays());
  wrap.append(area, heard); inside.append(wrap, acts); form.append(inside, why);
  // It grows and shrinks with what it holds.
  let tall = 0; let grows = null;
  const grow = () => {
    const was = grows ? form.getBoundingClientRect().height : tall; grows?.cancel(); tall = form.offsetHeight;
    grows = was && Math.abs(was - tall) > 1 ? go(form, [{ height: `${was}px`, overflow: 'hidden' }, { height: `${tall}px`, overflow: 'hidden' }], 'box') : null;
    if (grows) { const its = grows; its.onfinish = () => { if (grows === its) grows = null; }; }
  };
  const fit = () => {
    if (form.classList.contains('live')) { grow(); return; }
    if (!area.value) form.classList.remove('tall');
    area.style.height = 'auto';
    if (area.value && area.scrollHeight > 30 && !form.classList.contains('tall')) { form.classList.add('tall'); area.style.height = 'auto'; }
    area.style.height = `${Math.min(area.scrollHeight, 154)}px`;
    grow();
  };
  const set = () => { fit(); count(); };
  let typed = null; let moved = null;
  if (door?.listen) {
    const wire = make('canvas', '', 'wave'); const mic = button('Dictate', MIC, '', 'mic'); const stop = button('Stop dictating', '', '', 'stop'); stop.append(make('i')); mic.append(make('i', '', 'ring'));
    const names = (its, word) => { its.setAttribute('aria-label', word); hints(its, word, false); };
    names(mic, 'Dictate'); names(stop, 'Stop dictating');
    const drop = button('Cancel dictating', '<path d="M6 6l12 12M18 6L6 18"/>', '', 'drop'); drop.onclick = () => hear?.cancel();
    acts.append(drop, wire, make('span', 'Transcribing…', 'late'), mic, stop);
    // A press on a button leaves the phone's keyboard as it is.
    acts.onmousedown = (event) => { if (hand.matches && document.activeElement === area) event.preventDefault(); };
    // This box as the place where words land: where the cursor is, not only at the end.
    const port = () => {
      const was = [area.value, area.selectionStart];
      let [before, after, guess, soft] = [area.value.slice(0, area.selectionStart), area.value.slice(area.selectionEnd), '', null];
      const moves = wave(wire, () => hear?.on);
      let folded = false; let over = false;
      const fold = () => { if (folded || over) return; folded = true; if (hand.matches) { form.classList.remove('join'); form.classList.add('busy'); set(); return; } form.classList.remove('live', 'join'); form.classList.add('closing'); mic.classList.add('on'); set(); };
      let said = false; // since the cursor stands here
      const join = (words) => (!before || /\s$/.test(before) ? words.replace(/^\s+/, '') : words && !/^[\s.,!?;:،؟]/.test(words) ? ` ${words}` : words);
      const show = () => {
        const more = join(guess); const gap = said && /^[\p{L}\p{N}]/u.test(after) && !/\s$/.test(before + more) ? ' ' : ''; const whole = before + more + gap + after; const at = before.length + more.length;
        form.classList.toggle('join', !folded && !hear?.on); names(mic, hear && !hear.on ? 'Stop dictating' : 'Dictate');
        if (area.value !== whole) area.value = whole;
        if (area.selectionStart !== at || area.selectionEnd !== at) area.setSelectionRange(at, at);
        put(whole); form.classList.toggle('words', Boolean(whole.trim()));
        const caret = make('b'); if (soft && soft[1] > before.length) soft = null;
        if (whole) heard.replaceChildren(...(soft ? [before.slice(0, soft[0]), make('i', before.slice(...soft)), before.slice(soft[1])] : [before]), make('i', more), caret, gap + after); else heard.replaceChildren(caret, make('em', hear?.on ? 'Listening…' : 'Connecting…'));
        heard.scrollTop = Math.max(0, caret.offsetTop - heard.clientHeight + 30);
        set();
      };
      // They typed, or put the cursor elsewhere: what was heard stays, and the next words come in at the cursor.
      typed = () => {
        const sure = before + join(guess); const now = area.value; const at = area.selectionEnd;
        if (guess.trim() && now.startsWith(sure)) soft = [before.length, sure.length];
        hear?.hold(); guess = ''; said = false; before = now.slice(0, at); after = now.slice(at); show();
      };
      moved = () => { if (area.selectionStart === area.selectionEnd && area.selectionEnd !== (before + join(guess)).length) typed(); };
      form.classList.add('live'); mic.classList.toggle('on', Boolean(was[0].trim())); why.textContent = '';
      return {
        of, draw: show,
        hint(words) { if (words.length !== guess.length) moves.hit(0.2 + Math.min(0.4, Math.abs(words.length - guess.length) / 20)); if (words.trim()) { soft = null; said = true; } guess = words; show(); },
        take(words) { said ||= Boolean(words); before += join(words); guess = ''; soft = null; show(); },
        undo() { area.value = was[0]; area.setSelectionRange(was[1], was[1]); put(was[0]); },
        blue(on) { if (!folded) mic.classList.toggle('on', on); },
        /** The line closes at once, while the last words are still coming in. */
        ending() { if (area.value.trim() && !hand.matches) setTimeout(fold, 220); else fold(); },
        end(text) { over = true; moves.end(); typed = moved = null; form.classList.remove('live', 'closing', 'join', 'busy', 'words'); mic.classList.remove('on'); names(mic, 'Dictate'); why.textContent = text || ''; if (form.isConnected) { set(); area.scrollTop = area.scrollHeight; } },
      };
    };
    form.carry = () => { hear?.back(of); if (hear?.of === of) hear.again(port()); else if (hear && !hear.ends) hear.to(port()); };
    mic.onclick = async () => { if (hear && !hear.on) { hear.leave(); return; } if (!hand.matches) area.focus({ preventScroll: true }); await hear?.stop(); listen(port()); };
    stop.onclick = () => { hear?.stop(); if (!hand.matches) area.focus({ preventScroll: true }); };
  }
  acts.append(save);
  area.oninput = () => { put(area.value); why.textContent = ''; typed?.(); set(); };
  area.onpointerup = () => moved?.();
  area.onkeyup = (event) => { if (/^(Arrow|Home|End)/.test(event.key)) moved?.(); };
  area.onkeydown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); next(); } else if (event.key === 'Escape' && hear) { event.preventDefault(); event.stopPropagation(); hear.cancel(); } else if (!area.value && /^[1-9]$/.test(event.key) && !$('full').open && pick(0, Number(event.key) - 1)) event.preventDefault();
  };
  form.onsubmit = (event) => { event.preventDefault(); next(); };
  form.onclick = (event) => { if (!event.target.closest('button, textarea')) area.focus(); };
  /** `was`: how tall the one before it stood here, from which it folds or grows. */
  form.ready = (was = 0) => { tall = was; set(); form.carry?.(); };
  return form;
}
const typing = () => !matchMedia('(pointer:coarse)').matches;
