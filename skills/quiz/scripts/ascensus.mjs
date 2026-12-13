#!/usr/bin/env node
// Terminal game: picks where the correct answer goes, keeps score and helps.
// It never sees the question text, so nothing in a tool call can spoil the answer.
import { randomInt } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { CAMPS, UsageError, answer, createGame, useHelp, view, voidLast } from "./game.mjs";

const CATEGORIES = [
  "storia", "geografia", "biologia", "fisica", "astronomia", "arte", "musica",
  "letteratura", "cinema", "tecnologia", "economia", "psicologia", "mitologia",
  "cucina", "sport", "linguistica", "matematica", "filosofia",
];

const dir = join(process.env.COMPRENDUM_HOME || join(homedir(), ".comprendum"), "games");

function pathFor(id) {
  if (!/^[0-9a-f]{8}$/.test(id ?? "")) throw new UsageError("invalid or missing game id");
  return join(dir, `${id}.json`);
}

function load(id) {
  const path = pathFor(id);
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") throw new UsageError(`game ${id} not found`);
    throw error;
  }
}

function save(game) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(pathFor(game.id), JSON.stringify(game, null, 2));
}

function update(id, change) {
  const game = load(id);
  const result = change(game);
  save(game);
  return { ...result, ...view(game) };
}

const commands = {
  start(count, mode) {
    const game = createGame(Number(count), mode);
    save(game);
    return { ...view(game), camps: CAMPS[game.total] };
  },
  category: () => ({ category: CATEGORIES[randomInt(CATEGORIES.length)] }),
  answer: (id, letter) => update(id, (game) => answer(game, letter)),
  help: (id, kind) => update(id, (game) => useHelp(game, kind)),
  void: (id) => update(id, voidLast),
  stop: (id) => update(id, (game) => { game.over = true; }),
  status: (id) => view(load(id)),
};

const [name, ...args] = process.argv.slice(2);
try {
  if (!Object.hasOwn(commands, name ?? "")) {
    throw new UsageError("usage: category | start <5|10|15> <chat|random|topic> | answer <id> <A-D> | help <id> <fifty|hint|chat> | void <id> | stop <id> | status <id>");
  }
  console.log(JSON.stringify(commands[name](...args)));
} catch (error) {
  if (!(error instanceof UsageError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
