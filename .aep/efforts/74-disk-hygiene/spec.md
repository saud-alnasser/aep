---
status: implemented
title: Disk hygiene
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

- [x] Removing a worktree deletes everything it can even when a process holds part of it, uses the `\\?\` form on Windows with retries, never follows a link out, and records what it could not delete; a later `aep status`, `open` or `close` finishes it. Evidence: verify `disk`: a folder held by a process on Windows (permissions on POSIX) and a junction pointing out; the rest goes, the outside survives, the record is written and `status` finishes it.
- [x] `aep status`, `open` and `close` sweep: they remove recorded leftovers and worktrees of merged efforts left on disk, and never touch an open effort's worktree or one holding uncommitted work. Evidence: verify `disk` and `merged`: status sweeps merged leftovers and keeps an open effort, uncommitted work, and new work at a recorded path.
- [x] `close` and `land` release every drive letter pointing into the effort's worktree or its builders; the sweep releases letters into the project whose folder is gone; `status` lists stale letters. Evidence: verify `disk` through the `subst` stand-in: close releases Q: and R: into the surface, not S:; the sweep releases a stale T:; status lists letters.
- [x] `open`, `aep builder` and a recreated worktree refuse below `disk-floor` (default 50 GB) and warn below `disk-warn` (default 100 GB); both are settings in `rules/version-control.md`, overridable per machine by environment. Evidence: verify `disk`: floor refuses `open`, `builder` and a recreated surface, mark warns, `AEP_DISK_FLOOR` overrides, re-entry warns.
- [x] Builders share the effort's worktree by default; `aep builder <effort>` makes an isolated one, capped by `builder-worktrees` (default 1), flat beside the surface, never nested; `close` refuses while one holds work and removes the rest; hand-made worktrees nested in a surface count toward the cap and are cleaned. Evidence: verify `disk`: cap 1, detached beside the surface, release refused until cherry-picked, `--discard`, close refuses on builder work, a hand-nested worktree counts and goes at close, cap 0.
- [x] The guard refuses mapping a drive letter (`subst X: <path>`, `net use` to this machine, `New-PSDrive -Persist`, `DefineDosDevice`, the DOS Devices registry key) and allows `subst X: /D`; it refuses `git worktree add` into `.aep/worktrees/` and the Agent tool's `isolation: "worktree"` in an AEP repository. Evidence: verify `disk` and `guard`: each mapping form denied in Bash and PowerShell, `/D`, listing, search and deletion allowed, no grant lifts it; `git worktree add` under `.aep/worktrees/`, Agent isolation and `EnterWorktree` refused.
- [x] `aep check` fails on an AEP file or repository reference that tells agents to map a drive letter. Evidence: verify `disk`: a reference saying to build from a subst drive letter, or a fenced mapping, fails; refusals, headings, history and friction pass.
- [x] On Windows, `install`, `open` and `status` set `core.longpaths` on the repository and say how to turn on `LongPathsEnabled` when it is off; `open` refuses to make a worktree while it is off where the repository sets `long-paths: required`, and warns otherwise. Evidence: verify `disk`: through the `reg` stand-in, open warns with the command and sets `core.longpaths`; `long-paths: required` refuses.
- [x] `aep status` shows free space and the disk each worktree uses. Evidence: verify `disk`: status JSON and text carry free space, floor, each worktree's size and leftovers.
- [x] `install --update` sweeps an existing repository's stale worktrees and letters. Evidence: verify `disk`: `install --update` removes a merged leftover and sets `core.longpaths`.
- [x] The effort and builder skills, the builder agent, landing and the spec say the same; pre-existing bugs of the same shape are fixed. Evidence: helpers.md, builder.md, landing.md, vision/claude-code.md, manage.md and specs.md updated; review fixed the same-shape bugs (fail-open `workIn`, a second close deleting a detached surface).
- [x] Released as 5.3.0: changelog with upgrade notes, versions, manifest, reinstall, adapters, index. Evidence: 5.3.0 in protocol, plugin and stamps; CHANGELOG with upgrade notes; manifest, install, adapters and index regenerated.
- [x] `node src/scripts/verify.mjs` passes with a test for each fix, and `node .aep/scripts/aep.mjs check` reports no failures. Evidence: full `verify.mjs`: 1397 passed, 0 failed; `aep check`: 51 artifacts, 0 failures.

# Out of scope

- The worldline repository: its own effort handles hard-linked dependency
  seeding and its `subst` reference.
- Turning on `LongPathsEnabled` itself: that needs an administrator, so AEP
  names the command.

# Decisions

- **`long-paths` defaults to `warn`, `required` is opt-in.** Most repositories
  never reach 260 characters, and refusing by default would stop AEP on every
  Windows machine without the registry key, which only an administrator can
  set. A project known to need long paths (worldline's CEF build) sets
  `required`, so `open` refuses there instead of failing mid-build.
- **`builder-worktrees` defaults to 1**, inside the human's "0 or 1": sharing
  the surface is the default the skills teach, and one isolated slice stays
  possible without a settings change.
- **Builder worktrees are detached and beside the surface** (`<effort>.b<n>`),
  never inside it, so removing the surface never races a builder and no branch
  is left behind; the owner cherry-picks, and release checks the patches
  arrived.
- **The environment overrides the repository's floor**: free space belongs to
  the machine, and a CI runner or a small disk sets it without a commit.
- **Letters are released at every close**, kept surface or not: a letter is
  never needed by AEP, and nothing else unmaps it.
- **Re-entering a surface that exists only warns**: it makes nothing new on
  disk, and refusing would strand the effort's work.
- **The board stays read-only for the session hook**; `status` is the sweep,
  and the hook neither deletes nor sizes, so a session start stays fast.
- **The removal record is written before deleting**, so a run killed midway is
  still finished; a record whose path now holds another branch or head is
  dropped, never deleted.
- **An unfinished removal still unregisters the worktree and deletes the merged
  branch**: what is left is plain files the record owns.
- **`install --update` sweeps through the installed `aep status`**, so the
  sweep that runs is the release just installed.
- **The suite tests Windows behaviour everywhere** through a stand-in for
  `subst` and `reg` named by `AEP_WINDOWS`, and holds a file open on Windows
  (a child process standing in a folder) or by permissions on POSIX.
- **`status` now tidies merged efforts' worktrees** that it used to only hide,
  so the merged tests expect the sweep, not `close`, to remove them.
- **Review (one reviewer, Opus):** fixed: a sweep could delete new work in a
  builder made at a recorded path (builder now drops the record, and the sweep
  keeps anything added or changed there); `workIn` failed open when `git
  status` failed; the removal record had no lock and could lose its `path`;
  the guard denied any mention of `DefineDosDevice` (now only a call); `aep
  check` failed on headings, history and the friction log (now the mapping
  form, or `subst` beside a drive letter); a second `close` deleted a surface
  that left its branch without judging its work (pre-existing); plus `-Pe`,
  `net use` with no letter, deleting a DOS Devices entry, `EnterWorktree`,
  8.3 letter targets, letters into kept builders, releasing a builder after
  its effort ended, the builder cap under concurrency, and per-level rmdir
  retries. Declined: a volume mount point inside a worktree (needs an
  administrator to make, and Node cannot tell it from a folder cheaply);
  `Start-Process subst` and mappings built from variables (the guard reads
  commands, not their values); a stacked parent's worktree swept once its
  child merged (nothing committed is lost, and the branch is merged).
- **Second review round** fixed: PowerShell's own `[K]::DefineDosDevice(`
  call slipped past the narrowed guard; the lock was held through a builder's
  checkout (it now covers only registration, `--no-checkout`, and is released
  only by its owner, retrying EPERM); a removal cut short after its
  `.gitignore` went read as new work (a deletion now marks a removal under
  way); `open` drops a record at the surface it makes; `close`'s kept path
  reports builders and releases their letters; the record keeps its date;
  `EnterWorktree` has its own reason; `aep check` catches a letter named
  beside `subst`.

# Needs you
