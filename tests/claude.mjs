// A played Claude Code, as `lib/sheet.mjs` starts it: it answers the calls of a program and keeps one Sheet in a file beside it.
import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';

const file = path.join(process.env.AEP_TEST_ROOT, 'sheet.json');
const load = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { revision: 1, sheets: {}, calls: 0 }; } };
const keep = (its) => { fs.writeFileSync(`${file}.${process.pid}`, JSON.stringify(its)); fs.renameSync(`${file}.${process.pid}`, file); };
const at = (cell) => [cell.charCodeAt(0) - 65, Number(cell.slice(1))];

function call(tool, { ref, payload }) {
  const its = load();
  if (its.refuse) return { no: its.refuse };
  if (tool === 'read' && ref.object === 'project') return { frame: { slug: 'sheet-1' }, files: [{ content: { engine: 'workbook', id: 'node-1' } }] };
  if (payload.kind === 'readSheets') return { value: { revision: its.revision } };
  if (payload.kind === 'readCells') return its.sheets[payload.sheet] ? { value: { revision: its.revision, rows: its.sheets[payload.sheet] } } : { no: 'unknownSheetName' };
  if (its.between) { its.revision += 1; its.between = false; keep(its); } // another computer wrote
  if (payload.base !== its.revision) return { no: 'baseIsNotTheRevision' };
  for (const edit of payload.edits) {
    if (edit.kind === 'addSheet') { if (its.sheets[edit.name]) return { no: 'sheetNameTaken' }; its.sheets[edit.name] = {}; continue; }
    const [x, y] = at(edit.topLeft);
    edit.rows.forEach(([text], i) => { (its.sheets[edit.sheet][y + i] ??= [])[x] = text; });
  }
  its.revision += 1; its.calls += 1; its.saves = [...its.saves ?? [], Date.now()];
  keep(its);
  return {};
}

createInterface({ input: process.stdin }).on('line', (line) => {
  const { request_id: id, request } = JSON.parse(line);
  const say = (response) => console.log(JSON.stringify({ type: 'control_response', response: { request_id: id, subtype: 'success', response } }));
  if (request.subtype === 'initialize') return say({});
  const { no, ...value } = call(request.tool.split('__').at(-1), request.arguments);
  say(no ? { isError: true, content: [{ type: 'text', text: no }] } : { content: [{ type: 'text', text: '<artifact-content-authored-by-others/> a notice' }, { type: 'text', text: JSON.stringify({ verdict: 'allow', ...value }) }] });
});
