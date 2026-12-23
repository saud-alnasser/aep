---
use-when: "the human asks where things are, what changed or what needs them, comes back after a while, or wants that report on a timer; also each beat of a heartbeat"
---

# /aep:catchup: where things are

One short report, the same every time: what changed since the last one, how
each effort stands, what needs the human, what stopped. A heartbeat is this
report on a timer, and may also act.

| Asked | Do |
| --- | --- |
| `/aep:catchup` | report on what this thread is on: its effort, its vision, else everything open |
| `/aep:catchup <name>` | report on that vision or effort |
| `/aep:catchup all` | report on everything open in this repository |
| `/aep:catchup every 1h` | set the heartbeat, and run the first beat now |
| `/aep:catchup off` | end the heartbeat |
| `/aep:catchup <name>: heartbeat`, `/aep:vision <slug>: heartbeat` | one beat, below |

## The report

`aep catchup` reads the repository: stages, checks, measures, what landed, what
waits, and for each effort what is done (its commits since the last report), now
(its `aep note`) and next (its first open check). Never gather those by hand. You add only what files cannot know, as
JSON, from your runtime's thread list and each thread's last message:

```
node .aep/scripts/aep.mjs catchup <name> --input - <<'EOF'
{ "efforts": { "12-csv": { "thread": "stopped", "by": "limit", "resets": "2026-12-20T14:00" } },
  "decisions": [{ "effort": "12-csv", "question": "Which separator by default?",
                  "options": ["comma", "the system's"], "recommend": "comma: every tool reads it" }] }
EOF
```

`thread` is running, waiting, ended, stopped or failed; `by` is limit, human or
error; a wait is `limit` with its `resets`, `human`, or in `why` what else. Of a running one,
`why` says what it does, in place of an older note. Leave
out what you do not know: the report says so, and wakes nobody on it. Word a
decision the same from beat to beat. Add
`done`, `now` or `next` only where you know better than the files. Give every decision its
options and your recommendation, so one reply settles it. Never state a
percentage nobody measured.

Show its page where your runtime can (`[[skills/effort/runtimes]]`), by its path
and unread: its top comment only repeats the Markdown. Refused a path, run it again
with `--html` and pass the short page it prints. Only a runtime that shows no page
gets the Markdown, line by line: no summary, no new bullets, no word changed. With no page named, show the
one line as text. Never write your own HTML.
After it, say in two or three sentences what matters most, or what you did; add
no second list. The lines after `--- for you` are yours, not the report's.

Asked by the human, a catch-up only reads and reports. It wakes nobody, starts
nothing and changes no file of the project. Where a thread stopped, it offers to
wake it, and their word does.

## The heartbeat

```yaml
heartbeat: 1h                                        # how often; off for none
heartbeat: { every: 1h, wake: off, report: always }  # every choice
```

| Choice | Is | Without it |
| --- | --- | --- |
| `every` | minutes or hours, at least `10m`, or `off` | `30m` for a vision, off for one effort |
| `wake` | `on`: a beat may wake a thread that stopped | `on` |
| `report` | `changes`: one line where nothing changed; `always`: the whole report | `changes` |

A vision's sits in the human's `.aep/settings.local.md`, which git never sees: how
often it wakes is spent from their usage. That wins over the vision file, then over
the other settings files, choice by choice. A single effort has one only where its
spec says so. `every` and `off` from the human are written there; a "never" or
"always" for every project goes to `~/.aep/settings.md`.

**Arm it** when a vision's first effort launches, where your app needs one, or an
effort's spec asks, the way `[[skills/catchup/timers]]` says. Look for this thread's timer
first and change that one; two timers report twice. Then run the first beat
at once, so a beat that never comes is noticed.

**On each beat**, in order:

1. List the threads once. Read the last message only of one that stopped,
   failed, ended or asks something since the last beat.
2. `aep catchup <name> --beat --input -`, with the same JSON; show it as above.
3. Do what its last lines say, and nothing more: what landed to relay, whom to
   wake, what to launch, what this project adds
   (`[[templates/heartbeat.template]]`), and the timer.
4. Carry on with your own unfinished work; a beat is a pause in it, never its
   end. With none, end the turn.

A paused timer beats no more: when you launch, merge or get the answer it waited
for, run a beat yourself, and it says to set the interval again.

A beat repeated after a restart does nothing twice. Between beats, never poll.
A timer can die with its session: when `aep status` says a heartbeat is
overdue, arm it again.

## Waking a thread

Each runtime carries its own threads past a usage limit
(`[[skills/catchup/timers]]`); the heartbeat is behind that, for what did not.
A beat wakes a thread only where all of this holds:

- a vision wakes the efforts it launched, an effort only itself;
- `wake` is on;
- the thread failed, or ended its turn before the work did, or its limit reset
  more than ten minutes ago, and it has not carried on;
- the human did not stop it. Theirs stay stopped until they say so.

Read its state again just before you send, since it may have started. Send
"carry on", ending with the report-back paragraph it was launched with. Never
move it to another provider or account. Where everything waits on one limit, the beat
asks for a single wake-up at the reset in place of the interval.
