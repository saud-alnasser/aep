---
use-when: "deciding whether part of an effort should go to a sub-agent or a script, and briefing a sub-agent well"
---

# Helpers: when another agent pays

A helper buys time, by working beside you, or a view that is not yours. It does
not buy a better answer: it starts cold, cannot see your reasoning, and its
work comes back as a summary you must trust or re-check. Measured on real AEP
runs, each one spent about 32k tokens just getting oriented, and splitting one
design across helpers produced work nobody owned. So by default you do
the work yourself.

## When a helper pays

| Helper | Use it when | Agent |
| --- | --- | --- |
| scout | a wide, read-only question can be answered while you build: searching a large codebase, reading many docs, comparing libraries | `[[agents/scout]]` |
| lookup | a fact stands written somewhere you can name, and fetching it would fill your context: a page, a long log | `[[agents/lookup]]` |
| reviewer | the effort is built and needs eyes that did not write it | `[[agents/reviewer]]`, through `[[skills/review]]` |
| eye | 3D work, a mockup, new/redesigned screen or lasting proposal, once | `[[agents/eye]]`, through `[[skills/effort/fresh-look]]` |
| builder | a large slice is genuinely independent: its own files, its own tests, no design decisions shared with the rest | `[[agents/builder]]` |

Do not use a helper:

- for anything you can finish in a handful of tool calls;
- to double-check your own work (verify it yourself; that is what checks are for);
- for one item of a checklist, or one instance of a repeated pattern (do them
  together; splitting forces hand merges);
- to design, UI included. One mind owns the look and the architecture; an eye only says
  what it sees.

At most three helpers at once.

## Build the lever first

Work that repeats (the same edit across many files, a rename, a migration of
many records, a check run by hand again and again) gets a script or codemod
before it gets hands. Write it, run it on two cases, read the diff, then run it
on all. Commit it if it will be needed again.

A script or lifecycle step that changes state converges: rerun after a crash,
restart or retry, it reads what exists, applies only the difference, and
leaves nothing the next run cannot recognize as stale (write to a temporary
path, then rename). Ask what happens if it runs twice.

Each runs at its own reasoning effort, never above the cap: a builder at the
effort's level and tier, a reviewer at high on strong, an eye at medium on
strong, a scout or a lookup at medium on fast (`[[skills/effort/levels]]`). Pass both on every dispatch
(`[[skills/effort/runtimes]]`) and log each.

## Briefing

A helper knows only its brief:

- **the goal of its slice**, and why it matters to the effort;
- **where to work**: the surface's absolute path, and the files it owns;
- **what it must not touch**: other helpers' files, the spec, git history;
- **what to read**: the spec, its notes, the code it extends, by path;
- **how it knows it is done**: its checks;
- **what to return**: what it built or found, what it verified and how,
  decisions it made, and anything left open, in a few hundred words.

Point at files; say what is ruled out.

## Where builders work

A builder works in the effort's own surface, on files nobody else is touching,
and does not commit; you review its return and commit. Each worktree carries a
full build, so builders share yours.

Where one truly cannot share it, `aep builder <effort>` makes an isolated
worktree beside the surface, after checking free space, capped by
`builder-worktrees` in `settings.md` (default 1). That builder
commits there; you cherry-pick its commits, then
`aep builder <effort> --release <name>`. Close refuses while one holds work and
removes the rest. A runtime's worktree isolation, or a `git worktree add` under
`.aep/worktrees/`, is refused by the guard. Never map a drive letter to shorten
a path: turn on Windows long paths.

## Running them

Start independent helpers in one message, in the background where the
runtime allows, and keep working. Do not poll. A helper stopped by a usage limit is resumed with its context (in
Claude Code, a message to the same agent), not started again from scratch.

## Taking the result

Check the claims that matter against the files.
Its summary is not evidence; the diff and the checks are.
