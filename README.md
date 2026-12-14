# Comprendum

> *Comprendo?* Do I understand? Find out.

**English** · [Italiano](README.it.md)

A plugin for Claude Code and GitHub Copilot CLI that quizzes you on what you have just discussed in the chat.

![A game of Ascensus in the browser: four right answers, one mistake and the verdict Comprendo!](docs/ascensus.gif)

## Ascensus, the climbing quiz

One question at a time, four options, increasing difficulty.

    /comprendum:quiz                    # asks for the topic and the number of questions
    /comprendum:quiz 5 chat             # 5 questions on this chat
    /comprendum:quiz 10 random          # 10 questions on a surprise topic
    /comprendum:quiz 15 React hooks     # 15 questions on a topic you choose
    /comprendum:quiz 5 chat terminal    # play in the terminal instead of the browser

- Each right answer climbs one step and doubles the points.
- A mistake drops you to the last camp you reached, but the climb goes on.
- Three helps, once each: **50:50**, **hint**, **back to the chat** (only in quizzes on the chat).
- You can contest a question or stop at any time.
- With at least 70% right answers the verdict is **Comprendo!** ("I understand"), otherwise **Nondum** ("not yet"). Either way, what you got wrong is explained again.

The quiz is played in the language you use in the chat.

### In the browser, or in the terminal

The game opens in a page, with an animated climb and an immediate verdict. At the end the result goes back to the chat, where the AI explains your mistakes and you can ask questions. The buttons and messages of the page are available in English and Italian; other languages use English.

The page is served by a small local program: only your computer can reach it, its secret address changes with every game, and it shuts down when you finish or after 30 minutes of inactivity. The questions pass through the terminal, so look only at the browser to avoid spoilers.

Add `terminal` to play without leaving the chat: questions come one at a time, with no spoilers, and you can ask for explanations along the way. This is also how it plays where no browser can open, such as over SSH.

## Installation

You need [Node.js](https://nodejs.org) 18 or later.

Claude Code:

    claude plugin marketplace add emanuelefricano93/ai-plugins
    claude plugin install comprendum@emanuelefricano93

At your first answer Claude Code may ask for permission to run `ascensus.mjs`, the script that keeps the score. Choose the option not to ask again and the quiz will not be interrupted.

GitHub Copilot CLI (beta, tried on Windows):

    copilot plugin marketplace add emanuelefricano93/ai-plugins
    copilot plugin install comprendum@emanuelefricano93

Copilot may ask you to approve the command that starts the game, and that command contains the answers. If you do not want to see them, add `terminal` to play in the chat.

If an update fails on Windows with "Access is denied" (os error 5), something is probably still using the plugin folder. Close Copilot and the quiz page, wait for the game to shut down (up to 30 minutes) or restart the computer, then update again.

## Development

    node --test                  # tests of the game engine
    claude plugin validate .     # check of the manifest
    claude --plugin-dir .        # try it without installing
    node skills/quiz/scripts/web.mjs demo   # web page with sample questions (demo it: in Italian)

Chat games are saved in `~/.comprendum/games` (change it with `COMPRENDUM_HOME`): only letters and scores, never the text of the chat.

## Next games

- **Doce me** ("teach me"): you explain the concept and the AI looks for the gaps
- **Errata**: find the mistake in the explanation
- Review of your mistakes some days later

## License

[MIT](LICENSE)
