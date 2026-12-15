---
status: accepted
effort: high
merge: auto
bypass: never
allow: []
---

# Outcome

Closing an effort frees all the disk it used, and `aep status` tells the
truth about disk, in any repository running AEP. Build output a worktree
reaches outside itself (through a junction, a symlink, or a Cargo
`build.target-dir` redirect) is counted with the worktree, deleted with it
when it is provably that worktree's own, and found again by `status` when an
effort's worktree went without it. A project can name its own cleanup command
(`teardown:`), run after AEP removes a worktree. `status` warns while efforts
run and free space falls toward the floor, naming what uses the most, and
reports and clears what closed efforts left behind. Released as AEP 5.5.0.

# Context

Seen in Worldline on 2026-12-15: the drive went from 285 GB to 44 GB free in
8 hours; about 560 GB of finished efforts' build output stayed on disk. On
Windows each Worldline worktree builds its Rust target in `C:\wl\t\<worktree>`
(MSVC cannot write past 260 characters), reached through a `target` junction
and an ignored `.cargo/config.toml` setting `build.target-dir`; the target
holds a `.worktree` file naming its owner checkout, and no `CACHEDIR.TAG`
(Worldline's `tools/cargo/target.mjs`). `aep close` removed the worktree and
its junction, never the directory; `disk.mjs`'s `treeSize` skips links, so a
worktree with 145 GB behind its junction showed as 434 MB; the floor only
refused new worktrees. Worldline's own `pnpm rust:clean-stale` removes stale
targets; AEP never ran it. Ordered by the human, relayed by the Worldline
vision thread, through to merge and release.

Measured here: sizing one 145 GB target takes 22 s; a walk for links that
skips `.git`, `node_modules`, cache-tagged folders and nested checkouts takes
0.1 s over Worldline's main checkout. Git for Windows does not list a junction
in `git status`, so links are found by walking.

# Constraints

- Never delete a directory another live checkout of the repository reaches,
  lies in, or contains; never one holding a `.git`; never a drive root, the
  home folder or the AEP home; never a file a link points to.
- Removing a link never enters it; only a target judged owned is deleted, by
  itself, deliberately.
- Unproven ownership is reported, never deleted unasked.
- Scripts stay dependency-free Node; the suite tests junctions on Windows
  and symlinks elsewhere.
- Shipped text stays within its word budgets.

# Checks

- [ ] `close` (and every removal: `land`'s tidy, the sweep, builders) deletes a target the worktree reaches by junction, symlink or `build.target-dir` when it is owned (an owner file naming the worktree, `CACHEDIR.TAG`, or named for the worktree), and keeps one another live checkout reaches, one inside or around a checkout, one with a `.git`, one an owner file gives to another checkout, an unmarked one, and a linked file; the junction is removed without entering it. Evidence: verify `disk`.
- [ ] A removal cut short (a held file in the target) is recorded and the next `status` finishes it. Evidence: verify `disk`.
- [ ] `teardown:` in `rules/version-control.md` runs once in the main checkout after a command removed a worktree, with the removed paths in `AEP_REMOVED`; its failure is reported, not thrown; with nothing removed it does not run. Evidence: verify `disk`.
- [ ] `status` sizes each worktree with what it reaches (text and JSON name each target and its size), and a link is counted once. Evidence: verify `disk`.
- [ ] Below `disk-warn`, `status` warns naming the worktrees and leftovers that use the most, by size; the session board, which does not size, points to `aep status`. Evidence: verify `disk` through `AEP_DISK_WARN`.
- [ ] `status` remembers what live worktrees reach; when a worktree goes by other means, the next `status` clears its owned targets. A folder beside a known target, named for an effort of this repository whose worktree is gone, is cleared when its owner file names that gone worktree, else reported with its size and cleared by `aep status --clear`. Evidence: verify `disk`.
- [ ] specs.md, the seed `rules/version-control.md`, the landing and manage pages say the same; the upgrade notes tell an existing repository to add `teardown:` where its tools build outside the worktree. Evidence: read, `verify` budgets and links.
- [ ] Released as 5.5.0: changelog, versions, manifest, reinstall, adapters, index. Evidence: release steps per `references/build`.
- [ ] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures. Evidence: the full run's counts.

# Out of scope

- Changing Worldline; its vision thread adds `teardown: "pnpm rust:clean-stale"` and upgrades.
- Redirects other than Cargo's (`CARGO_TARGET_DIR` in the environment, other build tools' settings): a project names its own `teardown:`.
- Making the size walk asynchronous or cached.

# Decisions

# Needs you
