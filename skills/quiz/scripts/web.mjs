#!/usr/bin/env node
// Web game: reads the questions from stdin (or from the argument after "play", where ¶ may replace line breaks), serves the game to this computer only,
// prints the result as JSON when the player finishes, then exits.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { CAMPS, LETTERS, UsageError, answer, correctLetter, createGame, useHelp, view } from "./game.mjs";
import { parseQuiz } from "./quiz-text.mjs";

const IDLE_MS = 30 * 60_000;
const FINISHED_IDLE_MS = 2 * 60_000;
const MAX_BODY = 1000;
const STDIN_WAIT_MS = 10_000;

const asset = (name) => readFileSync(new URL(`../assets/${name}`, import.meta.url), "utf8");

// Without a limit, a shell that never sends the quiz would leave the player waiting forever.
async function readStdin() {
  const missing = new UsageError("no quiz received: send it to the standard input of this command");
  if (process.stdin.isTTY) throw missing;
  const timer = setTimeout(() => process.stdin.destroy(missing), STDIN_WAIT_MS);
  process.stdin.setEncoding("utf8");
  let text = "";
  for await (const chunk of process.stdin) {
    clearTimeout(timer);
    text += chunk;
  }
  clearTimeout(timer);
  if (!text.trim()) throw missing;
  checkAccents(text);
  return text.replace(/^\uFEFF/, "");
}

// Windows PowerShell replaces accented letters with "?" when it pipes text to a program.
function checkAccents(text) {
  const onlyAscii = /^[\x00-\x7F]*$/.test(text);
  const english = /^lang:\s*en\b/m.test(text);
  const damaged = text.includes("\uFFFD") || (onlyAscii && !english && /\S \? |\p{L}\?\p{L}/u.test(text));
  if (damaged) throw new UsageError('accented letters were lost: pass the quiz as the argument after "play", not through a pipe');
}

function openBrowser(url) {
  if (process.env.COMPRENDUM_NO_OPEN) return;
  const [command, args] =
    process.platform === "darwin" ? ["open", [url]]
    : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]]
    : ["xdg-open", [url]];
  const child = spawn(command, args, { stdio: "ignore", detached: true, windowsHide: true });
  child.on("error", () => {}); // The URL is printed anyway.
  child.unref();
}

function play(quiz) {
  const game = createGame(quiz.questions.length, quiz.mode);
  const log = []; // One entry per answered question.
  let usedHelps = [];
  let options = placeOptions();

  function placeOptions() {
    const q = quiz.questions[game.results.length];
    const wrong = [...q.wrong];
    return LETTERS.map((letter) => (letter === correctLetter(game) ? q.correct : wrong.shift()));
  }

  // Everything the page may know: never the position of the correct answer.
  function state() {
    const { next, ...rest } = view(game);
    const out = { ...rest, topic: quiz.topic, lang: quiz.lang, hasChat: quiz.mode === "chat", camps: CAMPS[game.total] };
    if (next) {
      const q = quiz.questions[game.results.length];
      out.current = {
        number: next.question,
        pointsIfRight: next.pointsIfRight,
        question: q.question,
        options: options.map(({ text }, i) => ({ letter: LETTERS[i], text, removed: next.removed.includes(LETTERS[i]) })),
        helpsLeft: next.helpsLeft,
        hint: usedHelps.includes("hint") ? q.hint : null,
        quote: usedHelps.includes("chat") ? q.quote : null,
      };
    }
    return out;
  }

  const actions = {
    state,
    answer({ number, letter }) {
      // A double click or a second tab must not answer the following question.
      if (number !== game.results.length + 1) throw new UsageError("question already answered");
      const q = quiz.questions[game.results.length];
      const shown = options;
      const result = answer(game, letter);
      const chosen = shown[LETTERS.indexOf(letter.toUpperCase())];
      log.push({ question: q.question, chosen: chosen.text, correct: q.correct.text, right: result.correct, helps: usedHelps, contested: false });
      usedHelps = [];
      if (!game.over) options = placeOptions();
      return {
        ...result,
        correctText: q.correct.text,
        why: q.correct.why,
        tempting: result.correct ? null : chosen.why,
        state: state(),
      };
    },
    help({ kind }) {
      useHelp(game, kind);
      usedHelps.push(kind);
      return state();
    },
    contest() {
      if (log.length === 0) throw new UsageError("no answered question to contest");
      log.at(-1).contested = true;
      return {};
    },
    stop() {
      game.over = true;
      return state();
    },
  };

  const result = () => ({ ...view(game), topic: quiz.topic, answers: log });
  return { actions, result, isOver: () => game.over };
}

async function readBody(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > MAX_BODY) throw new UsageError("request too large");
  }
  try {
    const parsed = JSON.parse(body || "{}");
    if (parsed && typeof parsed === "object") return parsed;
  } catch {}
  throw new UsageError("invalid request");
}

function serve(quiz) {
  const { actions, result, isOver } = play(quiz);
  const page = asset("ascensus.html");
  const token = randomBytes(16).toString("hex");
  let host;
  let timer;

  const server = createServer(async (request, response) => {
    const send = (status, type, body) => {
      response.writeHead(status, {
        "Content-Type": `${type}; charset=utf-8`,
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      });
      response.end(body);
    };
    // The host check stops other websites from reaching the game through DNS tricks.
    const [, key, action, extra] = request.url.split("/");
    if (request.headers.host !== host || key !== token || extra !== undefined) return send(404, "text/plain", "Not found");
    resetTimer();
    if (request.method === "GET" && action === "") return send(200, "text/html", page);
    if (request.method !== "POST") return send(405, "text/plain", "Method not allowed");
    try {
      const body = await readBody(request);
      if (action === "finish") {
        if (!isOver()) throw new UsageError("the game is not over");
        send(200, "application/json", "{}");
        return finish();
      }
      if (!Object.hasOwn(actions, action)) return send(404, "text/plain", "Not found");
      const out = actions[action](body);
      resetTimer();
      send(200, "application/json", JSON.stringify(out));
    } catch (error) {
      if (!(error instanceof UsageError)) throw error;
      send(400, "application/json", JSON.stringify({ error: error.message }));
    }
  });

  function resetTimer() {
    clearTimeout(timer);
    timer = setTimeout(finish, isOver() ? FINISHED_IDLE_MS : IDLE_MS);
  }

  function finish() {
    clearTimeout(timer);
    console.log(JSON.stringify({ finished: isOver(), ...result() }));
    server.close();
    server.closeIdleConnections();
  }

  server.listen(0, "127.0.0.1", () => {
    host = `127.0.0.1:${server.address().port}`;
    const url = `http://${host}/${token}/`;
    console.log(`Ascensus: ${url}`);
    resetTimer();
    openBrowser(url);
  });
}

try {
  const command = process.argv[2];
  if (command === "demo") serve(parseQuiz(asset(process.argv[3] === "it" ? "demo.it.txt" : "demo.en.txt")));
  else if (command === "check") console.log("ready");
  else if (command === "play") serve(parseQuiz(process.argv.length > 3 ? process.argv.slice(3).join(" ").replace(/ ?¶ ?/g, "\n") : await readStdin()));
  else throw new UsageError("usage: check | play < quiz.txt | demo [en|it]");
} catch (error) {
  if (!(error instanceof UsageError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
