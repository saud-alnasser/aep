// One look at a command. What it would throw away is kept first, and the command runs. What can't be had back at all, costs money, or
// reaches others or a key waits, unless the person ordered it: then the line says with which sentence of theirs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { unchecked, uncheckedTool } from './check.mjs';
import { commands, gitCall, shown } from './commands.mjs';
import { project } from './git.mjs';
import { history, keep, name } from './kept.mjs';
import { key } from './keys.mjs';
import { lost, remade, removed } from './lost.mjs';
import { byTool, out } from './out.mjs';
import { home, KEPT } from './places.mjs';
import { began, key as same } from './record.mjs';
import { quoted, theirs } from './yes.mjs';

/** What a call would throw away, and each thing in it that waits: `kind` says which. */
function* walls({ tool_name: tool, tool_input: its = {}, cwd }) {
  if (its.command === undefined) { for (const no of [byTool(tool, its), uncheckedTool(tool, its, cwd)]) if (no) yield no; return; }
  const powershell = tool === 'PowerShell';
  const all = commands(its.command, cwd, { powershell }).map((one) => ({ ...one, call: gitCall(one) }));
  const gone = all.flatMap(({ call }) => removed(call ?? undefined));
  for (const [i, one] of all.entries()) {
    // What stands before it in the line may make a commit, or go to another branch.
    const how = { fetched: all.slice(0, i).some(({ call }) => /^(fetch|pull)$/.test(call?.sub) || (call?.sub === 'remote' && call.args[0] === 'update')), stashed: all.slice(0, i).some(({ call }) => call?.sub === 'stash' && !/^(list|show|drop|clear|pop|apply|branch)$/.test(call.args[0])), moved: all.slice(0, i).some(({ call }) => /^(commit|merge|rebase|cherry-pick|revert|pull|am|reset|checkout|switch)$/.test(call?.sub)) };
    for (const wall of [() => lost(one, one.call, { powershell, stashed: how.stashed, fetched: how.fetched, gone }), () => out(one, one.call, how), () => key(one, one.call, all), () => unchecked(one, one.call, all.slice(0, i))]) for (const no of [wall() ?? []].flat()) yield { ...no, cwd: one.call?.cwd ?? one.cwd, ...(no.kind ? { what: shown(no.what) } : {}) };
  }
}

/**
 * The projects that stay on version 5, as the setup wrote them down: there version 5's own guard is
 * alone at work, as before. No file in a project decides that, or any folder could open the walls.
 */
export function fives() {
  const text = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''); } catch { return ''; } };
  const list = text(path.join(process.env.AEP_HOME ?? path.join(os.homedir(), '.aep'), 'on-5.md'));
  let all = {};
  try { all = JSON.parse(text(path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'), 'settings.json'))); } catch { /* none, or broken: the walls stay */ }
  if (all.enabledPlugins?.['aep@aep-marketplace'] !== true || all.disableAllHooks === true) return [];
  return [...list.matchAll(/^- (.+?)\s*$/gm)].map(([, folder]) => folder).filter((folder) => fs.existsSync(path.join(folder, '.aep/protocol.md'))).map((folder) => project(folder)?.store).filter(Boolean).map(same);
}

const each = (all, of) => [...new Set(all.map((one) => one[of]).filter(Boolean))];

/** @returns {{ no?: string, said?: string }} why the command is held, or what was kept before it runs */
export function look(input) {
  const { tool_input: now = {}, transcript_path: record } = input;
  let all = [...walls(input)];
  if (!all.length) return {};
  // Both the chat and the place where it acts have to be in one.
  const on5 = fives();
  const stays = (at) => on5.includes(same(project(at)?.store ?? ''));
  if (on5.length && stays(input.cwd)) all = all.filter((one) => !stays(one.cwd ?? input.cwd));
  // What an agent puts right by itself is no question: first that, then the line is looked at anew.
  const first = all.filter((one) => one.kind === 'save');
  if (first.length) return { no: `AEP held this: ${each(first, 'what').join('; and ')}. ${each(first, 'way').join('. ')}. Ask nobody for that.` };
  const waits = all.filter((one) => one.kind);
  const quote = quoted(now.command);
  const ordered = quote !== null && theirs(record, quote);
  if (waits.length && !ordered) return { no: held(waits, quote, now.command === undefined) };
  const goes = all.filter((one) => !one.kind);
  const copy = keep(goes.filter((one) => one.files?.length), { began: began(record), leave: (file) => remade(file) || path.basename(file) === 'target' });
  const told = [copy.said, name(goes.flatMap((one) => one.refs ?? [])), ...each(goes, 'history').map((root) => history(root) ?? { large: true })];
  if ((copy.large || told.some((one) => one?.large)) && !ordered) return { no: held([{ what: 'nothing else has what this would delete, and it is too large to keep a copy', way: `Leave it where it is and go on, or move it to ${home().replace(/\\/g, '/')}/held/${KEPT}${new Date().toISOString().slice(0, 19).replace(/\D/g, '')}-0/, from where it goes by itself in thirty days` }], quote) };
  const said = told.filter((one) => typeof one === 'string' && one).join('; ');
  return said ? { said: `AEP kept this for thirty days, before the command ran: ${said} (ask nobody about it)` } : {};
}

/** What an agent is told where something waits. */
function held(all, quote, tool) {
  const ways = each(all, 'way').join('. ');
  const how = tool ? 'do it with `gh` in a command and name' : 'run the same line with';
  const order = `${how} their sentence at its end: # ordered: "<their own words>"`;
  const what = `AEP held this: ${each(all, 'what').join('; and ')}.${quote === null ? '' : ` "${quote}" stands in nothing that the person wrote in this chat or that was handed on to it.`}`;
  // A check that is missing or failed is work for the agent, and no question.
  if (all.every((one) => one.kind === 'check')) return `${what} ${ways}. Ask nobody for that. Only where the person said that it goes in all the same: ${order}`;
  return `${what} Did the person order just this, here or in the chat that handed it on? Then ask nothing: ${order}. They didn't: go on without it${ways ? `. ${ways}` : ''}. Only where their goal needs it, ask them once, in a plain sentence of your own; their yes is named the same way.`;
}
