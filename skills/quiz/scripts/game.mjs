// Ascensus rules, shared by the terminal game (ascensus.mjs) and the web game (web.mjs).
import { randomInt, randomUUID } from "node:crypto";

export const LETTERS = ["A", "B", "C", "D"];
// Heights that cannot be lost once reached, by number of questions.
export const CAMPS = { 5: [3], 10: [3, 6], 15: [5, 10] };
const PASS_RATIO = 0.7;

export class UsageError extends Error {}

export const points = (height) => (height === 0 ? 0 : 100 * 2 ** (height - 1));
// code % 4 is the index of the correct letter.
const newCode = () => 4 * randomInt(3, 25) + randomInt(4);
export const correctLetter = (game) => LETTERS[game.code % 4];

function heightAfter(results, total) {
  let height = 0;
  for (const { correct } of results) {
    height = correct ? height + 1 : Math.max(0, ...CAMPS[total].filter((c) => c <= height));
  }
  return height;
}

function nextQuestion(game) {
  game.code = newCode();
  game.removed = [];
}

function requireActive(game) {
  if (game.over) throw new UsageError("the game is over");
}

export function createGame(total, mode) {
  if (!Object.hasOwn(CAMPS, total)) throw new UsageError("questions must be 5, 10 or 15");
  if (!["chat", "random", "topic"].includes(mode)) throw new UsageError("mode must be chat, random or topic");
  const game = {
    id: randomUUID().slice(0, 8),
    total,
    mode,
    results: [],
    helps: mode === "chat" ? ["fifty", "hint", "chat"] : ["fifty", "hint"],
    over: false,
  };
  nextQuestion(game);
  return game;
}

export function view(game) {
  const height = heightAfter(game.results, game.total);
  const right = game.results.filter((r) => r.correct).length;
  const base = { id: game.id, height, points: points(height), right, answered: game.results.length, total: game.total };
  if (game.over) {
    return { ...base, over: true, verdict: right / game.total >= PASS_RATIO ? "Comprendo!" : "Nondum" };
  }
  return {
    ...base,
    over: false,
    next: {
      question: game.results.length + 1,
      code: game.code,
      pointsIfRight: points(height + 1),
      removed: game.removed,
      helpsLeft: game.helps,
    },
  };
}

export function answer(game, letter) {
  requireActive(game);
  const given = typeof letter === "string" ? letter.toUpperCase() : "";
  if (!LETTERS.includes(given)) throw new UsageError("answer must be A, B, C or D");
  if (game.removed.includes(given)) throw new UsageError(`${given} was removed by fifty`);
  const expected = correctLetter(game);
  const correct = given === expected;
  game.results.push({ given, expected, correct });
  if (game.results.length === game.total) game.over = true;
  else nextQuestion(game);
  return { correct, correctLetter: expected };
}

export function useHelp(game, kind) {
  requireActive(game);
  if (!game.helps.includes(kind)) throw new UsageError(`help not available: ${kind}`);
  game.helps = game.helps.filter((h) => h !== kind);
  if (kind === "fifty") {
    const wrong = LETTERS.filter((l) => l !== correctLetter(game));
    wrong.splice(randomInt(wrong.length), 1);
    game.removed = wrong;
  }
}

// Cancels the last answered question, so that a new one replaces it.
export function voidLast(game) {
  if (game.results.length === 0) throw new UsageError("no answered question to void");
  game.results.pop();
  game.over = false;
  nextQuestion(game);
}
