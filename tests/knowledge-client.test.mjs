import test from "node:test";
import assert from "node:assert/strict";
import { openKnowledgeDatabase } from "../knowledge-client.js";

const base = "https://example.test/trivia-listener/";
const json = (value) => new Response(JSON.stringify(value), { headers: { "Content-Type": "application/json" } });

test("static hosting returns no database and does not post questions", async () => {
  const calls = [];
  const db = openKnowledgeDatabase(base, async (url) => {
    calls.push(url.pathname);
    return new Response("<html>Not found</html>", { status: 404, headers: { "Content-Type": "text/html" } });
  });
  assert.equal(await db.info, null);
  assert.equal(await db.lookup("What is Mars?", null, new AbortController().signal), null);
  assert.deepEqual(calls, ["/trivia-listener/api/knowledge"]);
});

test("connected database returns answer and preserves subdirectory and relation", async () => {
  const calls = [];
  const answer = { text: "Paris.", label: "Wikidata" };
  const db = openKnowledgeDatabase(base, async (url, options) => {
    calls.push([url.pathname, options]);
    return url.pathname.endsWith("/knowledge") ? json({ topics: 100000, facts: 1000 }) : json({ answer });
  });
  assert.deepEqual(await db.info, { topics: 100000, facts: 1000 });
  assert.deepEqual(await db.lookup("Capital of France?", { entityName: "France", properties: ["P36"], yearOnly: false }), answer);
  assert.equal(calls[1][0], "/trivia-listener/api/answer");
  assert.equal(calls[1][1].method, "POST");
  assert.deepEqual(JSON.parse(calls[1][1].body), { question: "Capital of France?", entity: "France", properties: ["P36"], yearOnly: false });
});

test("a cancelled question never sends an answer request", async () => {
  let calls = 0;
  const db = openKnowledgeDatabase(base, async () => {
    calls++;
    return json({ topics: 1, facts: 1 });
  });
  const controller = new AbortController();
  controller.abort();
  assert.equal(await db.lookup("Question?", null, controller.signal), null);
  await db.info;
  assert.equal(calls, 1);
});

test("invalid answer payload is treated as a miss", async () => {
  const db = openKnowledgeDatabase(base, async (url) => url.pathname.endsWith("/knowledge")
    ? json({ topics: 1, facts: 1 }) : json({ answer: { text: 42 } }));
  assert.equal(await db.lookup("Question?", null), null);
});

test("an in-flight lookup is cancelled when the user stops", async () => {
  const controller = new AbortController();
  let started;
  const ready = new Promise((resolve) => { started = resolve; });
  const db = openKnowledgeDatabase(base, async (url, options) => {
    if (url.pathname.endsWith("/knowledge")) return json({ topics: 1, facts: 1 });
    return new Promise((resolve, reject) => {
      options.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      started();
    });
  });
  const result = db.lookup("Question?", null, controller.signal);
  await ready;
  controller.abort();
  assert.equal(await result, null);
});
