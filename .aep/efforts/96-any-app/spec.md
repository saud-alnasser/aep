---
status: implemented
title: AEP 5.10, at home in every app
effort: high
merge: human
bypass: never
allow: []
time: "2h (a new command for starting threads, a record of who runs a vision, three app pages and their tests, then two review rounds; 5.9 at high took 2h 10m with four builds)"
reviewed: 4bb239f4778aa5e65666650a386140f072deb7a3
rounds: 2
review: "two rounds, 19 Important and 19 Minor, all fixed; the fixes of the second were checked by tests, not by a third"
took: 2h 41m
---

# Outcome
AEP adapts to the app it runs in. In Claude Projects the project starts and follows the
threads; in Claude Code sessions on one computer the vision's session does, with Claude's
own background sessions and messages; T3 Code stays as it is. AEP keeps what no app has: the plan, what each effort may do, the checks and the merge. A person moves a running project from
one app to another by opening the vision there, with nothing done twice and nothing lost.

# Context
The human, 2026-12-23: "i want to move to claude code my projects ... and try it
there; in claude i don't want to use cloud env i want to use my pc", "improve aep v5.10
to work with claude projects so it utilizes it strengthens and don't go in it's way", "when
it's used by claude projects it adapts", "it should be easy to go between the two in the
same project", "why not html reports these are amazing", "how can that be optimized and used in
claude app like how it is used in aep in t3code; and efficient too". Read 2026-12-23, https://code.claude.com/docs/en/claude-projects.md: the
project's own conversation starts the threads, works from their reports, and has no setting that keeps threads on
one's computer; a yes given there does not answer a thread's prompt; a thread on the person's computer
runs its hooks and permission rules. Tried here, Claude Code 2.1.356: a session starts another with
`claude --bg`, AEP's hooks load in it, messages go both ways and wake an idle one. The
Claude Code playbook of 5.9 starts headless `claude -p` runs that nobody can message.

# Constraints
- T3 Code's way of running a vision keeps working as in 5.9.
- Nothing in an app's private files is written, and no permission mode is made broader than the person's.
- The plan, the specs and the grants stay the same files in every app.
- What a page says of an app is documented or was tried here, and what is neither is said to be so.

# Checks
- [x] AEP tells Claude Projects, Claude Code and T3 Code apart, a Claude session started from inside another app included, and says which it found. `detectRuntime`; section apps, "the apps are told apart". A project's thread is known by how its first message opens, as three real ones showed, and `--app claude-projects` says it where that ever changes.
- [x] One command gives what a thread for an effort needs in the app at hand: name, folder, model, level and first message; in Claude Code it starts the session itself, and run twice it starts one. `aep launch`; section apps 56/56, run twice, two at once, and a start that failed.
- [x] A vision is run from one place: opening it in another app takes it over, says what still runs in the old one, and the old one's next beat is told to stop. `aep take`; section apps, taken over both ways, and the old one's beat told to end its timer.
- [x] An effort begun in one app is carried on in another from its own files, and is not started again while its first thread is still working. Section apps: a thread at work is never doubled, by its session, its name or its folder, nor with `--again`.
- [x] In Claude Code the vision is told when a session stops, with no timer waking the model for it. `notify_when_idle`, tried here with two real sessions; no timer is asked for there, section apps.
- [x] The text a Claude project needs is printed ready to paste, names this computer's folder, and is short. `aep project`, about 1,400 characters and what the project is; section apps. The first thread that stops in a project without them hands them over; what a project was given is read as the live test's own record has it.
- [x] `aep land` waits for the forge to see its own push instead of asking for another run. `headSeen` in `aep land`; section land.
- [x] A real vision-shaped run in Claude Code on this machine: two efforts started, one messaged, both reported. Two sessions started by `aep launch`, one messaged while idle and woken, both reported in under a minute; stopped and removed after.
- [x] In the Claude app a report, a heartbeat and an explanation are drawn as in T3 Code, as a private page handed over by its file and never written out by the model. Section page 117/117, and one real page created as a private artifact from its file.
- [x] A thread that can only wait may stop and is not sent back to work by its goal; in T3 Code the message that wakes it sets the goal again. The launch template's goal, `goalAgain`, `aep launch --goal`; sections launch, waits and apps.
- [x] A heartbeat no longer shows an effort's note once what it said stopped being true. Section catchup 116/116: a landing by squash or by merge commit, another stage, later commits.
- [x] human: a small Claude project keeps its threads on this computer and starts one for each effort AEP names. The human ran it, 2026-12-23; its transcripts show three threads, all on this computer, one per effort, both efforts closed and the report made as a private page. It first sent the `Start:` lines back to the vision's thread, and moving into a worktree asked the human twice; both corrected after. A second run the same day, with the project's instructions emptied: one thread on this computer answered, and handed the project AEP's text by itself.
- [x] The README, `specs.md`, the changelog and `verify.mjs` cover it, the whole suite passes, and `aep check` has no failure. The whole suite: 4,563 passed, 0 failed; `aep check`: 0 failures, 0 warnings.

# Out of scope
Running AEP's guard in Anthropic's cloud. Moving the human's other projects, which follows the merge.

# Decisions
- **The app starts the threads, AEP says what with.** Each app already lists, follows and wakes its own sessions, and a second watcher spends the plan for nothing.
- **The files are the hand-over.** The vision and the specs are the same in every app, so moving needs one record of who runs a vision and no export.
- **A session is recognised by its id, then its name in this checkout, then its folder.** Only the last may be a person's own, so it is named and never written to.
- **No permission mode is passed.** A session AEP starts runs as one the person opens in that folder would.
- **A thread that can only wait meets its goal.** Being sent back with nothing to do costs a whole reading of the conversation each time. The risk, stopping too soon, is covered by the notice that a session stopped and by the heartbeat.
- **A project's instructions are an overview, with no orders.** The human, 2026-12-23: "the template is limiting claude project capabilities of orchestration", "they need no updates at all". What AEP needs of one start or report is said in that report, and any wording that names AEP's skills counts as told.
- **In a project the coordinator runs on the roster's vision model.** It has to follow the instructions exactly, and in the live test even it once sent the `Start:` lines back to the vision's thread. A cheaper one waits until its Usage shows the share is large.
