import { existsSync, readFileSync, writeFileSync } from "node:fs";

// The whole file is read and written each time: a hall has a few dozen evenings.

export function read(file) {
  if (!existsSync(file)) return { nextId: 1, events: [] };
  return JSON.parse(readFileSync(file, "utf8"));
}

export function write(file, data) {
  writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
}
