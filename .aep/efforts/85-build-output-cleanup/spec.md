---
status: accepted
effort: high
merge: auto
bypass: never
allow: []
reviewed: 17d2f61903c9aa546e98f19a616f532e91412444
rounds: 1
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

- [x] `close` (and every removal: `land`'s tidy, the sweep, builders) deletes a target the worktree reaches by junction, symlink or `build.target-dir` when it is owned (an owner file naming the worktree, `CACHEDIR.TAG`, or named for the worktree), and keeps one another live checkout reaches, one holding a checkout, one with a `.git`, one an owner file gives to another checkout, an unmarked one, and a linked file; the junction is removed without entering it. Evidence: verify `disk` (169/169): named, cache-tagged and Cargo owner-file targets deleted; shared, theirs, plain, `.git`, holding-the-checkout and linked-file targets kept with reasons; a held junction removal leaves its outside folder intact.
- [x] A removal cut short (a held file in the target) is recorded and the next `status` finishes it. Evidence: verify `disk`: a held `debug/pinned` stays, `.removing.json` carries its `reach`, status lists it while held and deletes it and drops the record once released.
- [x] `outside:` in `rules/version-control.md` declares each folder outside the checkout with `path`, `owner` and `cleanup`; after a command removed worktrees, each declared `cleanup` runs once in the main checkout with the removed paths in `AEP_REMOVED`; a failure is reported, not thrown; with nothing removed none runs. `aep check` fails an entry missing a field or with a relative path. Evidence: verify `disk`: the cleanup runs once in main with the worktree in `AEP_REMOVED`, none on a status that removed nothing, a failing one (exit 3) reported; `disk-outside-check` fails a relative path, a missing cleanup, a one-line entry and `trim-after: soon`.
- [x] `status` warns when a worktree reaches a folder no `outside:` entry declares, and names undeclared folders at the root of the repository's drive tied to this repository (holding, within three levels, a folder named for one of its efforts or an owner file naming one of its checkouts); another project's build folders are not named. Evidence: verify `disk`: "2 folders outside the checkout that worktrees build into are not declared"; under `AEP_SCAN_ROOT` the effort-named and owner-file folders are named, another repository's, a Cargo project, `Windows`, `$Recycle.Bin`, a plain folder and a declared one are not. Read-only on this machine: `madeFor('C:\\')` with Worldline's names and checkouts finds `C:\wl` (1 ms); AEP's own install sweep no longer names it.
- [x] The guard lets a write into a declared `outside:` folder through, and still asks about any other write outside the project. Evidence: verify `guard` (354/354): a write under a declared `outside:` path is allowed; a sibling sharing its prefix still asks.
- [x] `status` sizes each worktree with what it reaches (text and JSON name each target and its size), and a link is counted once. Evidence: verify `disk`: an effort's `size_bytes` counts its 3 MB linked target once, `reach` names the path and `via: target`; text reads "of it in …, through target".
- [x] The sweep (status, open, close) trims each live effort's Cargo output: older copies of a name in `deps` and incremental caches untouched for `trim-after` hours (default 6, 0 off), never a profile written to in the last ten minutes, never the newest copy; what it freed is reported. Evidence: verify `disk`: `trimCargo` deletes the older copies past 6 h, keeps the newest (however old), unhashed files and a recent incremental cache, skips a profile written to now, does nothing at 0; status trims a live worktree's linked target and reports "trimmed 8 KB …", running no cleanup.
- [x] Below `disk-warn`, `status` warns naming the worktrees and leftovers that use the most, by size; the session board, which does not size, points to `aep status`. Evidence: verify `disk` with `AEP_DISK_WARN=999999`: "Using the most:" lists the larger worktree first; `boardFor` (the session board) says "aep status names what uses it".
- [x] `status` remembers what live worktrees reach; when a worktree goes by other means, the next `status` clears its owned targets. A folder beside a known target, named for an effort of this repository whose worktree is gone, is cleared when its owner file names that gone worktree, else reported with its size and cleared by `aep status --clear`. Evidence: verify `disk`: `.reach.json` holds the target; after `git worktree remove` status deletes it; `77-old-effort` (owner names a gone worktree) deleted, `78-unmarked` offered with `clear` and deleted only by `--clear`; `79-foreign`, `notes` and a live target untouched.
- [x] The protocol tells agents never to make a folder at a drive root or outside the checkout unless a rule declares it; specs.md, the seed `rules/version-control.md`, and the manage and landing pages say the same; the upgrade notes tell an existing repository to declare its outside folders. Evidence: protocol rule 3 (995/1000 words), seed `rules/version-control.md`, specs.md §13, `landing`, `install`, `manage`, CHANGELOG 5.5.0 Upgrading; verify `links` 324/324 and `budgets` 44/44.
- [x] Released as 5.5.0: changelog, versions, manifest, reinstall, adapters, index. Evidence: `release.mjs 5.5.0` (5 artifacts restamped), `manifest.mjs` current, `install.mjs --into . --update`, `adapters.mjs`, `index.mjs`; CHANGELOG 5.5.0.
- [x] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures. Evidence: `node src/scripts/verify.mjs`: 2298 passed, 0 failed (626.6 s), then `--section disk` 169/169 with the check test added; `aep check`: 71 artifacts, 0 failures, 0 warnings.

# Out of scope

- Changing Worldline; its vision thread declares `C:\wl\t` with `pnpm rust:clean-stale` as its cleanup and upgrades.
- Redirects other than Cargo's (`CARGO_TARGET_DIR` in the environment, other build tools' settings).
- Trimming build tools other than Cargo; a project's own cleanup covers them.
- Parsing shell commands for folders they make: the status scan finds what was made.
- Making the size walk asynchronous or cached.

