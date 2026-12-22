---
use-when: "setting a heartbeat's timer, or saying what a beat also does in this project, for every project, or for one vision or effort"
---

# Template: heartbeat

## The message

What the timer sends on every beat, filled in by `aep catchup <name> --timer`.
It holds all a beat needs, so a beat opens no page, and it names the vision or
effort but never what it is busy with, so one timer serves to the end.

```text
{{call}}

A timer sent this, not the human. One beat of the heartbeat of {{title}}: say what changed, keep the work moving, and spend as little as that takes.

1. List the threads once, for their states. Read the last message only of one that stopped, failed, ended or asks something since the last beat.
2. Pass those states, as JSON on stdin, to `node .aep/scripts/aep.mjs catchup {{name}} --beat --input -`. It reads what is done, under way and next from the files itself:
   {"efforts":{"<effort>":{"thread":"running|waiting|ended|stopped|failed","by":"limit|human|error","resets":"<ISO time>","why":""}},"decisions":[{"effort":"<effort>","question":"","options":[],"recommend":""}]}
3. Show the report as its `show:` line says: its page, by its path, unread. If a path is refused, or you know it will be, run step 2 with `--html` added and pass the short page it prints; never show text instead to save usage. One line means nothing changed: show that line alone.
4. Do what the lines after `--- for you` say, and nothing more.
5. Go back to your own unfinished work. With none, end the turn.

This message is not the human's answer: what waits for them keeps waiting. Only if a step is unclear, read "On each beat" in `.aep/skills/catchup.md`.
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
