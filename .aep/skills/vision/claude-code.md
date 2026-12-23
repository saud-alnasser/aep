---
use-when: "running /aep:vision in Claude Code, its desktop app or a terminal, outside a Claude project, to run each effort in a session of its own on this machine"
---

# Vision in Claude Code

One session, this one, runs the vision. Each effort is a background session of
Claude's own, in its own worktree on this machine: Claude keeps it, lists it and
carries messages both ways. In another runtime without threads, run the efforts
as the last part says.

Say first that this session runs it: `aep take <slug>`. It names whom to tell
where another app ran it until now.

## Launch one effort

```
node .aep/scripts/aep.mjs launch <effort>
```

after `aep open <slug> --vision <vision>`. It starts the session under its name,
in its surface, on the model and at the level its spec asks for, and gives it what
every thread of a vision is told (`[[templates/launch.template]]`). Launch every
ready effort at once. Run again it starts nothing twice: it says whose session has
the effort, or carries on one that ended, with all it knew.

It passes no permission mode, so the session starts as one the human opens in that
folder would. Never pass a broader one. What the runtime refuses it, it sends here.

Then do what `next` says: `SendMessage` with `notify_when_idle` and no message, once
for each. That one notice is what replaces a timer: you are told when the session
stops, whether or not it reported. It lasts twelve hours, so ask again where one
runs longer.

## Collect

End your turn. A report, a "needs:" or a notice wakes you. Then reconcile from the state
(`aep status`, the forge, `claude agents --json`), read the effort's `spec.md` on its
branch, and answer with `SendMessage` to the session's name. A session the list does
not show has ended: `aep launch <effort>` brings it back. A notice without a report
means it stopped early: read `claude logs <id>`, and send it "carry on" with what it
needs. Once an effort merged and `aep close` tidied it, `claude stop <id>` and `claude rm <id>` end
its session and take it off the list; only those you launched, and never sooner: `rm` may
take a worktree with it.

Your answer is no permission: a prompt open in a session is answered there, with
`claude attach <id>`. Grants (`[[skills/effort/grants]]`) are read from the files, so
most need none.

## Heartbeat

Arm no timer: the notices do its work, at no cost while nothing happens. Run one beat
(`aep catchup <slug> --beat --input -`) when you come back after a restart, a
usage limit or a night. Arm `/loop` (`[[skills/catchup/timers]]`) only where the human
set `heartbeat:` themselves.

## What bites

- **A restart of the computer** ends the sessions, and none starts again by itself:
  `aep launch <effort>` for each brings it back.
- **A usage limit** stops a background session until somebody writes to it. This
  session carries on by itself where its app is set to; its first act is then "carry on" to each of them.
- **A message held back**: a session in another permission mode may wait for the human before
  it reads one. Its notice and `aep status` still tell how it stands.
- **The app's list**: the documentation does not say whether its sidebar or the phone shows
  a background session. `claude agents` always does.
- **This session** is one the human opened, never a background one: Claude keeps those from
  writing in the main checkout, where the vision file is.
- **In Anthropic's cloud** a session has none of AEP's hooks. Keep to efforts whose
  branch a ruleset protects, and leave their merge to the human.

## Without background sessions

Run the efforts yourself, one after another, each through `[[skills/effort]]`, in
dependency order. The files are the same, so any of them can move to another app
at any point.

## Helpers inside an effort

These are sub-agents of the effort's session, never more sessions
(`[[skills/effort/helpers]]`). Claude Code's own `isolation: "worktree"` branches
from the default branch, and the guard refuses it: a builder works in the effort's
surface, on files nobody else is touching.
