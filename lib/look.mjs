// One look at a command: the first thing in it that waits for the person, with
// the question for them. Their yes in this chat lets it through.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { unchecked, uncheckedTool } from './check.mjs';
import { commands, gitCall, shown } from './commands.mjs';
import { ask, project } from './git.mjs';
import { nameless } from './job.mjs';
import { key, plainly } from './keys.mjs';
import { lost, removed } from './lost.mjs';
import { byTool, out, thing } from './out.mjs';
import { key as same } from './record.mjs';
import { saidYes } from './yes.mjs';

/** Each wall that a call meets, with nobody's yes counted yet. */
function* walls({ tool_name: tool, tool_input: its = {}, transcript_path: record, cwd, tool_use_id: skip }) {
  if (its.command === undefined) { for (const no of [byTool(tool, its), uncheckedTool(tool, its, cwd)]) if (no) yield no; return; }
  const powershell = tool === 'PowerShell';
  const all = commands(its.command, cwd, { powershell }).map((one) => ({ ...one, call: gitCall(one) }));
  // It may run in another place too, where a `cd` before it failed: what would be lost there counts as well.
  const places = (one) => [one, ...(one.or ?? []).map((at) => ({ ...one, cwd: at, call: gitCall({ ...one, cwd: at }) }))];
  const gone = all.flatMap(({ call }) => removed(call ?? undefined));
  for (const [i, one] of all.entries()) {
    // What stands before it in the line may make a commit, or go to another branch.
    const how = { whole: its.command, fetched: all.slice(0, i).some(({ call }) => /^(fetch|pull)$/.test(call?.sub) || (call?.sub === 'remote' && call.args[0] === 'update')), stashed: all.slice(0, i).some(({ call }) => call?.sub === 'stash' && !/^(list|show|drop|clear|pop|apply|branch)$/.test(call.args[0])), moved: all.slice(0, i).some(({ call }) => /^(commit|merge|rebase|cherry-pick|revert|pull|am|reset|checkout|switch)$/.test(call?.sub)) };
    for (const wall of [() => places(one).flatMap((its) => lost(its, its.call, { record, powershell, skip, stashed: how.stashed, fetched: how.fetched, gone, before: all.slice(0, i) }) ?? []), () => out(one, one.call, how), () => key(one, one.call, all), () => unchecked(one, one.call, all.slice(0, i)), () => nameless(one, one.call)]) for (const no of [wall() ?? []].flat()) yield { ...no, cwd: one.call?.cwd ?? one.cwd, ask: shown(no.ask), what: shown(no.what) };
  }
}

/** One question for all that a call meets, in one plain sentence, and `below` it where that is and the whole line as it was typed. The mark
 * in the question stands for all of this, so that another line, place or commit is another question. */
function question(all, { tool_input: its, cwd }) {
  const does = [...new Set(all.map((one) => one.ask.replace(/^May I |\?$/g, '')))].join(' and ');
  const asked = (...of) => `May I ${does}? [${createHash('sha256').update([does, ...of].join('\n')).digest('hex').slice(0, 6)}]`;
  if (its?.command === undefined) return { ask: asked(JSON.stringify(its ?? {})), below: '' };
  const places = [...new Set([cwd, ...all.map((one) => one.cwd)])].map((at) => {
    const [stands, { version }] = [project(at) && ask(at, 'rev-parse', '--short', 'HEAD')?.trim(), thing(at)];
    const more = [stands && `commit ${stands}`, version && `version ${version}`].filter(Boolean).join(', ');
    return `${at.replace(/\\/g, '/')}${more ? ` (${more})` : ''}`;
  });
  return { ask: asked(...places, its.command.trim()), below: `That line: ${plainly(its.command)}, in ${places.join(' and ')}` };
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

/** @returns {string | null} what the agent is told where it is held */
export function look(input) {
  const { tool_name: tool, tool_input: now = {}, transcript_path: record, tool_use_id: id } = input;
  let all = [...walls(input)];
  if (!all.length) return null;
  // Both the chat and the place where it acts have to be in one.
  const on5 = fives();
  const stays = (at) => on5.includes(same(project(at)?.store ?? ''));
  if (on5.length && stays(input.cwd)) all = all.filter((one) => !stays(one.cwd ?? input.cwd));
  if (!all.length) return null;
  // What an agent puts right by itself is no question: first that, then the line is looked at anew.
  const first = all.filter((one) => one.kind === 'save');
  if (first.length) return `AEP held this: ${[...new Set(first.map((one) => one.what))].join('; and ')}. ${[...new Set(first.map((one) => one.way))].join('. ')}. Ask nobody for that: do it, then run what is still to do.`;
  const { ask: wanted, below } = question(all, input);
  const again = (act) => act.id !== id && (now.command === undefined ? act.name === tool && JSON.stringify(act.input) === JSON.stringify(now) : act.input.command?.trim() === now.command.trim());
  if (saidYes(record, wanted, again)) return null;
  const under = below ? ` Below it, as a line of its own: "${below}"` : '';
  // A check that is missing or failed is work for the agent, and no question.
  if (all.every((one) => one.kind === 'check')) return `AEP held this: ${all[0].what}. ${all[0].way}. Ask nobody for that. Only where the person said that it has to go in all the same, ask them in these words, with no other question in the message: "${wanted}"${under} Their plain yes lets this very line through, once.`;
  return `AEP held this: ${[...new Set(all.map((one) => one.what))].join('; and ')}. It waits for the person. Ask them in these words, with its mark and no other question of your own in the message: "${wanted}"${under} Other steps of yours that wait can stand there as well, each with its own such question. A plain yes lets this very line through, once: here as their very next message, or to this question in the project's chat. Then run it again as it is.${all.length === 1 && all[0].way ? ` Or, without asking, ${all[0].way}.` : ''}`;
}
