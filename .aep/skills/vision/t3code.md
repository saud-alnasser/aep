---
use-when: "running /aep:vision under T3 Code, to launch each effort as its own thread and collect the results"
---

# Vision under T3 Code

T3 Code drives provider CLIs (Claude Code, Codex, and others) and shows each
thread in its sidebar. **One thread is one effort**: one sidebar row, one
worktree, one pull request. Helpers inside an effort are sub-agents of its
thread, never threads of their own. T3's tools reach the agent as
`mcp__t3-code__<name>`; T3 is young, so if a tool named here is missing, check
what the session offers and correct this page.

## Launch one effort

After `aep open <slug> --vision <vision>` printed `surface` and `branch`:

```
t3_thread_launch
  title:             "<effort>: <one-line outcome>"
  workspaceStrategy: { type: "existing_worktree", worktreePath: <surface>, branch: <branch> }
  message:           <the launch prompt below>
  delegatedFrom:     { environmentId, threadId, title }   // this vision thread, when known
```

Pass `branch`, or T3 records none and its pull request features stay off for
that thread. Leave the model and modes to inherit yours unless the vision says
otherwise; a mode above yours is refused. Launch every ready effort in the same
turn.

### The launch prompt

When the provider is Claude Code, start the prompt with a completion condition,
which Claude Code recognises only at the very start of a message:

```
/goal Effort <effort> is closed with `aep close`, every check in
.aep/efforts/<effort>/spec.md ticked with evidence, or closed with --stop naming
what only the human can settle.

Run /aep:effort on <effort>. You are in its worktree. The vision is
<main checkout>/.aep/visions/<vision>.md (an absolute path); read it first. You own the design and the build. Do not
ask the human anything mid-run: decide, record it under # Decisions, and put
what only they can settle under # Needs you. Report when you close.
```

For other providers, drop the `/goal` paragraph. If a thread shows the `/goal`
line as plain text, the provider did not take it; the rest of the prompt still
drives the effort.

## Collect

`t3_thread_wait` on each launched thread. When it times out and returns `next`,
do what `next` says and end your turn; T3 wakes you when a thread finishes.
Never loop on waits or sleeps.

When a thread finishes, `t3_thread_read` it for the final report, and read the
effort's `spec.md` on its branch for the ticked checks and `# Needs you`. Answer
a thread's question with `t3_thread_send` to that thread. An effort that closed
or stopped has no worktree any more: run `aep open <effort>` from the main
checkout first, which recreates it at the same path, then send. Mention a thread
to the human by the `link` T3 returned, verbatim.

## Continuing an effort elsewhere

An effort is its branch and spec, so any runtime can continue it. Commit first;
uncommitted work does not cross. To continue in T3 an effort begun elsewhere,
launch a thread with `existing_worktree` on its surface and `branch` set, as
above. To continue outside T3, run `aep open <effort>` there; it re-enters the
same worktree.

## Things that bite

- `t3_thread_launch` makes a top-level thread. Use it for efforts only; helpers
  inside an effort are the provider's sub-agents, which T3 shows under the
  thread.
- A thread's worktree path is what T3 shows diffs for. Because the effort
  thread runs in the effort's surface, its diff view is the effort's diff.
- Under Claude Code's sandbox, writes outside the thread's worktree are refused;
  the effort's own surface is inside it, so this only matters for the vision
  thread, which writes the vision file and drafts in the main checkout.
- `T3CODE_THREAD_ID` is set in shells under T3. Never invent a thread id.
