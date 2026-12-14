---
use-when: "mapping a vision's efforts, to start or grow the project's iteration kit that lets agents change the app and see the result in seconds"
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

Adapted from pstack's `create-verification-skill` by Lauren Tan (MIT
licence), https://github.com/cursor/plugins/tree/main/pstack.
