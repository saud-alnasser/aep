---
use-when: "a vision is running: launching a thread at its level, deciding a product call under product: vision, rebuilding the board, catching the human up, taking new direction, or recovering after a host restart or a usage limit"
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
shown in a demo, which the human keeps or drops. Each costly step runs once,
where it counts: targeted tests between fixes, one full gate on
the final head, one rebless or export before landing. Review keeps both
rounds.

## The board

After every merge, run `node .aep/scripts/aep.mjs board` from the main
checkout, and republish its page wherever the human asked to see it; in the
chat, show a small summary (`[[skills/write/visuals]]`), never the page. A project that wants more on it
(screens, eval scores) writes `.aep/board.mjs`, its own hook, which the page
calls for extra sections; AEP never writes that file.

A live board is an artifact: publish the page `board --live <dir>` writes once,
and declare it `db`, writes for editors only
(`{db:{rules:[{path:"",read:"view",write:"admin"}]}}`). On every merge and
beat, write each document `board --data <dir>` lists to its db, the manifest
last. Republish only when the page changes.

## Catching the human up

When the human comes back, or asks where things are, lead with a
catch-up, not a log: what changed since they last looked, in plain words, one
line an effort; then each decision that waits on them (the options, your
recommendation and why, what each costs), so one reply settles it. Show it as one small visual in the
chat where the runtime can (`[[skills/write/reports]]`), and point at the board for
the rest. Adapted from pstack's `ketchup` by Lauren Tan (MIT licence),
https://github.com/cursor/plugins/tree/main/pstack.

## New direction

New direction goes into the vision file, the map and the affected threads.
Feedback on one effort's build goes to its thread; a standing principle goes
to the profile.

## The heartbeat

While efforts run, the vision keeps a heartbeat: a timer on which you check
every thread under the vision. It beats every 30 minutes, or as the vision
file's `heartbeat:` says (`15m`, `1h`, at least `10m`; `off` for none), and
`aep status` shows it. Arm it when the first effort launches, the way
`[[skills/effort/runtimes]]` says (without a timer, at each turn's start), and
stop it when none runs. On each beat:

1. Note each thread's state (working, waiting on you, reported, stopped), from
   `aep status`, the pull requests and the runtime's thread list.
2. Relay what landed: read new reports, bring the efforts a merge touches up to
   date, rebuild the board (and its live data), launch what became ready.
3. Nudge every thread that stopped without reporting, after a host restart or
   a usage limit: send it "carry on", ending with the report-back paragraph
   again.

Where something changed, report it with the progress strip
(`[[skills/write/reports]]`); then end the turn. A beat reads the state as it
finds it, so one repeated after a restart does nothing twice. Waking a thread
is one thing a beat can do, not its purpose: the beat is how the vision keeps
watch. Between beats, never poll. A restart can stop the timer: re-arm it on
your first turn after one.
