// Reads a quiz written as plain text. It is not JSON because Claude Code asks for approval,
// showing every answer, when a command contains JSON.
import { UsageError } from "./game.mjs";

const HEADER = /^(lang|topic|mode):\s*(.+)$/;
const MARK = /^(Q:|[+\-=?>])\s+(.*)$/;

export function parseQuiz(text) {
  const quiz = { questions: [] };
  let question;
  let option; // Last answer read: the next "=" explains it.
  let append; // Adds a line to the last text read.
  let inCode = false;

  const open = (target, key, value) => {
    if (target[key] !== undefined) throw new UsageError(`question ${quiz.questions.length}: repeated ${key}`);
    target[key] = value;
    append = (line) => { target[key] += `\n${line}`; };
  };

  for (const line of text.split(/\r?\n/)) {
    const mark = inCode ? null : line.match(MARK);
    if (line.split("```").length % 2 === 0) inCode = !inCode;

    if (mark?.[1] === "Q:") {
      question = { wrong: [] };
      option = undefined;
      quiz.questions.push(question);
      open(question, "question", mark[2]);
    } else if (!question) {
      const header = line.match(HEADER);
      if (header) quiz[header[1]] = header[2].trim();
      else if (line.trim()) throw new UsageError(`unexpected line before the first question: ${line}`);
    } else if (!mark) {
      if (inCode || line.trim()) append(line);
    } else if (mark[1] === "+") {
      if (question.correct) throw new UsageError(`question ${quiz.questions.length}: more than one right answer`);
      option = question.correct = {};
      open(option, "text", mark[2]);
    } else if (mark[1] === "-") {
      option = {};
      question.wrong.push(option);
      open(option, "text", mark[2]);
    } else if (mark[1] === "=") {
      if (!option) throw new UsageError(`question ${quiz.questions.length}: "=" before any answer`);
      open(option, "why", mark[2]);
    } else {
      open(question, mark[1] === "?" ? "hint" : "quote", mark[2]);
    }
  }

  if (!quiz.topic) throw new UsageError("missing topic");
  quiz.questions.forEach((q, i) => {
    const need = (ok, what) => {
      if (!ok) throw new UsageError(`question ${i + 1}: ${what}`);
    };
    need(!inCode, "a ``` block is not closed");
    need(q.correct, "missing right answer (+)");
    need(q.wrong.length === 3, `needs 3 wrong answers (-), found ${q.wrong.length}`);
    need([q.correct, ...q.wrong].every((o) => o.text && o.why), "each answer needs a text and an explanation (=)");
    need(new Set([q.correct, ...q.wrong].map((o) => o.text)).size === 4, "the four answers must differ");
    need(q.hint, "missing hint (?)");
    if (quiz.mode === "chat") need(q.quote, "missing quote (>)");
  });
  return quiz;
}
