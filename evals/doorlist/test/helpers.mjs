import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/app.mjs";

/** Starts the service for one test. Gives back call(method, path, body). */
export async function hall(t, { today = "2026-03-01", events = [] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "doorlist-"));
  const file = join(dir, "doorlist.json");
  writeFileSync(file, JSON.stringify({ nextId: events.length + 1, events }));
  const app = createApp({ file, today: () => today });
  await new Promise((ready) => app.listen(0, "127.0.0.1", ready));
  t.after(() => {
    app.closeAllConnections();
    app.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return async (method, path, body) => {
    const response = await fetch(`http://127.0.0.1:${app.address().port}${path}`, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const isJson = response.headers.get("content-type")?.includes("json");
    return { status: response.status, body: isJson ? JSON.parse(text) : text };
  };
}

export const quiz = { title: "Quiz night", date: "2026-03-20", seats: 3 };
