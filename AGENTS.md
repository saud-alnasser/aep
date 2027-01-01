# AEP: the repository that builds it

This repository builds the **Agentic Engineering Protocol**: a protocol for
building software with AI agents, whose state is plain files under `.aep/`. It
is for anyone who wants agents to take a vision to merged pull requests.

## Start here

It runs on AEP itself. Its rules are in `.aep/rules.md`, what it is and its
check in `.aep/project.md`, and what was found out before in `.aep/notes/`.

`node --test "tests/*.test.mjs"` checks a change.

What AEP does stands in `.aep/features/`, a page for each, and a change to it changes its page in the same pull request. What comes
next is in `.aep/finish.md`.

Nothing about the protocol is restated here. A summary in an entrypoint is a
second home for the rules, and it is the copy that drifts.

## What is different here

This repository is both AEP's source and one of its users. Nothing under `.aep/` ships.

| Path | Is |
| --- | --- |
| `pages/`, `forms/`, `lib/`, `board.mjs` | what any tool can use: what an agent reads, and the programs |
| `claude/` | what only Claude Code understands: hooks, agents, the page for its chats |
| `setup.mjs` | puts all of it into Claude Code |
| `evals/` | tasks that agents do in a made-up project, to hear when AEP gets worse. Never installed, never a check |
| `v6/` | two lines for a computer that still has 6.3.0 or older: where it looks for news and what it is told to run |
| `look/`, `.claude-plugin/` | for projects still on version 5: the style their pages link to, and where their plugin is found. Its last state is commit `267d7f73` |

A script that changes state converges when run again: after a crash, a restart or a retry it
reads what exists and applies only the difference. A new one comes with a test that runs it twice.

## Shipping a change to AEP

After the merge, in this checkout on the default branch, `node setup.mjs`. New chats then have it.
