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

First read this thread's ids: `environmentId` from `t3_environment_read` (no
arguments), `threadId` from `T3CODE_THREAD_ID`. Every launch links back with
them. Never invent one: without both, drop `delegatedFrom` and the report-back
(its clause and last paragraph), and tell the human each finished effort needs
`/aep:vision <slug>` here.

After `aep open <slug> --vision <vision>` printed `surface` and `branch`:

```
t3_thread_launch
  title:             "<effort>: <one-line outcome>"
  workspaceStrategy: { type: "existing_worktree", worktreePath: <surface>, branch: <branch> }
  message:           <the launch prompt below>
  delegatedFrom:     { environmentId, threadId, title: "Vision <vision>" }
```

Pass `branch`, or T3 records none and its pull request features stay off for
that thread. The model and modes inherit yours unless the vision says
otherwise. Launch every ready effort in the same turn.

### The launch prompt

Fill in every `<...>`:

```
/goal Effort <effort> is closed with `aep close`, every check in its spec.md
ticked with evidence or closed with --stop naming what only the human can
settle, and its report is sent to the vision thread.

Run /aep:effort on <effort> in this worktree. Read the vision first:
<main checkout>/.aep/visions/<vision>.md. You own the design and the build. Do
not ask the human anything mid-run: decide, record it under # Decisions, and
put what only they can settle under # Needs you.

Your last action, whatever the outcome: t3_thread_send (load it first if it is
deferred) with threadId "<threadId>", environmentId "<environmentId>", mode
"queue", and a message starting "Effort <effort> finished:" with the outcome,
the pull request URL or branch, and # Needs you.
```

Claude Code reads `/goal` only at the very start of a message, takes all that
follows as the condition and the first instruction, and refuses more than 4,000
characters. So the brief lives in the draft spec and the vision file, never in
the prompt. For other providers, drop the word `/goal`. The queued report starts
a turn here whether or not `delegatedFrom` wakes you.

## Collect

Right after launching, `t3_thread_wait` once on every new thread, in parallel.
One idle at once may have failed to start (a refused `/goal` looks like this):
read it, and relaunch only on an error. Do what any `next` says, then end your
turn and do not wait again; the tool says to call again without `next`, but
that is polling. Tell the human each effort wakes this thread when it reports,
and `/aep:vision <slug>` (or `#<parent issue>`) picks the vision up if a thread
dies first.

A message starting "Effort <effort> finished:", or a wake from T3, starts your
next turn; a second wake for an effort already handled needs nothing. Read the
thread's final report (`t3_thread_read`) and the effort's `spec.md` on its
branch. Answer a thread with `t3_thread_send`, ending with the report-back
paragraph again. An effort that closed or stopped has no worktree: run
`aep open <effort>` from the main checkout first, then send. Mention a thread
to the human by the `link` T3 returned, verbatim.

## Continuing an effort elsewhere

An effort is its branch and spec, so any runtime can continue it. Commit first;
uncommitted work does not cross. To continue in T3 an effort begun elsewhere,
launch it as above. To continue outside T3, run `aep open <effort>` there; it re-enters the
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
