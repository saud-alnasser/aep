---
status: implemented
title: AEP 5.9, faster tasks
build: 4
effort: high
merge: human
bypass: never
allow: []
time: "3h (git reading, a time report, long tests as a project setting and tracked waits, each with tests; two review rounds since landing is touched; 5.8.4 took about 1h 15m and this is about twice it)"
reviewed: 8adfd404320da5eebe374ee49fe1955e6813f10b
rounds: 2
took: 2h 10m
---

# Outcome
AEP's own commands answer in about two seconds in a repository with many branches, a
project's tests run when they tell something, and a thread that waits for another effort
sleeps until it lands. The human can ask where a project's time goes and get an answer.
An idea nobody is sure of is tried first as a rough prototype, of any kind of software, and
only what the human likes is built with an effort's care.

# Context
Measured over 43 hours in one project with six threads: of about 212 thread-hours, 128 went
to tests, builds and watchers, 46 to waiting for others, 20 to the model and 17 to other
commands. `aep may` and `aep route` took 26 to 28 s there, 183 to 207 git starts each, since
only the board keeps what it read of a branch. The same starts were 72 of 110 s in one
section of this repository's own suite. Six threads spent about 32 hours in loops asking
whether the base had moved.

The human, 2026-12-22: "some have is the production so it's a setting for the project and
on install the user is asked or figured out by the agent on their repo mechanisms and ways
and asked with educated question so it sets the settings"; of the waits: "needs careful
mechanical tracking that uses the power of models"; of the report: "good so the user can
know where this project bottleneck".

The human, 2026-12-22, on prototypes: "prototype asks question not just one but it skips the
full fledge testing and effort workflow when a prototype type liked it's code and looks used
as ref alongside the interview of prototype and another interview but never prototype it's
self used and it's code unless something meets the standard of an effort", "this translate to
not just games apps, programing lanauges anything software", to be enacted in 5.9.

# Constraints
- Nothing deletes a branch or a worktree on a remembered answer.
- A project that names no long tests sees no change; one that never answered runs them before the merge.
- Scripts keep facts and say them; the agent decides what they mean.
- A check that ran and failed is never passed over.

# Checks
- [x] `aep may`, `aep route` and `aep status` answer in about 2 s in the measured project, before and after given; a commit or a fetch is seen at once. Measured there: `may` 28.2 s and 207 git starts before, 0.5 s after; `route` 26.1 s before, 0.5 s after; the first run after something moved 4.5 s; the board `status` prints, 1.3 s, and 4.4 s on the first read after a merge (7.8 s before the last sweep). `verify.mjs` section speed 16/16.
- [x] Whatever deletes a branch or a worktree still reads git itself for that one. `effortIndex(where, { fresh: true })` in the sweep; section speed, a branch that went on after its merge stays.
- [x] This repository's suite takes about half its process time, before and after given, with no assertion lost. The sections together: about 102 min before, 49 min after, with new sections in it; the wall 324 s; 4,442 assertions pass.
- [x] `quick:`, `gate:` and `long:` are settings; the pages say when each runs, and the agent may run one earlier. `skills/effort/tests.md`, `src/seed/settings.md`; section long 63/63.
- [x] `long-when:` is the project's: `landing` (also when unset) holds the close until the long tests passed on that work or the agent wrote why they cannot be affected; `nightly` holds nothing. section long.
- [x] `aep long --base` runs them on the base only when it moved since the last good run, and a failure names the commits since then. section long.
- [x] Install and upgrade have the agent find out what a merge does in the project and ask one question with a recommendation. `aep settings --tests`, `skills/install.md`, `skills/manage/upgrade.md`; section long, and read-only on four real projects.
- [x] `aep wait` records what an effort waits for and what it will do then; a landing, and each beat, name who to wake and what landed; a circle of waits, or a wait for stopped work, is named. section waits 51/51.
- [x] A waiting effort holds no thread's place, and a loop that polls for a landing is told of `aep wait` once, never stopped. section waits.
- [x] A report splits a project's or an effort's hours into the model, tests and builds, waiting, AEP and the rest, names the biggest, and says how it was counted. section hours 9/9, and run on the measured project.
- [x] `/aep:prototype`: an interview, a rough version in a folder and branch of its own that no gate, review or pull request touches, handed over with how to try it, and changed as often as asked. `skills/prototype.md`, `aep prototype`; section prototype 47/47.
- [x] A liked one becomes an effort or a vision through a second interview, with its record beside the work; its history never lands, and what was taken from it is said. Section prototype.
- [x] A vision's first effort is the thinnest whole the human can try, and it hands them the product again every three or four merges. `skills/vision.md`, `skills/vision/running.md`; section prototype.
- [x] `/aep:show` puts a version in front of the human one way each time: pictures from that version running or what it prints, how to start it, what is not real, one question. A prototype waits; a vision and an effort go on; the latest is there on request. `skills/show.md`, `aep page version`; section show 37/37.
- [x] There is only ever one version on the disk: the main checkout where it is free, else one copy under AEP's own disk rules, moved on each time and removed with what it built a day after it was last asked for; what a person wrote there is never lost. `aep page version --copy`; section latest 16/16.
- [x] `specs.md`, the changelog and `verify.mjs` cover all of it, the whole suite passes, and `aep check` has no failure. 4,442 passed, 0 failed; check 0 failures; two review rounds in each of three builds and one in the fourth, every finding fixed, the last round's fixes checked by tests.

# Out of scope
Evals of AEP's rules, which come after with this report. Changing any other project.

# Decisions
- **Overlap is no reason to wait; a need is.** Relayed from another project's coordinator as the human's words, and shown to them with the result before the merge: two efforts that share files run side by side, whoever lands second merges and writes how; only what cannot be finished without the other waits, and nearly the same work is named once.
- **A long pass belongs to the change, not to the base under it.** Its key is the content of the files it changes, so somebody else's merge does not cost another run. What two changes break together is caught by the gate, or by the nightly run on what landed.
- **A base run cut short clears nothing by itself.** Its leftovers cannot be told from a person's, so `--clear` is what says they may go.
- **Unset `long-when` means before the landing**: in some projects a merge is production, and the careful answer costs time, never a broken release.
- **No setting for alpha or production.** Review already follows what a mistake costs, and `long-when` what a merge does; prototypes and an early whole bring the speed.
- **A prototype's record lives on its own branch only**, so its path in an effort's history, or a commit with the author and time of one of the prototype's, is the proof that it was carried over, which `close` reads. A squash leaves none, so the spec's own line tells of it.
- **Long tests run apart from the command that asked**, and write down how they ended: a runtime stops long commands, and a failure nobody heard would otherwise be skipped past.
- **Build 3: the human added one skill for how a version is shown.** It joins this release because the prototype and the vision both hand one over. Its review also reads the last speed sweep, which came after build 2's rounds.
- **Build 4: the latest version keeps one folder, and it goes by itself.** The human asked what a version every few merges does to the disk, and the copy it ran from had no floor, no trimming and nobody to remove it. It deletes a worktree, so one more reviewer read it: four Important (moved under a running program, a race with a sweep, a day not renewed, a half-made copy called ready) and two Nits, all fixed, each Important with a test.
- **A page an agent writes out holds no picture**: as text one costs more than the rest of the page, so the pictures go in the message by their files.
- **A conflict in `.aep/index.md` alone is settled by writing it again**: it is made from the files.

# Needs you
