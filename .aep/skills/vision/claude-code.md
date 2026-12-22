---
use-when: "running /aep:vision in the Claude Code CLI or another runtime without T3 Code threads, to run each effort in its own session"
---

# Vision in Claude Code

Without T3 Code there is no sidebar of threads, so each effort runs as its own
headless Claude Code session in its own worktree. The vision session launches
them, keeps working, and is notified when each one exits.

## Launch one effort

After `aep open <slug> --vision <vision>` printed `surface`, start a background
shell command (the Bash tool with `run_in_background: true`) in that surface:

```
claude -p "/goal Effort <effort> is closed with aep close, every check in its
spec.md that is not marked human: ticked with evidence or closed with --stop naming
what only the human can settle, and the last message is the report: the outcome, the pull request
URL or branch, and # Needs you.

Run /aep:effort on <effort> in this worktree. Read the vision first:
<main checkout>/.aep/visions/<vision>.md. You own the design and the build. Do
not ask anything mid-run: decide, record it under # Decisions, and put what
only the human can settle under # Needs you."
```

`/goal` must be the first thing in the prompt. Claude Code takes everything
after it as both the completion condition and the first instruction, refuses
more than 4,000 characters, and keeps the session working until a separate
model judges the condition met. So the prompt stays this short: the brief
lives in the draft spec and the vision file. Pass `--name` with the name `aep
open` printed, `--effort <level>`, the
spec's `effort:`, or the cap where the spec is above it, and `--model` with
the roster's model for its tier (`[[skills/effort/levels]]`). Check
`claude --help` on this machine for the flags that set the permission mode and
output format, and pass the human's current mode, never a broader one. Where
they work in auto mode, say so with `--permission-mode auto`: a headless session
does not take it from their settings, and what its classifier refuses there is
refused for that one action, so the run goes on. Add `--max-budget-usd` or
`--max-turns` where the human wants a ceiling. A session in the cloud has
neither a plugin installed for the user nor their `~/.claude/` settings, so
AEP's guard and its gate hook are absent there: keep it to efforts whose branch
a ruleset protects. Set
`CLAUDE_CODE_RETRY_WATCHDOG=1` in the command's environment, so the run waits
out a usage limit by itself; while it waits it is waiting, not stopped. Arm the
heartbeat (`[[skills/catchup]]`) in the vision session with
`/loop <heartbeat> <message>`, both from `aep catchup <slug> --timer`. Write
the session's output to `<main checkout>/.aep/scratch/<effort>.log`, outside the
surface, because the tidy after a merge removes the surface.

Launch every ready effort at once. The harness re-invokes you when each
background command exits, so the exit is the report-back; do not poll or sleep.
If this session ends first, `/aep:vision <slug>` in a new one picks the vision
up from its state.

## Collect

When a session exits, read its log's final report and the effort's `spec.md` on
its branch. Answer a `# Needs you` entry you can settle by running `aep open <effort>` from
the main checkout (it re-enters the worktree, or recreates it at the same path
if it is gone), then resuming that session there with the
answer (`claude --help` lists how to continue a session by id), or starting a
new one. Run either as a background command with its own log, as at launch, so
its exit wakes you again.

## When headless sessions are not available

Run the efforts yourself, one after another, each through `[[skills/effort]]`,
in dependency order. This is slower but uses the same files, so the human can
move any effort to T3 Code or another session at any point with
`aep open <effort>`.

## Helpers inside an effort

These are sub-agents of the effort's session (the Agent tool), never more
sessions. See `[[skills/effort/helpers]]`. Claude Code's own `isolation:
"worktree"` branches from the default branch, not the effort branch, and the
guard refuses it in an AEP repository, so a builder works in the effort's
surface on files nobody else is touching instead.
