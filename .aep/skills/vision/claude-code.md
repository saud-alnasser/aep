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
claude -p "/goal Effort <effort> is closed with aep close, every check ticked
with evidence, or closed with --stop naming what only the human can settle.

Run /aep:effort on <effort>. The vision is .aep/visions/<vision>.md; read it first.
You own the design and the build. Do not ask anything mid-run: decide, record it
under # Decisions, and put what only the human can settle under # Needs you."
```

`/goal` must be the first thing in the prompt; Claude Code then keeps the
session working until a separate model judges the condition met. Check
`claude --help` on this machine for the flags that set the permission mode and
output format, and pass the human's current mode, never a broader one. Write
the session's output to `.aep/scratch/<effort>.log` so you can read the report.

Launch every ready effort at once. The harness re-invokes you when each
background command exits; do not poll or sleep.

## Collect

When a session exits, read its log's final report and the effort's `spec.md` on
its branch. Answer a `# Needs you` entry you can settle by resuming that session
(`claude --help` lists how to continue a session by id) with the answer, or by a
new session in the same surface.

## When headless sessions are not available

Run the efforts yourself, one after another, each through `[[skills/effort]]`,
in dependency order. This is slower but uses the same files, so the human can
move any effort to T3 Code or another session at any point with
`aep open <effort>`.

## Helpers inside an effort

These are sub-agents of the effort's session (the Agent tool), never more
sessions. See `[[skills/effort/helpers]]`. Claude Code's own `isolation:
"worktree"` branches from the default branch, not the effort branch, so a builder
works in the effort's surface on files nobody else is touching instead.
