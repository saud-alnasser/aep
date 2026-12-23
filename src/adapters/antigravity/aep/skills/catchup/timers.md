---
use-when: "arming, changing or ending a heartbeat's timer, or a thread stopped at a usage limit, in the runtime you are in"
---

# Timers and usage limits, in each tool

`[[skills/catchup]]` says when to arm a timer and whom to wake. This page says
how, tool by tool. Where yours has no row, take the last one.

## A timer

`aep catchup <vision or effort> --timer` prints its title, its interval and the
message it sends on every beat, filled in from `[[templates/heartbeat.template]]`.
Use them word for word. Never write what is being worked on into a timer. What
this project's beats also do goes where that template says, and needs no new
timer.

| Tool | Arm it |
| --- | --- |
| T3 Code | `schedule_task`, below; it runs while T3 Code is open |
| Claude Code | for a vision none, unless the human set `heartbeat:`: the notices its page asks for do it. Else `/loop <interval> <message>`: it ends with the session, comes back on `--resume`, runs up to half its interval late, and expires after 30 days |
| a Claude project | none: the project follows its threads |
| Codex, and any other | none: beat at the start of a turn when `aep status` says one is overdue. For a vision that runs unattended, recommend T3 Code |

No timer on this machine runs while it sleeps.

In T3 Code, find this thread's with `list_scheduled_tasks` first, and change
that one. Arm it with that `title`, the message as `prompt`,
`schedule: { type: "interval", everyMs: <ms> }` and `bindToCurrentThread: true`. `enabled: false` pauses it, `{ type: "once", runAt }`
is one wake-up at a reset, in place of the interval until a beat says to set it again, and `delete_scheduled_task` ends it. A beat that falls in a
running turn waits for it. In Claude Code, the same with the session's list of
scheduled tasks.

### Long tests at night

Where `long-when` is `nightly`, one timer a project runs them, apart from any
heartbeat. In T3 Code: `schedule: { type: "fixed_time", timeOfDay, weekdays }`, with the
prompt "Run `node .aep/scripts/aep.mjs long --base` in the background, and do what it says when it
fails (`[[skills/effort/tests]]`)." Elsewhere the heartbeat says when they are due.

## After a usage limit

Each tool carries its own threads on when the limit resets. The heartbeat
(`[[skills/catchup]]`) is behind that, never instead of it.

| Tool | It carries on |
| --- | --- |
| T3 Code | "Resume after usage limits" in its settings, off until the human turns it on: ask once. It gives up on a reset more than a day old |
| Claude Code, open | by itself (`autoContinueAtUsageLimit`, on by default), where the reset is within 24 hours and the session stays open; after a long sleep it needs Enter. It stops after three resets in a row, and a Remote Control or background session never starts it |
| Claude Code, `claude -p` | `CLAUDE_CODE_RETRY_WATCHDOG=1` in its environment; a spend limit still ends the run |
| a Claude project | by itself, unless "Continue threads automatically when usage limits reset" is off in its settings |
| Codex alone | not by itself: `codex queue --thread <id> --message "carry on" --resume`, once the `resets_at` in the session's newest `rate_limits` under `~/.codex/sessions/` has passed |

Read 2026-12-20: https://code.claude.com/docs/en/interactive-mode,
https://code.claude.com/docs/en/errors, `codex --help` 0.179.0.

A thread that is waiting this way is waiting, not stopped: leave it until ten
minutes after its reset. In T3 Code a thread's status tells the rest:
`interrupted` is the human's stop, `failed` is not.
