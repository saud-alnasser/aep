---
status: accepted
effort: high
merge: auto
bypass: never
allow: []
---

# Outcome

An effort's builds cannot quietly fill the disk, in any repository running
AEP, and AEP says truthfully where the disk went. Build output a worktree
reaches outside itself (through a junction, a symlink, or Cargo's
`build.target-dir`) is counted with the worktree, deleted with it when it is
provably the worktree's own, and found again by `status` when a worktree went
without it. A running effort's Cargo output stays bounded: superseded copies
and stale incremental caches are trimmed. Folders a project writes outside its
checkout are declared in its rules, each with an owner and a cleanup command
that runs after AEP removes worktrees; `status` flags reach into undeclared
places and agent-made folders at a drive root, and the protocol tells agents
not to make them. Below the warning mark `status` names what uses the most.
Released as AEP 5.5.0.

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

The vision thread then relayed more from the human, for the same fix: one
running effort's target reached 145 GB because Cargo never deletes superseded
outputs (770 test executables for 304 binaries, 828 PDBs at 36 GB, 2,884
incremental caches at 55 GB); and agents and tooling wrote outside the
checkout (`C:\wl\t`, and earlier odd folders at the root of C:). "why agents
don't respect the boundaries set by aep". The vision's one-off trim keeps the
newest copy of each name in `*/deps` and removes incremental caches untouched
for six hours.

Measured here: sizing one 145 GB target takes 22 s; a walk for links that
skips `.git`, `node_modules`, cache-tagged folders and nested checkouts takes
0.1 s over Worldline's main checkout. Git for Windows does not list a junction
in `git status`, so links are found by walking.

# Constraints

- Never delete a directory another live checkout of the repository reaches,
  lies in, or contains; never one holding a `.git`; never a drive root, the
  home folder or anything holding it, or anything in or around the AEP home;
  never a file a link points to.
- Removing a link never enters it; only a target judged owned is deleted, by
  itself, deliberately.
- Unproven ownership is reported, never deleted unasked.
- A trim never touches a profile a build wrote to in the last ten minutes, nor
  the newest copy of any output.
- Scripts stay dependency-free Node; the suite tests junctions on Windows
  and symlinks elsewhere.
- Shipped text stays within its word budgets.

# Checks

- [ ] `close` (and every removal: `land`'s tidy, the sweep, builders) deletes a target the worktree reaches by junction, symlink or `build.target-dir` when it is owned (an owner file naming the worktree, `CACHEDIR.TAG`, or named for the worktree), and keeps one another live checkout reaches, one holding a checkout, one with a `.git`, one an owner file gives to another checkout, an unmarked one, and a linked file; the junction is removed without entering it. Evidence: verify `disk`.
- [ ] A removal cut short (a held file in the target) is recorded and the next `status` finishes it. Evidence: verify `disk`.
- [ ] `outside:` in `rules/version-control.md` declares each folder outside the checkout with `path`, `owner` and `cleanup`; after a command removed worktrees, each declared `cleanup` runs once in the main checkout with the removed paths in `AEP_REMOVED`; a failure is reported, not thrown; with nothing removed none runs. `aep check` fails an entry missing a field or with a relative path. Evidence: verify `disk` and `check`.
- [ ] `status` warns when a worktree reaches a folder no `outside:` entry declares, and names folders at the root of the repository's drive that look made by tooling (a checkout, a build or cache marker, or folders named for this repository's efforts) and are not declared. Evidence: verify `disk`, the root scanned through an override.
- [ ] The guard lets a write into a declared `outside:` folder through, and still asks about any other write outside the project. Evidence: verify `guard`.
- [ ] `status` sizes each worktree with what it reaches (text and JSON name each target and its size), and a link is counted once. Evidence: verify `disk`.
- [ ] The sweep (status, open, close) trims each live effort's Cargo output: older copies of a name in `deps` and incremental caches untouched for `trim-after` hours (default 6, 0 off), never a profile written to in the last ten minutes, never the newest copy; what it freed is reported. Evidence: verify `disk` with aged files.
- [ ] Below `disk-warn`, `status` warns naming the worktrees and leftovers that use the most, by size; the session board, which does not size, points to `aep status`. Evidence: verify `disk` through `AEP_DISK_WARN`.
- [ ] `status` remembers what live worktrees reach; when a worktree goes by other means, the next `status` clears its owned targets. A folder beside a known target, named for an effort of this repository whose worktree is gone, is cleared when its owner file names that gone worktree, else reported with its size and cleared by `aep status --clear`. Evidence: verify `disk`.
- [ ] The protocol tells agents never to make a folder at a drive root or outside the checkout unless a rule declares it; specs.md, the seed `rules/version-control.md`, and the manage and landing pages say the same; the upgrade notes tell an existing repository to declare its outside folders. Evidence: read, `verify` budgets and links.
- [ ] Released as 5.5.0: changelog, versions, manifest, reinstall, adapters, index. Evidence: release steps per `references/build`.
- [ ] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures. Evidence: the full run's counts.

# Out of scope

- Changing Worldline; its vision thread declares `C:\wl\t` with `pnpm rust:clean-stale` as its cleanup and upgrades.
- Redirects other than Cargo's (`CARGO_TARGET_DIR` in the environment, other build tools' settings).
- Trimming build tools other than Cargo; a project's own cleanup covers them.
- Parsing shell commands for folders they make: the status scan finds what was made.
- Making the size walk asynchronous or cached.

# Decisions

# Needs you
