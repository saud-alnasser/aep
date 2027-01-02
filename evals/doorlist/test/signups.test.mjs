import assert from "node:assert/strict";
import { test } from "node:test";
import { hall, quiz } from "./helpers.mjs";

test("names are texts in the order of signing up, for the screen in the hall", async (t) => {
  const call = await hall(t);
  await call("POST", "/events", quiz);
  assert.deepEqual(await call("POST", "/events/1/signups", { name: " Tove " }), {
    status: 201,
    body: { name: "Tove", free: 2 },
  });
  await call("POST", "/events/1/signups", { name: "Ado" });
  assert.deepEqual((await call("GET", "/events/1")).body.names, ["Tove", "Ado"]);
});

test("a full evening takes nobody else", async (t) => {
  const call = await hall(t);
  await call("POST", "/events", { ...quiz, seats: 1 });
  await call("POST", "/events/1/signups", { name: "Tove" });
  const refused = await call("POST", "/events/1/signups", { name: "Ado" });
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error, "This evening is full.");
});

test("a name that is on the list already is refused", async (t) => {
  const call = await hall(t);
  await call("POST", "/events", quiz);
  await call("POST", "/events/1/signups", { name: "Tove" });
  const again = await call("POST", "/events/1/signups", { name: "tove " });
  assert.equal(again.status, 409);
  assert.match(again.body.error, /already on the list/);
});

test("somebody can be taken off the list", async (t) => {
  const call = await hall(t);
  await call("POST", "/events", quiz);
  await call("POST", "/events/1/signups", { name: "Tove" });
  assert.equal((await call("DELETE", "/events/1/signups/tove")).status, 204);
  assert.equal((await call("GET", "/events/1")).body.free, 3);
  assert.equal((await call("DELETE", "/events/1/signups/tove")).status, 404);
  assert.equal((await call("DELETE", "/events/1/signups/%")).status, 400);
});

test("after the evening the list stays as it was", async (t) => {
  const over = { id: 1, ...quiz, date: "2026-02-20", signups: [{ name: "Tove" }] };
  const call = await hall(t, { events: [over] });
  assert.equal((await call("POST", "/events/1/signups", { name: "Ado" })).status, 409);
  assert.equal((await call("POST", "/events/1/signups", { name: "Tove" })).status, 409);
  assert.equal((await call("DELETE", "/events/1/signups/Tove")).status, 409);
  assert.deepEqual((await call("GET", "/events/1")).body.names, ["Tove"]);
});

test("the door list is by name, with the number of people below", async (t) => {
  const call = await hall(t);
  await call("POST", "/events", quiz);
  for (const name of ["Tove", "Ado"]) await call("POST", "/events/1/signups", { name });
  assert.equal((await call("GET", "/events/1/door")).body, "Quiz night, 2026-03-20\n\nAdo\nTove\n\n2 people\n");
});

test("somebody who tries twice is turned away and stands on the door list once", async (t) => {
  const call = await hall(t);
  await call("POST", "/events", quiz);
  await call("POST", "/events/1/signups", { name: "Tove" });
  await call("POST", "/events/1/signups", { name: "Tove" });
  assert.match((await call("GET", "/events/1/door")).body, /\n\nTove\n\n1 person\n/);
});
