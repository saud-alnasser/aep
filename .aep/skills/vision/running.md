---
use-when: "a vision is running: launching a thread at its level, deciding a product call under product: vision, rebuilding the board, catching the human up, taking new direction, or recovering after a host restart or a usage limit"
---

# Keeping a vision running

## Each thread at its level

Run the vision thread at medium: it relays, merges and launches. Launch each
effort's thread at its spec's `effort:` level, the way your runtime's page
says. Levels, the cap and how each tool sets them are
`[[skills/effort/levels]]`. A spec above the cap in force (`aep status` lists
it as waiting) is not launched, and an effort that asks mid-run to go above
the cap waits too: both are the human's to answer, so ask once, here, to raise
the cap or lower the spec. A raise they
give goes to the profile, since a vision can only lower the cap; where this
vision's own `effort-cap:` is what binds, they may lift or drop it instead.

## Product calls

`product: vision` in the vision file's frontmatter is the human's grant of the
product calls inside the vision: what an effort shows, says or lets a user do,
within `# Vision` and `# Done when`. Without it (`product: human`, the
default), those go to the human with your recommendation.

Under the grant, when an effort asks for a product call, decide it as the
human would from the vision's taste, have the effort record it with its reason
under `# Decisions`, and list it in your next report so the human can reverse
it. Scope outside the vision, `# Done when` itself, and every grant stay the
human's.

## Creative freedom, and each costly step once

Every effort owns its design and may propose one thing more than its brief,
shown in a demo, which the human keeps or drops. Each costly step runs once, at
the point it is most effective: targeted tests between fixes, one full gate on
the final head, one rebless or export just before landing. Review keeps both
rounds. Hold the efforts to this, and do the same yourself.

## The board

After every merge, run `node .aep/scripts/aep.mjs board` from the main
checkout. It writes one self-contained page: each active vision's map and
milestones, the efforts in flight with their checks, merges over time, and what
waits on the human. Republish it wherever the human asked to see it (an
artifact, a shared page, `--out` into a site); where the runtime renders HTML
in the chat, show it there when you report. A project that wants more on it
(screens, eval scores) writes `.aep/board.mjs`, its own hook, which the page
calls for extra sections; AEP never writes that file.

## Catching the human up

When the human comes back after a while, or asks where things are, lead with a
catch-up, not a log: what changed since they last looked, in plain words, one
line an effort; then every decision waiting on them, each with what they need
to decide it from your message alone (the options, your recommendation and
why, what each costs), so one reply settles it. Show it as one small visual in the
chat where the runtime can (`[[skills/write]]`), and point at the board for
the rest. Adapted from pstack's `ketchup` by Lauren Tan (MIT licence),
https://github.com/cursor/plugins/tree/main/pstack.

## New direction

New direction from the human goes into the vision file and the map, and to the
affected threads. Feedback on one effort's build goes to its thread, unless the
human states it as a standing principle, which goes to the profile.

## After a restart or a usage limit

A host restart, or a usage limit, stops threads mid-run, and their reports and
your wakes are lost. On your first turn after one:

1. Reconcile from the state, as every turn: `aep status`, the pull requests,
   each effort thread's status.
2. Wake every effort thread that stopped without reporting: send it "carry on",
   ending with the report-back paragraph again.
3. Launch the efforts that became ready meanwhile, and tidy what merged.
4. Re-arm your fallback wake, if you keep one.

Never poll. Where the runtime offers a scheduled wake, you may keep one long
fallback wake, at least 30 minutes apart, that only reconciles while efforts
run; a restart drops it. When a usage limit stops the work, schedule one wake
for when the limit resets, where the runtime can, so the vision resumes without
the human.
