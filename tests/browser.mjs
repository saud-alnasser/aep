// A browser of this computer without a window, spoken to directly: nothing is installed for it. Null where there is none.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PLACES = {
  win32: [process.env['ProgramFiles'], process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap((top) => ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].map((one) => path.join(top, one))),
  darwin: ['Google Chrome', 'Chromium', 'Microsoft Edge'].map((one) => `/Applications/${one}.app/Contents/MacOS/${one}`),
}[process.platform] ?? (process.env.PATH ?? '').split(':').flatMap((top) => ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge'].map((one) => path.join(top, one)));

export async function browser({ width = 1280, height = 800, touch = false } = {}) {
  const file = PLACES.find((one) => fs.existsSync(one));
  if (!file || !globalThis.WebSocket) return null;
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'aep-browser-'));
  const its = spawn(file, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${own}`, '--no-first-run', '--disable-gpu', '--disable-extensions', '--mute-audio', 'about:blank'], { stdio: 'ignore', windowsHide: true });
  const gone = new Promise((done) => { its.on('exit', done); its.on('error', done); });
  const end = async () => {
    try { await send('Browser.close', {}, null); } catch { /* it is gone */ }
    await Promise.race([gone, new Promise((done) => { setTimeout(done, 3000).unref(); })]);
    its.kill();
    try { fs.rmSync(own, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* the system clears it */ }
  };
  let line; let count = 0; let page; const waits = new Map(); const errors = [];
  function send(method, params = {}, session = page) {
    return new Promise((done, fail) => {
      if (line?.readyState !== 1) { fail(new Error('the browser is gone')); return; }
      count += 1; waits.set(count, [done, fail, method]);
      line.send(JSON.stringify({ id: count, method, params, ...(session ? { sessionId: session } : {}) }));
    });
  }
  try {
    let port = ''; const note = path.join(own, 'DevToolsActivePort');
    for (const until = Date.now() + 15000; !port;) { if (fs.existsSync(note)) port = fs.readFileSync(note, 'utf8').trim(); if (!port.includes('\n')) port = ''; if (Date.now() > until || its.exitCode !== null) throw new Error('the browser did not start'); await new Promise((done) => { setTimeout(done, 50); }); }
    const [number, where] = port.split('\n');
    line = new WebSocket(`ws://127.0.0.1:${number}${where}`);
    await new Promise((done, fail) => { line.onopen = done; line.onerror = fail; });
    line.onmessage = ({ data }) => {
      const { id, result, error, method, params } = JSON.parse(data);
      if (id) { const [done, fail, what] = waits.get(id) ?? []; waits.delete(id); if (error) fail?.(new Error(`${what}: ${error.message}`)); else done?.(result); return; }
      if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error') errors.push(params.args.map((one) => one.value ?? one.description).join(' '));
    };
    line.onclose = () => { for (const [, fail] of waits.values()) fail(new Error('the browser is gone')); waits.clear(); };
    const { targetInfos } = await send('Target.getTargets', {}, null);
    page = (await send('Target.attachToTarget', { targetId: targetInfos.find((one) => one.type === 'page').targetId, flatten: true }, null)).sessionId;
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
    if (touch) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  } catch (error) { await end(); throw error; }
  /** What a piece of script gives back. */
  const run = async (script) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: script, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  return { send, run, errors, end };
}
