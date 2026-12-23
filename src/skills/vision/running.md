---
use-when: "a vision is running: launching a thread at its level, deciding a product call under product: vision, showing or sharing the board, taking new direction, beating its heartbeat, or recovering after a host restart or a usage limit"
---

# Keeping a vision running

## Each thread at its level

Run the vision thread at medium: it relays, merges and launches. Launch each
effort's thread at its spec's `effort:` level and `model:` tier, the way your
runtime's page says. Levels, tiers and the cap are
`[[skills/effort/levels]]`. A spec above the cap launches at the cap, and its
ask to raise it, or one an effort makes mid-run, comes here: put it to the
human once, and keep going. A raise they give is written where the binding cap
lives.

## Product calls

`product: vision` in the vision file's frontmatter is the human's grant of the
small product decisions inside the vision: what an effort shows, says or lets a user do,
within `# Vision` and `# Done when`. Without it (`product: human`, the
default), those go to the human with your recommendation.

Under the grant, an effort decides them itself, as the human would from the vision's
taste; you decide one that touches several efforts. Each is recorded with its reason
under `# Decisions`, and listed in your report so the human can reverse it. Scope outside the vision, `# Done when` itself, and every grant stay the
human's.

## Creative freedom, and each costly step once

Every effort owns its design and may propose one thing more than its brief,
shown in a demo, which the human keeps or drops. Each costly step runs once,
where it counts (`[[skills/effort/tests]]`).

## The board

`node .aep/scripts/aep.mjs board --serve`, run once from the main checkout,
keeps the board live on this machine: it reads the repository itself, redraws
when something changed, and costs no tokens, so nothing you do refreshes it.
Give the human its address when the vision starts, or when they ask; `--end`
stops it.

What a model adds is one line an effort, and rarely: `aep note <effort>
"<what it does now>"` when the step changes. The command keeps it to 140
characters and once in ten minutes, and the guard refuses any other write to
the board.

To share how things stand now, and only when the human asks: `aep board --share
<dir>` writes one page that loads nothing and names nothing of this machine.
Publish it as an artifact, over the last one where there is one. Where it says
nothing changed, publish nothing. In the chat, show a small summary
(`[[skills/write/visuals]]`), never the page.

A project that wants more on it (screens, eval scores) writes
`.aep/board.mjs`, its own hook, which the page calls for extra sections; AEP
never writes that file.

## Something to try

As soon as the first whole works, and then every three or four merges, show the human
the latest version, with pictures of what is new, how to start it and one question:
`[[skills/show]]`. A beat says when it is due. Work goes on meanwhile: their silence holds
nothing up, and what they say changes what comes next. An idea they are not sure of becomes a prototype beside it (`[[skills/prototype]]`), never an effort built to find out.

## New direction

New direction goes into the vision file, the map and the affected threads.
Feedback on one effort's build goes to its thread; a standing principle goes
to their settings.

## The heartbeat

While efforts run, the vision keeps a heartbeat: the catch-up report on a
timer, every 30 minutes or as `heartbeat:` in `.aep/settings.local.md` says. An app
that itself says when a thread stops needs no timer: its page says so.
`[[skills/catchup]]` is the whole of it: the report, arming the timer, and who
may be woken. What a vision adds, on each beat and on every wake between them,
before the report:

1. Note each thread's state, from `aep status`, the pull requests and the
   runtime's thread list. Rename one whose name is not what `aep status` gives
   (`[[skills/effort/runtimes]]`).
2. Relay what landed: read new reports, and wake the efforts that waited for it,
   with the message the report gives.
3. Launch what became ready; the report names it, and what to hold back where
   the human set `vision-threads`.

When the human comes back, or asks where things are, run the same report
without `--beat`, and point at the board for the rest.