# Decisions

- Ownership of a target outside the worktree is proven by an owner dot-file naming the worktree, a `CACHEDIR.TAG`, or the worktree's name; anything else is reported, not deleted. Why: Worldline's targets carry `.worktree` and no tag, Cargo tags only targets it created, and a wrong delete costs more than a report.
- Safety outranks ownership: drive roots, live checkouts and folders around them, the home folder and its holders, the AEP home, `.git` folders, targets another live checkout reaches, and owner files naming someone else are kept even when marked. Why: the human's "never delete a directory that another live checkout still uses".
- `outside:` entries (path, owner, cleanup) replace the `teardown:` command this effort first built. Why: the human asked that every outside folder be declared with an owner and a cleanup; one list does both jobs.
- The trim is AEP's own, for Cargo only, not a project-declared `trim:` command. Why: Cargo's superseded copies are a known shape (16-hex-digit hashes), every Rust project has them, and the vision's one-off script proved the rule; other tools' output is the project's cleanup.
- Trim never touches a profile written in the last ten minutes, nor the newest copy of a name. Why: a running build may hold or need them; a wrong trim costs one rebuild of a unit at most.
- Sizes get 90 s in all, 25 s per folder. Why: one 145 GB target took 22 s here; a cut-short size says "at least".
- The drive-root scan names only folders tied to this repository (an effort-named folder, or an owner file naming its checkouts), not any folder with build-tool files. Why: the first, broader scan flagged Worldline's `C:\wl` from inside AEP's own repository; every AEP project on a machine would nag about every other one. The tied scan still finds `C:\wl` from Worldline (checked read-only, 1 ms).
- The guard reads `outside:` paths from the main checkout's rule on disk and parses no shell commands. Why: a rule merged by the human is the grant; a folder a command makes is caught by the status scan instead.
- Merge: `merge: auto` is the human's order, relayed by the Worldline vision thread with the brief "through to merge and the next AEP release".
- Released as 5.5.0, not 5.4.4. Why: `outside:`, `trim-after:` and `status --clear` are new settings and a new flag.

# Needs you
