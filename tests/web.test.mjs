import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { request } from "node:http";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseQuiz } from "../skills/quiz/scripts/quiz-text.mjs";

const script = fileURLToPath(new URL("../skills/quiz/scripts/web.mjs", import.meta.url));
const demoText = readFileSync(new URL("../skills/quiz/assets/demo.it.txt", import.meta.url), "utf8");
const demo = parseQuiz(demoText);
const env = { ...process.env, COMPRENDUM_NO_OPEN: "1" };

async function start(args = []) {
  const child = spawn(process.execPath, [script, "play", ...args], { env });
  let output = "";
  child.stdout.on("data", (d) => (output += d));
  const closed = new Promise((resolve) => child.on("close", resolve));
  child.stdin.end(demoText);
  while (!output.includes("\n")) await new Promise((r) => child.stdout.once("data", r));
  const url = output.match(/http\S+/)[0];
  return {
    url,
    child,
    async post(action, body = {}) {
      const r = await fetch(url + action, { method: "POST", body: JSON.stringify(body) });
      return { status: r.status, data: await r.json() };
    },
    async result() {
      await closed;
      return JSON.parse(output.trim().split("\n").at(-1));
    },
  };
}

test("the sample quizzes are valid in both languages", () => {
  for (const lang of ["en", "it"]) {
    const quiz = parseQuiz(readFileSync(new URL(`../skills/quiz/assets/demo.${lang}.txt`, import.meta.url), "utf8"));
    assert.deepEqual([quiz.lang, quiz.questions.length], [lang, 5]);
  }
});

test("a web game runs to the end and reports what was missed", async () => {
  const g = await start();
  let { data: state } = await g.post("state");
  for (const [i, q] of demo.questions.entries()) {
    assert.equal(state.current.question, q.question);
    assert.ok(!JSON.stringify(state).includes('"code"'));
    const right = state.current.options.find((o) => o.text === q.correct.text).letter;
    const letter = i === 1 ? "ABCD".replace(right, "")[0] : right;
    const { data } = await g.post("answer", { number: i + 1, letter });
    assert.equal(data.correct, i !== 1);
    assert.equal(data.correctText, q.correct.text);
    if (i === 1) {
      assert.ok(data.tempting);
      await g.post("contest");
    }
    state = data.state;
  }
  assert.equal(state.over, true);
  await g.post("finish");
  const result = await g.result();
  assert.deepEqual([result.finished, result.right, result.verdict], [true, 4, "Comprendo!"]);
  assert.deepEqual(result.answers.map((a) => a.right), [true, false, true, true, true]);
  assert.deepEqual(result.answers.map((a) => a.contested), [false, true, false, false, false]);
});

test("helps, repeated answers and early stop", async () => {
  const g = await start();
  assert.equal((await g.post("state")).data.current.hint, null);
  const { data } = await g.post("help", { kind: "fifty" });
  const removed = data.current.options.filter((o) => o.removed);
  assert.equal(removed.length, 2);
  assert.ok(removed.every((o) => o.text !== demo.questions[0].correct.text));
  assert.equal((await g.post("help", { kind: "hint" })).data.current.hint, demo.questions[0].hint);
  const right = data.current.options.find((o) => o.text === demo.questions[0].correct.text).letter;
  assert.equal((await g.post("answer", { number: 1, letter: right })).status, 200);
  assert.equal((await g.post("answer", { number: 1, letter: "A" })).status, 400);
  assert.equal((await g.post("finish")).status, 400);
  assert.equal((await g.post("stop")).data.verdict, "Nondum");
  await g.post("finish");
  assert.deepEqual((await g.result()).answers[0].helps, ["fifty", "hint"]);
});

test("only the player's page can reach the game", async () => {
  const g = await start();
  const { origin, port, pathname } = new URL(g.url);
  assert.equal((await fetch(origin)).status, 404);
  assert.equal((await fetch(`${origin}/${"0".repeat(32)}/`)).status, 404);
  const status = await new Promise((resolve) =>
    request({ port, host: "127.0.0.1", path: pathname, headers: { Host: "evil.example" } }, (r) => { r.resume(); resolve(r.statusCode); }).end());
  assert.equal(status, 404);
  g.child.kill();
});

test("an invalid quiz is refused with the reason", () => {
  const check = (from, to, pattern) => {
    const input = demoText.replace(from, to);
    assert.notEqual(input, demoText);
    const r = spawnSync(process.execPath, [script, "play"], { input, encoding: "utf8", env });
    assert.equal(r.status, 1);
    assert.match(r.stderr, pattern);
  };
  check(/\nQ: Il server autoritativo[\s\S]*/, "\n", /5, 10 or 15/);
  check(/- .*\n= .*\n/, "", /question 1: needs 3 wrong answers/);
  check(/> .*\n/, "", /question 1: missing quote/);
  check(/\n= .*/, "", /question 1: each answer needs/);
});

test("code blocks may contain the marks of the format", () => {
  const code = "```diff\n- old\n+ new\n\n> x\n```";
  const { questions } = parseQuiz(demoText.replace(/Q: .*/, `Q: What does it do?\n${code}`));
  assert.equal(questions.length, 5);
  assert.equal(questions[0].question, `What does it do?\n${code}`);
  assert.equal(questions[0].wrong.length, 3);
});

test("the quiz can also arrive as an argument or from a Windows pipe", async () => {
  const opened = (args, input) => new Promise((resolve) => {
    const child = spawn(process.execPath, [script, "play", ...args], { env });
    let out = "";
    child.stdout.on("data", (d) => { out += d; child.kill(); });
    child.stderr.on("data", (d) => { out += d; });
    child.on("close", () => resolve(out));
    if (input) child.stdin.end(input); // Otherwise stdin stays open, as it does in Copilot CLI.
  });
  assert.match(await opened([demoText]), /^Ascensus: http/);
  assert.match(await opened([demoText.trim().replaceAll("\n", " ¶ ")]), /^Ascensus: http/);
  assert.match(await opened([], `\uFEFF${demoText.replaceAll("\n", "\r\n")}`), /^Ascensus: http/);
});

test("accented letters lost by the shell are refused, and kept in an argument", async () => {
  const damaged = demoText.replace(/[^\x00-\x7F]/g, "?");
  const r = spawnSync(process.execPath, [script, "play"], { input: damaged, encoding: "utf8", env });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /accented letters were lost/);

  const g = await start([demoText.trim().replaceAll("\n", " ¶ ")]);
  const { data } = await g.post("state");
  assert.equal(data.current.question, demo.questions[0].question);
  assert.deepEqual(data.current.options.map((o) => o.text).sort(), [demo.questions[0].correct, ...demo.questions[0].wrong].map((o) => o.text).sort());
  g.child.kill();
});

test("a missing quiz is reported instead of waiting forever", async () => {
  const child = spawn(process.execPath, [script, "play"], { env });
  let error = "";
  child.stderr.on("data", (d) => (error += d));
  const code = await new Promise((resolve) => child.on("close", resolve));
  assert.equal(code, 1);
  assert.match(error, /no quiz received/);
});
