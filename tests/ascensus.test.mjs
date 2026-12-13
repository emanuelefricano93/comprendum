import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../skills/quiz/scripts/ascensus.mjs", import.meta.url));
const home = mkdtempSync(join(tmpdir(), "comprendum-"));
after(() => rmSync(home, { recursive: true }));

const exec = (...args) =>
  spawnSync(process.execPath, [script, ...args.map(String)], {
    encoding: "utf8",
    env: { ...process.env, COMPRENDUM_HOME: home },
  });
const run = (...args) => {
  const r = exec(...args);
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};
const fails = (pattern, ...args) => {
  const r = exec(...args);
  assert.equal(r.status, 1);
  assert.match(r.stderr, pattern);
};
const right = (s) => "ABCD"[s.next.code % 4];
const wrong = (s) => "ABCD"[(s.next.code + 1) % 4];

test("a perfect game reaches the top", () => {
  let s = run("start", 5, "chat");
  for (let i = 0; i < 5; i++) s = run("answer", s.id, right(s));
  assert.deepEqual([s.over, s.height, s.points, s.right, s.verdict], [true, 5, 1600, 5, "Comprendo!"]);
  fails(/over/, "answer", s.id, "A");
});

test("a mistake drops to the last camp and the climb goes on", () => {
  let s = run("start", 5, "topic");
  s = run("answer", s.id, right(s));
  s = run("answer", s.id, wrong(s));
  assert.deepEqual([s.correct, s.height, s.over], [false, 0, false]);

  s = run("start", 10, "topic");
  for (let i = 0; i < 5; i++) s = run("answer", s.id, right(s));
  s = run("answer", s.id, wrong(s));
  assert.equal(s.height, 3);
});

test("fifty keeps the right answer and works once", () => {
  let s = run("start", 5, "chat");
  s = run("help", s.id, "fifty");
  assert.equal(s.next.removed.length, 2);
  assert.ok(!s.next.removed.includes(right(s)));
  fails(/removed/, "answer", s.id, s.next.removed[0]);
  fails(/not available/, "help", s.id, "fifty");
  s = run("answer", s.id, right(s));
  assert.deepEqual(s.next.removed, []);
});

test("the chat help exists only in chat games", () => {
  fails(/not available/, "help", run("start", 5, "topic").id, "chat");
});

test("void restores the previous state, even after the last question", () => {
  let s = run("start", 5, "topic");
  fails(/no answered/, "void", s.id);
  for (let i = 0; i < 4; i++) s = run("answer", s.id, right(s));
  s = run("answer", s.id, wrong(s));
  assert.deepEqual([s.over, s.height], [true, 3]);
  s = run("void", s.id);
  assert.deepEqual([s.over, s.height, s.next.question], [false, 4, 5]);
});

test("stopping early does not count as understood", () => {
  let s = run("start", 5, "topic");
  s = run("answer", s.id, right(s));
  assert.equal(run("stop", s.id).verdict, "Nondum");
});

test("a random category is offered and bad input is rejected", () => {
  assert.ok(run("category").category);
  run("start", 5, "random");
  fails(/questions/, "start", 7, "chat");
  fails(/mode/, "start", 5, "x");
  fails(/invalid/, "status", "../../etc");
  fails(/usage/);
});
