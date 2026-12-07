---
status: accepted
merge: auto
---

# Outcome

Running AEP cannot quietly fill a disk or litter Windows with drive letters, in
this repository or any other that runs it. Worktrees of finished efforts leave
the disk, even on Windows with deep paths or a shell standing in them; no drive
letter is ever mapped, and any left over is removed; every new worktree is
checked against free space first; builders share the effort's worktree, and
isolation is capped by the script. Existing repositories get all of it by
upgrading to 5.3.0. Released as AEP 5.3.0.

# Context

Seen 2026-12-07 in worldline on Windows (LongPathsEnabled = 0): a vision ran
five efforts in parallel and C: fell from about 1 TB free to under 30 GB.
Merged efforts' worktrees stayed (EPERM while a session stood in them,
"Filename too long" under node_modules, target and CEF); one effort made seven
nested builder worktrees under its own; thirteen `subst` letters piled up, each
showing as another C: in Explorer; nothing checked free space. The human asked
for 5.3.0 and approved its merge. The vision thread then relayed a stronger
requirement from the human: "I want this not to happen at all, in any new
project or this project using AEP": no drive letters ever (the guard refuses
them), Long Paths instead, a disk budget AEP owns, and existing projects reached
by the upgrade.

Measured here on Node 24.22.1: `fs.rmSync` handles long paths, read-only files
and junctions, but with any process standing in a subfolder it stops at the
first EPERM and leaves almost everything on disk. `subst X: /D` succeeds while a
process stands on the letter; mapping a missing folder fails.

# Constraints

- Never touch a worktree whose effort is still open, or delete work that is not
  carried by a branch: uncommitted changes, or detached commits nothing holds.
- Never follow a link or junction out of a worktree while deleting it.
- Scripts stay dependency-free Node; `subst` and `reg` are started only on
  Windows (or a fake the suite names), the guard imports nothing.
- Shipped text stays within its word budgets.

# Checks

- [ ] Removing a worktree deletes everything it can even when a process holds part of it, uses the `\\?\` form on Windows with retries, never follows a link out, and records what it could not delete; a later `aep status`, `open` or `close` finishes it.
- [ ] `aep status`, `open` and `close` sweep: they remove recorded leftovers and worktrees of merged efforts left on disk, and never touch an open effort's worktree or one holding uncommitted work.
- [ ] `close` and `land` release every drive letter pointing into the effort's worktree or its builders; the sweep releases letters into the project whose folder is gone; `status` lists stale letters.
- [ ] `open`, `aep builder` and a recreated worktree refuse below `disk-floor` (default 50 GB) and warn below `disk-warn` (default 100 GB); both are settings in `rules/version-control.md`, overridable per machine by environment.
- [ ] Builders share the effort's worktree by default; `aep builder <effort>` makes an isolated one, capped by `builder-worktrees` (default 1), flat beside the surface, never nested; `close` refuses while one holds work and removes the rest; hand-made worktrees nested in a surface count toward the cap and are cleaned.
- [ ] The guard refuses mapping a drive letter (`subst X: <path>`, `net use` to this machine, `New-PSDrive -Persist`, `DefineDosDevice`, the DOS Devices registry key) and allows `subst X: /D`; it refuses `git worktree add` into `.aep/worktrees/` and the Agent tool's `isolation: "worktree"` in an AEP repository.
- [ ] `aep check` fails on an AEP file or repository reference that tells agents to map a drive letter.
- [ ] On Windows, `install`, `open` and `status` set `core.longpaths` on the repository and say how to turn on `LongPathsEnabled` when it is off; `open` refuses to make a worktree while it is off where the repository sets `long-paths: required`, and warns otherwise.
- [ ] `aep status` shows free space and the disk each worktree uses.
- [ ] `install --update` sweeps an existing repository's stale worktrees and letters.
- [ ] The effort and builder skills, the builder agent, landing and the spec say the same; pre-existing bugs of the same shape are fixed.
- [ ] Released as 5.3.0: changelog with upgrade notes, versions, manifest, reinstall, adapters, index.
- [ ] `node src/scripts/verify.mjs` passes with a test for each fix, and `node .aep/scripts/aep.mjs check` reports no failures.

# Out of scope

- The worldline repository: its own effort handles hard-linked dependency
  seeding and its `subst` reference.
- Turning on `LongPathsEnabled` itself: that needs an administrator, so AEP
  names the command.

# Decisions

# Needs you
