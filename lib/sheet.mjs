// What the Board shows, saved into a private Sheet of the person's in Claude, where its page reads it. A program does it, by the
// way Claude Code gives to programs: it calls a tool of a connector itself, and no model is asked. Claude Code uses its own sign-in.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { deflateRawSync } from 'node:zlib';

const SERVER = 'mcp__claude_ai_Claude_Docs__';
const PART = 4000; // characters in a cell
const MOST = 200; // cells a board may fill, one below the other
const COLUMNS = [...'ABCDEFGHIJ']; // one for each computer
const GONE = 60 * 86_400_000; // the place of a computer that was not heard of for so long is free again

/** Starts Claude Code for a few calls and ends it again. `then` gets a function that does one call and gives its answer. */
function withClaude(then, patience = 45_000) {
  return new Promise((done, fail) => {
    const played = process.env.AEP_TEST_ROOT && process.env.AEP_CLAUDE;
    if (process.env.AEP_TEST_ROOT && !played) return fail(new Error('a test reaches nobody\'s Claude'));
    const own = process.env.CLAUDE_CODE_EXECPATH; // gone after an update of the app
    // What belongs to the chat that started this is not its own: it signs in as on any start of its own.
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CLAUDE(?!_CONFIG_DIR$)|MCP_|ANTHROPIC)/.test(name)));
    const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--setting-sources', '', '--no-session-persistence'];
    const its = spawn(played ? process.execPath : own && fs.existsSync(own) ? own : 'claude', [...(played ? [played] : []), ...args], { cwd: os.tmpdir(), env, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    const waits = new Map();
    let rest = '';
    let over = false;
    // Its input ends, and it leaves by itself, so that it clears what it noted. One that hangs is ended.
    const end = (error, value) => { if (over) return; over = true; clearTimeout(slow); its.stdin.end(); setTimeout(() => its.kill(), 3000).unref(); if (error) fail(error); else done(value); };
    const slow = setTimeout(() => end(new Error('Claude Code did not answer in time')), patience);
    its.on('error', (error) => end(new Error(`Claude Code can't be started: ${error.message}`)));
    its.on('exit', () => end(new Error('Claude Code ended before it answered')));
    its.stdin.on('error', () => {});
    its.stdout.on('data', (data) => {
      rest += data;
      const lines = rest.split('\n');
      rest = lines.pop();
      for (const line of lines) { let one; try { one = JSON.parse(line); } catch { continue; } if (one.type === 'control_response') waits.get(one.response.request_id)?.(one.response); }
    });
    const ask = (request) => new Promise((answer) => { const id = `a${waits.size}`; waits.set(id, answer); its.stdin.write(`${JSON.stringify({ type: 'control_request', request_id: id, request })}\n`); });
    const call = async (tool, input) => {
      const said = await ask({ subtype: 'mcp_call', tool: SERVER + tool, arguments: input, result_not_for_model: true, soft_error_result: true });
      if (said.subtype !== 'success') throw new Error(said.error ?? 'Claude Code refused');
      const texts = (said.response?.content ?? []).filter((one) => one.type === 'text').map((one) => one.text);
      // A notice can stand before the answer.
      const value = texts.map((text) => { try { return JSON.parse(text); } catch { return null; } }).find(Boolean);
      if (said.response?.isError || value?.verdict !== 'allow') throw new Error(texts.filter((text) => !/^<artifact-content/.test(text)).join(' ').slice(0, 400) || 'no answer');
      return value;
    };
    ask({ subtype: 'initialize' }).then((said) => { if (said.subtype !== 'success') throw new Error(said.error ?? 'Claude Code did not start'); return then(call); }).then((value) => end(null, value), end);
  });
}

/** The cells of a board: first a line about it, then its text, packed, so that no sign in it means something to a Sheet. */
export function cells({ text, ...head }) {
  const packed = deflateRawSync(text).toString('base64');
  const parts = packed.match(new RegExp(`.{1,${PART}}`, 'g')) ?? [];
  if (parts.length >= MOST) throw new Error('the board is too large to be saved');
  return [JSON.stringify({ ...head, parts: parts.length }), ...parts].map((one) => [`'${one}`]);
}

/** The Sheet behind an address: `{ id, node }`, as every other call names it. */
export const sheetAt = (address) => withClaude(async (call) => {
  const its = await call('read', { ref: { object: 'project', id: address } });
  const node = its.files?.find((one) => one.content?.engine === 'workbook')?.content.id;
  if (!node) throw new Error(`${address} is no Sheet`);
  return { id: its.frame.slug, node };
});

/** Writes this computer's board over what stood there: a sheet for each project, a column for each computer. */
export const save = ({ id, node, name }, what) => withClaude(async (call) => {
  const S = { ref: { object: 'node', id: node }, container: { kind: 'project', id }, engine: 'workbook' };
  const rows = cells(what);
  for (let turn = 0; ; turn += 1) {
    let fresh = false;
    const read = (payload) => call('read', { ...S, payload });
    const { value } = await read({ kind: 'readCells', sheet: name, range: `A1:${COLUMNS.at(-1)}1` }).catch((error) => { if (!/unknownSheetName/.test(error.message)) throw error; fresh = true; return read({ kind: 'readSheets' }); });
    const heads = COLUMNS.map((_, i) => { try { return JSON.parse(String(value.rows?.[1]?.[i] ?? '').replace(/^'/, '')); } catch { return null; } });
    const mine = heads.findIndex((one) => one?.place === what.place);
    const at = mine >= 0 ? mine : heads.findIndex((one) => !one || Date.now() - one.at > GONE);
    if (at < 0) throw new Error('the Sheet has no room for one more computer');
    try { await call('update', { ...S, payload: { kind: 'applyEdits', base: value.revision, edits: [...(fresh ? [{ kind: 'addSheet', name }] : []), { kind: 'writeCells', sheet: name, topLeft: `${COLUMNS[at]}1`, rows }] } }); return; } catch (error) {
      // Another computer wrote in between.
      if (turn > 2 || !/baseIsNotTheRevision/.test(error.message)) throw error;
    }
  }
});
