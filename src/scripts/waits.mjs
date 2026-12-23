// What one effort waits for from another, and how far two of them change the
// same things. Both are facts for an agent to judge by; nothing here decides.
//
//   readWait(scratch, effort)                  its wait, or null: { for, needs, then, at }
//   writeWait(scratch, effort, wait), endWait(scratch, effort)
//   waitsOn(scratch, { open, merged })          every open effort's wait, with what of it landed
//   circleIn(waits, effort, wanted)             the circle a wait would close, or null
//   nearTo(a, b)                                how much of the smaller of two lists of files both have
//
// A wait is one effort's own file, `.aep/scratch/<effort>/wait.json` in the main
// checkout, so two sessions never write the same one.

import fs from 'node:fs';
import path from 'node:path';

const fileOf = (scratch, effort) => path.join(scratch, effort, 'wait.json');

export function readWait(scratch, effort) {
  try {
    const wait = JSON.parse(fs.readFileSync(fileOf(scratch, effort), 'utf8'));
    return Array.isArray(wait?.for) && wait.for.length && typeof wait.needs === 'string' ? wait : null;
  } catch {
    return null;
  }
}

export function writeWait(scratch, effort, wait) {
  const file = fileOf(scratch, effort);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.${process.pid}`, `${JSON.stringify(wait)}\n`, 'utf8');
  fs.renameSync(`${file}.${process.pid}`, file);
}

/** Ends an effort's wait, and says whether there was one. */
export function endWait(scratch, effort) {
  const had = fs.existsSync(fileOf(scratch, effort));
  fs.rmSync(fileOf(scratch, effort), { force: true });
  return had;
}

/**
 * Each open effort that waits: `landed` is what it waited for that has merged,
 * `left` what is still open, `gone` what is neither, so nothing would ever wake
 * it. `over` where nothing is left to wait for.
 */
export function waitsOn(scratch, { open, merged }) {
  const out = [];
  for (const effort of open) {
    const wait = readWait(scratch, effort);
    if (!wait) continue;
    // On the base is landed, also where its branch is still here or went on after it.
    const landed = wait.for.filter((name) => merged.has(name));
    const left = wait.for.filter((name) => open.has(name) && !merged.has(name));
    const gone = wait.for.filter((name) => !landed.includes(name) && !left.includes(name));
    out.push({ effort, ...wait, landed, left, gone, over: left.length === 0 && gone.length === 0 });
  }
  return out;
}

/** The circle that `effort` waiting for `wanted` closes, `[effort, …, effort]`, or null. */
export function circleIn(waits, effort, wanted) {
  const next = new Map(waits.filter((wait) => wait.effort !== effort).map((wait) => [wait.effort, wait.left]));
  const seen = new Set();
  const walk = (name, trail) => {
    if (name === effort) return [...trail, name];
    if (seen.has(name)) return null;
    seen.add(name);
    for (const one of next.get(name) ?? []) {
      const found = walk(one, [...trail, name]);
      if (found) return found;
    }
    return null;
  };
  for (const name of wanted) {
    const found = walk(name, [effort]);
    if (found) return found;
  }
  return null;
}

/** Fewer shared files than this are never nearly the same work, however small the efforts. */
const FEW = 4;

/** Two efforts' files: those `shared`, what part of the smaller one that is, and `near` where it is half of it or more. */
export function nearTo(a, b) {
  const other = new Set(b);
  const shared = a.filter((file) => other.has(file));
  const part = shared.length / Math.max(1, Math.min(a.length, b.length));
  return { shared, part, near: shared.length >= FEW && part >= 0.5 };
}
