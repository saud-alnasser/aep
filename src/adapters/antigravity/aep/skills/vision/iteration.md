---
use-when: "starting or growing the project's kit of debug and test tools, choosing between a unit test, an automated run and an agent driving the app, or making tools that several agents use at once"
---

# The iteration kit: see the change in seconds

Agents build better when a change shows up in the running app in seconds,
not after a full playthrough or a manual setup. The kit belongs to the project,
not to a vision: there is one, and it grows. When you map a vision and the
project has none, propose one early effort that starts it, before the efforts
that need it; it is a proposal in the map like any other, and the human may
drop it. When the project has one, start no new kit: each effort that builds
a new system adds the tools that system needs to the kit, as part of its own
work.

## What goes in it, by kind of project

Pick the rows that fit; build the cheapest version that answers "did my change
work?" in seconds.

| Kind | Tools |
| --- | --- |
| game | edit any state directly; jump time forward and rewind it; tune values live without a rebuild; an inspector for the entity under the cursor; a viewer for AI decisions and the log; a script mode that drives the game and screenshots it |
| web | seed data for every state a screen has; a switcher that puts the app in any of those states; a route per screen state |
| CLI | fixtures for each input kind; a recorder that replays a session; golden output to compare against |
| service | a seeded local stack; a request collection that exercises every endpoint; a replay of real traffic |
| library | a playground or example per public entry point |

Each tool is dev-only, behind a flag or a separate binary, and never ships to
users.

## Three kinds of test, each for its own job

| Kind | For | Runs |
| --- | --- | --- |
| unit | logic with no app around it | on every edit, in seconds |
| automated | a user's whole path, by script, with no model | in the gate or CI |
| agent | what no script can judge: how it looks, feels and reads | once, before review |

Take the cheapest that can fail for the right reason. What an agent checked by
hand twice becomes a script: that run costs no tokens and never forgets a step.

## Many at once

Several agents test at the same time, each in its own worktree, so build for it
from the first tool:

- one argument, `--instance <n>`, gives a run its own port, data directory,
  account and log; nothing is a fixed number or a shared folder;
- a run starts from a known state, and stops all it started, also when it fails;
- it runs headless, and shows a window only when a person asks to watch;
- what there is only one of (a device, a licence) sits behind a lock that waits its
  turn and says who holds it; a paid service, behind one client that counts
  (`[[skills/effort/services]]`).

Prove it once: two instances together, both passing.

## One core, the interface the project prefers

Put the work in one library or script, and keep each interface over it thin:

| Interface | Where it fits |
| --- | --- |
| command line, `--json` out, an exit code that means pass or fail | the default: every runtime, CI and parallel runs can use it |
| MCP server | a live program holds the state between calls: a game, an editor, a browser |
| a screen in the app | a person tunes or watches; an agent still has the command |

Which one is the project's preference: a line in `.aep/settings.md`, or in the
human's own settings. With none, ask once as the kit starts, or take the default
and say so where nobody is there to ask, and write the answer there.

## The drive page

The effort that starts the kit writes the project's drive page, one for the
whole project, from
`[[templates/drive.template]]`: how an agent launches the app, checks it is
healthy, drives each feature, and captures evidence, using the kit. It runs the
page end to end once before landing. Every later effort verifies through it
(`[[skills/effort/verify]]`), and keeps it honest as features change.

## The board

Where the project wants more on its progress board than AEP shows (screens,
eval results), the kit effort also writes `.aep/board.mjs`, the board's project
hook, which `aep board` calls for extra sections.
