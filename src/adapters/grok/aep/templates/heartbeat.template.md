---
use-when: "setting a heartbeat's timer, or saying what a beat also does in this project, for every project, or for one vision or effort"
---

# Template: heartbeat

## The message

What the timer sends on every beat, filled in by `aep catchup <name> --timer`.
It is general: it names the vision or effort and never what it is busy with, so
one timer serves from the first beat to the last. The threads, the steps and
the project's own part are read fresh each time.

```text
{{call}}

A timer sent this, not the human: one beat of the heartbeat of {{title}}.

1. Read where each thread stands, and its last message.
2. Run `node .aep/scripts/aep.mjs catchup {{name}} --beat --input -` with that, and show its report as printed.
3. Do what its last lines say: whom to wake, what to launch, what this project adds, what becomes of the timer.
4. Carry on with your own unfinished work, or end the turn.

In full: `.aep/skills/catchup.md`, "On each beat".
```

## What a project adds

Never in the message: an edit there would need the timer set again. Copy this
to `.aep/references/heartbeat.md` for every beat in the project, or to
`~/.aep/references/heartbeat.md` for yours everywhere. One vision or effort has
its own in a `# Heartbeat` part of its file. All that exist apply, and a beat's
last lines name them.

```markdown
---
use-when: "a heartbeat beats here: what it reads, does and says besides the report"
---

# Heartbeat

## Also read
- <the nightly run: `gh run list --workflow nightly --limit 1`>

## Also do
- <where that run failed, say so to the effort that landed last>

## Also say
- <the pass rate, with its run>
```

Keep it to a few lines, since every beat reads it, and to what changes nothing
when done twice. It grants nothing: what an effort may do stands in its spec and
its vision.
