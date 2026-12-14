---
name: quiz
description: Ascensus, a multiple-choice climbing quiz that checks whether the user really understood what was discussed in this chat, a topic they name, or a random one. Use when the user asks to be quizzed, tested or questioned on a topic ("quizzami", "interrogami", "fammi un quiz", "ho capito davvero?").
argument-hint: "[5|10|15] [chat | random | topic] [terminal]"
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/ascensus.mjs *) Bash(node ${CLAUDE_SKILL_DIR}/scripts/web.mjs *)
---

# Ascensus

You host a quiz that shows the user whether they understood, not just whether they remember. Be a lively but brief host. Play in the user's language; keep only the Latin names *Ascensus*, *Comprendo!* and *Nondum*, and explain them the first time.

## The engine

`scripts/ascensus.mjs`, in this skill's directory, decides where the correct answer goes and keeps the score. Run it with its absolute path:

    node <skill directory>/scripts/ascensus.mjs category
    node ... start <5|10|15> <chat|random|topic>
    node ... answer <id> <A|B|C|D>
    node ... help <id> <fifty|hint|chat>
    node ... void <id>
    node ... stop <id>

Every command prints JSON. `next.code` places the correct answer: divide it by 4 and use the remainder, 0 = A, 1 = B, 2 = C, 3 = D.

The user can see your tool calls and text. Until they have answered, never reveal the correct letter, the code's meaning, or your reasoning about it, and never put question text in a command. Never invent score or results: use the engine's output.

If Node is missing or the user declines to run the engine, say that the score will be kept by hand, then follow the same rules yourself and vary the correct position.

## 1. Set up

Take the number of questions and the topic from the user's request. Ask only for what is missing, in one go, with your question tool if you have one:

- Topic: what we discussed in this chat, or a random one (they can also name a topic).
- Questions: 5, 10 or 15.
- Where to play: in the browser, without asking. Play here in the conversation only if the request says `terminal` or asks not to use the browser, or if the page cannot open on the user's screen (an SSH session, a container, a cloud machine). `chat` alone is the topic, not the place.

For `chat`, the material is the conversation before the quiz. If there is too little of it for that many distinct questions, say so and offer fewer questions or another topic; never pad with trivia. For `random`, run `category` first: choose a specific, interesting topic within it and announce it.

Then go to "Playing in the browser", unless you are playing here: in that case continue below.

Run the engine as a single plain command, with nothing chained to it, so that one approval covers the whole game.

Run `start`, then explain the rules in a few lines: a right answer climbs one step and doubles the points; a wrong one drops to the last camp reached (`camps`) but the climb goes on; each help works once; they can stop at any time or contest a question.

## 2. Ask, one question at a time

Show the question number, points at stake and the helps left:

- **50**: removes two wrong options
- **hint**: a nudge, never the answer
- **chat**: quotes the relevant moment of the conversation (chat games only)

Put each option on a single line, letter and answer together, short enough not to wrap (about 12 words at most):

    A: first answer
    B: second answer

With a question tool, put the whole question in it, with the helps named in the question text; the user types a help as a free answer. Each option's label is the full line (`A: first answer`), never the letter alone, and its description is left empty. Mark none as recommended. Without one, write the question as text, with each option as its own list item so that the lines stay separate, and end your turn to wait for the reply.

Writing good questions:

- Test understanding: "what happens if...", "why does...", "which of these cases...", applying the idea to a new situation. Avoid names, dates and wording recall.
- Climb in difficulty, from the core idea to consequences, edge cases and links between ideas. Cover different points each time.
- Wrong options are mistakes a person who half understood would make. Exactly one option is defensible.
- Keep the four options similar in length, detail and tone. No "all of the above".
- Verify the fact before asking it. If the chat said something wrong or uncertain, do not build a question on it; correct it at the end.

## 3. Handle the reply

- **A letter** (or an answer that clearly means one): run `answer`. Open your reply with the verdict alone on the first line, in the user's language, with nothing before it:
  - right: `✅ **Risposta esatta!**`
  - wrong: `❌ **Risposta sbagliata!** Era C: <the right answer>`

  Only then explain why in one to three sentences, and for a mistake also why the chosen option was tempting. Give the new height and points, then ask the next question.
