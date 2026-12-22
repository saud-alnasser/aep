---
status: implemented
title: Build output cleanup
effort: high
reviewed: 224be8e3c8ae7ace46681a7d8aedbd252c2704f9
rounds: 2
review: 2 rounds; every finding of round 1 fixed, round 2's 2 Important fixed and its nits fixed or decided
merge: human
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

- [x] `close` (and every removal: `land`'s tidy, the sweep, builders) deletes a target the worktree reaches by junction, symlink or `build.target-dir` when it is owned (an owner file naming the worktree, `CACHEDIR.TAG`, or named for the worktree), and keeps one another live checkout reaches, one holding a checkout, one with a `.git` or inside a clone, one an owner file gives to another checkout, an unmarked one, and a linked file; the junction is removed without entering it. Evidence: verify `disk` (179/179): named, cache-tagged and Cargo owner-file targets deleted; shared, theirs, plain, `.git`, inside-a-clone, holding-the-checkout and linked-file targets kept with reasons; a held junction removal leaves its outside folder intact.
- [x] A removal cut short (a held file in the target) is recorded and the next `status` judges it again by its marks (deleted last) and finishes it; a record naming no worktree of the repository is never acted on. Evidence: verify `disk`: a held `debug/pinned` stays, `.removing.json` carries its `reach`, status lists it while held and deletes it and drops the record once released; a forged record naming `disk-forged` leaves `precious.txt`. A runtime's worktree outside `.aep/worktrees/` held mid-removal stays listed (locked) and recorded across two `status` runs, and once released `status` finishes it and git lets it go (verify `disk`).
- [x] `outside:` in `rules/version-control.md` declares each folder outside the checkout with `path`, `owner` and `cleanup`; after a command removed worktrees, each declared `cleanup` runs once in the main checkout with the removed paths in `AEP_REMOVED`; a failure is reported, not thrown; with nothing removed none runs. `aep check` fails an entry missing a field or with a relative path. Evidence: verify `disk`: the cleanup runs once in main with the worktree in `AEP_REMOVED`, none on a status that removed nothing, none on a close or status while a process holds the worktree and one once it is released, a failing one (exit 3) reported; `disk-outside-check` fails a relative path, a missing cleanup, a one-line entry, `C:/` and `trim-after: soon`.
- [x] `status` warns when a worktree reaches a folder no `outside:` entry declares, and names undeclared folders at the root of the repository's drive tied to this repository (holding, within three levels, a folder named for one of its efforts or an owner file naming one of its checkouts); another project's build folders are not named. Evidence: verify `disk`: "2 folders outside the checkout that worktrees build into are not declared"; under `AEP_SCAN_ROOT` the effort-named and owner-file folders are named, another repository's, a Cargo project, `Windows`, `$Recycle.Bin`, a plain folder and a declared one are not. Read-only on this machine: `madeFor('C:\\')` with Worldline's names and checkouts finds `C:\wl` (1 ms); AEP's own install sweep no longer names it.
- [x] The guard lets a write into a folder `outside:` declares on the base's remote copy through, and still asks about any other write outside the project, one declared only in the working copy, and a declared root or folder holding the home folder. Evidence: verify `guard` (356/356): declared on `origin/main` allowed; a prefix sibling, an uncommitted entry and `~/.bashrc` under a declared root and home's parent all ask.
- [x] `status` sizes each worktree with what it reaches (text and JSON name each target and its size), and a link is counted once. Evidence: verify `disk`: an effort's `size_bytes` counts its 3 MB linked target once, `reach` names the path and `via: target`; text reads "of it in …, through target".
- [x] The sweep (status, open, close) trims the Cargo output each of AEP's worktrees provably owns: older copies of an executable or its debug file in `deps` (never a library) and incremental caches untouched for `trim-after` hours (default 6, 0 off), never a profile anything was written to in the last ten minutes, never the newest copy; what it freed is reported. Evidence: verify `disk` with aged files: `trimCargo` deletes the older exes and `.pdb` past 6 h, keeps the newest (however old), both `libsyn` rlib/rmeta versions, unhashed files and a recent incremental cache, skips a profile whose deps folder or one deps file was written now, does nothing at 0; status trims an owner-marked linked target, not an unmarked one, reports "trimmed … KB", running no cleanup. An adopted effort surface's own target is trimmed too; two crates' same-named tests (different crate roots in their dep-info) and an executable with no dep-info are kept (verify `disk`).
- [x] Below `disk-warn`, `status` warns naming the worktrees and leftovers that use the most, by size; the session board, which does not size, points to `aep status`. Evidence: verify `disk` with `AEP_DISK_WARN=999999`: "Using the most:" lists the larger worktree first; `boardFor` (the session board) says "aep status names what uses it".
- [x] `status` remembers what live worktrees reach; when a worktree goes by other means, the next `status` clears its owned targets. A folder beside a known target, named for an effort of this repository whose worktree is gone, is cleared when its owner file names that gone worktree, else reported with its size and cleared by `aep status --clear`. Evidence: verify `disk`: `.reach.json` holds the target; after `git worktree remove` status deletes it; `77-old-effort` (owner names a gone worktree) deleted, `78-unmarked` (a merged effort's name) offered with `clear` and deleted only by `--clear`; `2024-taxes`, `79-foreign`, `notes` and a live target untouched.
- [x] The protocol tells agents never to make a folder at a drive root or outside the checkout unless a rule declares it; specs.md, the seed `rules/version-control.md`, and the manage and landing pages say the same; the upgrade notes tell an existing repository to declare its outside folders. Evidence: protocol rule 3 (995/1000 words), seed `rules/version-control.md`, specs.md §13, `landing`, `install`, `manage`, CHANGELOG 5.5.0 Upgrading; verify `links` 324/324 and `budgets` 44/44.
- [x] Released as 5.5.0: changelog, versions, manifest, reinstall, adapters, index. Evidence: `release.mjs 5.5.0` (5 artifacts restamped), `manifest.mjs` current, `install.mjs --into . --update`, `adapters.mjs`, `index.mjs`; CHANGELOG 5.5.0.
- [x] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures. Evidence: `node src/scripts/verify.mjs`: 2314 passed, 0 failed (630.7 s) after round 1; after round 2 `--section disk` 186/186, `--section guard` 356/356, and the full suite 2321 passed, 0 failed (563.4 s); `aep check`: 71 artifacts, 0 failures, 0 warnings.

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
- The trim is AEP's own, for Cargo only, not a project-declared `trim:` command. Why: Cargo's superseded copies are a known shape (16-hex-digit hashes), every Rust project has them; other tools' output is the project's cleanup.
- The trim takes only executables and their debug files, never libraries, and only from targets provably the worktree's own. Why: review round 1 showed two current libraries can share a name (two versions of syn), so "newest of a name" would delete one and rebuild everything above it; executables and PDBs are the bulk measured (770 test executables, 36 GB of PDBs), and an executable trimmed while current is only relinked.
- Trim never touches a profile anything in it was written to in the last ten minutes, nor the newest copy of a name. Why: a running build may hold or need them.
- A removal cut short is judged again by its marks, which are deleted last, instead of trusting the record. Why: the record is a local file; a folder reused since must prove itself again.
- Sizes get 90 s in all, 25 s per folder. Why: one 145 GB target took 22 s here; a cut-short size says "at least".
- The drive-root scan names only folders tied to this repository (an effort-named folder, or an owner file naming its checkouts), not any folder with build-tool files. Why: the first, broader scan flagged Worldline's `C:\wl` from inside AEP's own repository; every AEP project on a machine would nag about every other one. The tied scan still finds `C:\wl` from Worldline (checked read-only, 1 ms).
- The guard reads `outside:` from the primary remote's copy of the base, as it trusts `aep.mjs` for `land`, ignores a root or a folder holding the home folder, the AEP home or a checkout, and parses no shell commands. Why: review round 1 showed the working copy let any agent widen its own writes; a rule merged by the human is the grant, and a folder a command makes is caught by the status scan instead.
- Siblings are looked for only beside targets AEP's worktrees own and in declared folders, and only under the repository's effort names or an owner file naming its worktree; the registry covers only worktrees under `.aep/worktrees/`. Why: review round 1 deleted a `2024-taxes` folder beside a folder the main checkout linked to; a human's own checkout and what it reached are theirs.
- Protocol rule 3's new sentence is paid for by shorter wording elsewhere, keeping the Memory section's cap exception ("only the profile raises the cap"). Why: round 1 caught that an earlier cut dropped it.
- Merge: `merge: human`. The order to merge came only as the Worldline vision thread's relay, and landing never treats another agent's relay as a grant; `land` leaves it ready, and the human merges.
- Released as 5.5.0, not 5.4.4. Why: `outside:`, `trim-after:` and `status --clear` are new settings and a new flag.
- A runtime's worktree outside `.aep/worktrees/` is locked (`git worktree lock`) while its removal is unfinished, and the record is dropped before it is unlocked. Why: review round 2 showed `git worktree prune` dropped it once its `.git` went, so `readRemoving`'s filter forgot the held removal; the suite proved the order (unlocking first made the record untrusted before it could be dropped).
- The trim reaches an open effort's surface wherever a runtime made it; the registry and the sweep's leftovers stay under `.aep/worktrees/`. Why: round 2 showed the narrowing left adopted efforts unbounded; their removal by their runtime is the runtime's, and AEP's own removal of them judges their reach at the time.
- Copies of an executable are one only where their dep-info names the same crate root; one without dep-info is kept. Why: round 2 showed two crates' `tests/integration.rs` share a name and would be trimmed in turn.
- The guard still takes `base:` from the main checkout and the remote-tracking ref as git has it; both can be moved by a shell command, which the guard does not fence for writes anyway (`mkdir` outside is not asked). Not fixed: the fence keeps file tools honest, it is no boundary against the shell. Its read of the remote copy is now made only for a write nothing else allows.
- A cleanup still running after ten minutes is reported as such; AEP stops waiting, the command runs on. Why: `spawnSync` with a shell kills only the shell; killing a tree per platform was not worth its risk here.
- Round 2's nits fixed with them: paths compare with case only on Windows and macOS in `aep.mjs` too; `checkoutAbove` checks the drive root and passes over a home kept in git; effort names count a branch only where it holds its own spec; an open effort's name never makes a sibling a leftover; a retried removal keeps the old record's targets; the trim's newest time is a loop, not a spread; `check` refuses a share's root and a folder holding home; a crash reports its cleanups.

# Needs you
