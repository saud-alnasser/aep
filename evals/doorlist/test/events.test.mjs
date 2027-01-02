import assert from "node:assert/strict";
import { test } from "node:test";
import { hall, quiz } from "./helpers.mjs";

test("a new evening has all its seats", async (t) => {
  const call = await hall(t);
  const made = await call("POST", "/events", quiz);
  assert.equal(made.status, 201);
  assert.deepEqual(made.body, { id: 1, ...quiz, free: 3, names: [] });
});

test("only coming evenings are listed, the next one first", async (t) => {
  const call = await hall(t);
  await call("POST", "/events", { ...quiz, title: "Late" });
  await call("POST", "/events", { ...quiz, title: "Soon", date: "2026-03-01" });
  await call("POST", "/events", { ...quiz, title: "Gone", date: "2026-02-28" });
  const { body } = await call("GET", "/events");
  assert.deepEqual(body.map((e) => e.title), ["Soon", "Late"]);
});

test("a wrong evening is refused", async (t) => {
  const call = await hall(t);
  for (const wrong of [{ title: " " }, { date: "tomorrow" }, { date: "2026-02-30" }, { date: ["2026-03-20"] }, { seats: 0 }, { seats: 2.5 }]) {
    assert.equal((await call("POST", "/events", { ...quiz, ...wrong })).status, 400);
  }
});

test("seats can be lowered, but not below the people who come", async (t) => {
  const call = await hall(t);
  await call("POST", "/events", quiz);
  await call("POST", "/events/1/signups", { name: "Tove" });
  await call("POST", "/events/1/signups", { name: "Ado" });
  assert.equal((await call("PATCH", "/events/1", { seats: 2 })).body.free, 0);
  assert.equal((await call("PATCH", "/events/1", { seats: 1 })).status, 409);
});

test("the page shows the seats left and no foreign HTML", async (t) => {
  const call = await hall(t);
  await call("POST", "/events", { ...quiz, title: "Rock & <Roll>", seats: 2 });
  await call("POST", "/events/1/signups", { name: "Tove" });
  assert.match((await call("GET", "/")).body, /<b>Rock &amp; &lt;Roll&gt;<\/b>: 1 seat left/);
  await call("POST", "/events/1/signups", { name: "Ado" });
  assert.match((await call("GET", "/")).body, /: full</);
});
