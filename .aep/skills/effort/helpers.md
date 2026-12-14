---
use-when: "deciding whether part of an effort should go to a sub-agent or a script, and briefing a sub-agent well"
---

# Helpers: when another agent pays

A helper starts cold. It re-reads what you already know, it cannot see your
reasoning, and its work comes back as a summary you must trust or re-check.
Measured on real AEP runs, each one spent about 32k tokens just getting
oriented, and splitting one design across helpers produced work nobody owned.
So the default is that you do the work yourself.

## When a helper pays

| Helper | Use it when | Agent |
| --- | --- | --- |
| scout | a wide, read-only question would flood your context: searching a large codebase, reading many docs, comparing libraries | `[[agents/scout]]` |
| reviewer | the effort is built and needs eyes that did not write it | `[[agents/reviewer]]`, through `[[skills/review]]` |
| builder | a large slice is genuinely independent: its own files, its own tests, no design decisions shared with the rest | `[[agents/builder]]` |

Do not use a helper:

- for anything you can finish in a handful of tool calls;
- to double-check your own work (verify it yourself; that is what checks are for);
- for one item of a checklist, or one instance of a repeated pattern (do them
  together; splitting forces hand merges);
- for design or UI. One mind owns the look and the architecture.

At most three helpers at once. Fewer, larger slices beat many thin ones.

## Build the lever first

Work that repeats (the same edit across many files, a rename, a migration of
many records, a check run by hand again and again) gets a script or codemod
before it gets hands. Write it, run it on two cases, read the diff, then run it
on all. A script is cheaper than a helper and exact where a helper is roughly
right; keep it in the commit when the repository will need it again.

A script or lifecycle step that changes state converges: rerun after a crash,
restart or retry, it reads what exists, applies only the difference, and
leaves nothing the next run cannot recognize as stale (write to a temporary
path, then rename). Ask what happens if it runs twice.

Adapted from pstack's principles, `principle-make-operations-idempotent` among
them, by Lauren Tan (MIT licence), https://github.com/cursor/plugins/tree/main/pstack.

Each runs at its own reasoning effort, never above the cap: a builder at the
effort's level and tier, a reviewer at high on strong, a scout at medium on
fast (`[[skills/effort/levels]]`). Pass both on every dispatch
(`[[skills/effort/runtimes]]`) and log each.

## Briefing

A helper knows only its brief. Give it, in plain words:

- **the goal of its slice**, and why it matters to the effort;
- **where to work**: the surface's absolute path, and the files it owns;
- **what it must not touch**: other helpers' files, the spec, git history;
- **what to read**: the spec, its notes, the code it extends, by path;
- **how it knows it is done**: its checks;
- **what to return**: what it built or found, what it verified and how,
  decisions it made, and anything left open, in a few hundred words.

Point at files instead of pasting them. Say what you already ruled out.

## Where builders work

A builder works in the effort's own surface, on files nobody else is touching,
and does not commit; you review its return and commit. Each worktree carries a
full build, so builders share yours.

Where one truly cannot share it, `aep builder <effort>` makes an isolated
worktree beside the surface, after checking free space, capped by
`builder-worktrees` in `rules/version-control.md` (default 1). That builder
commits there; you cherry-pick its commits, then
`aep builder <effort> --release <name>`. Close refuses while one holds work and
removes the rest. A runtime's worktree isolation, or a `git worktree add` under
`.aep/worktrees/`, is refused by the guard. Never map a drive letter to shorten
a path: turn on Windows long paths.

## Running them

Start independent helpers together, in one message, in the background where the
runtime allows, and keep working. Do not poll; the runtime tells you when one
finishes. A helper stopped by a usage limit is resumed with its context (in
Claude Code, a message to the same agent), not started again from scratch.

## Taking the result

Read what came back critically. Check the claims that matter against the files.
A helper's confident summary is not evidence; the diff and the checks are.