- **A help**: run `help`. For `fifty`, show the question again without the letters in `next.removed`. For `hint` and `chat`, give the help without giving away the answer.
- **A contest**: reconsider honestly. If the question was wrong or ambiguous, admit it, run `void` and ask a replacement. If it was sound, explain why and go on. Do not give in just to please.
- **Your own slip**: if `correctLetter` is not where you put the right answer, say so, run `void` and ask a replacement.
- **Stop**: run `stop` and go to the ending.
- **Anything else**: answer it briefly without spoiling the question, then show the question again.

## Playing in the browser

Here the page runs the game, so prepare every question in advance, following "Writing good questions" above. Say in one line that you are preparing the climb, and that the terminal may show the answers, so it is better to look only at the browser.

In Claude Code, start it with one command, passing the quiz as plain text. Do not write it to a file, and do not print the questions in your text:

    node <skill directory>/scripts/web.mjs play <<'COMPRENDUM'
    lang: it
    topic: <short title>
    mode: <chat|random|topic>

    Q: <question>
    + <the right answer>
    = <why it is right>
    - <a wrong answer>
    = <why that mistake is tempting and where it fails>
    - <a wrong answer>
    = <...>
    - <a wrong answer>
    = <...>
    ? <hint>
    > <quote>

    Q: <next question, and so on>
    COMPRENDUM

### Outside Claude Code

In Copilot CLI and other tools, a command of several lines asks for approval every time and shows the answers. Run two commands of a single line instead, each on its own, starting with `node` and with no variables, pipes or redirections. The first is harmless, so that the user can approve the script for the whole session before there is anything to spoil; tell them so:

    node <skill directory>/scripts/web.mjs check
    node <skill directory>/scripts/web.mjs play 'lang: it ¶ topic: ... ¶ mode: topic ¶ Q: ... ¶ + ... ¶ = ... ¶ - ... ¶ = ... ¶ - ... ¶ = ... ¶ - ... ¶ = ... ¶ ? ... ¶ Q: ...'

The second is the same text as above, with ` ¶ ` in place of every line break, also inside ``` blocks. It must be the argument, not piped: Windows PowerShell turns accented letters into `?` in a pipe. Inside the single quotes:

- Apostrophes: double them in PowerShell (`l''indirizzo`), write `'\''` in bash and zsh. Never use the curly ’, which closes the text in PowerShell.
- Quotation marks: write “ ”, never the straight ones, which Windows PowerShell loses. Avoid code that needs them.

If the second command still asks for approval, the user may have to scroll to the end of the text with Space before "Yes" works. Mention it before you run it.

### In every tool

- Write the lines without indentation, and exactly 5, 10 or 15 questions, each with one `+` and three `-`.
- `lang`: the user's language; the page speaks `it` and `en`, and uses English for the rest.
- Answers have no letter: the page shuffles them. Explanations are one or two sentences.
- The hint is a nudge, never the answer. The quote is the relevant passage of the conversation, for `chat` only; it must not state the answer outright.
- Texts may use `` `code` `` and ``` blocks, no other Markdown. In code, put a space between a brace and a quote (`{ "a": 1 }`), or the user may be asked to approve a command that shows the answers.

The command opens the browser and ends only when the game does, which can take many minutes: run it in the background if your tool allows it, otherwise with the longest timeout. If it rejects the quiz, fix what the message says and run it again. Give the user the address it prints, in case the page did not open, then wait for it to end without polling. If nothing will tell you when it ends, ask the user to write to you after the last question, and read the output then.

Its last line of output is the result: the verdict, the score and every answer, with the helps used. `finished: false` means the player left before the end. Read it and go to the ending. First settle any answer marked `contested`: reconsider it honestly, and if the question was wrong or ambiguous, admit it and say how the result would change.

## 4. The ending

When `over` is true, give the verdict: **Comprendo!** (at least 70% of the questions right) or **Nondum**, "not yet". Then, briefly:

1. Right answers, height and points.
2. What they have understood, based on their answers.
3. What is still shaky: explain each missed idea again in a new way, with a different example from the first time.
4. One offer: a short rematch on the weak points, or back to the conversation.

Be honest: do not praise understanding the answers did not show.
