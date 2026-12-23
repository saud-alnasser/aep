---
status: accepted
title: AEP 5.10, at home in every app
effort: high
merge: human
bypass: never
allow: []
time: "2h (a new command for starting threads, a record of who runs a vision, three app pages and their tests, then two review rounds; 5.9 at high took 2h 10m with four builds)"
reviewed: 4e2842aebccebc967f1e6f8ca8d1137ce1a55070
rounds: 1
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
- [ ] AEP tells Claude Projects, Claude Code and T3 Code apart, a Claude session started from inside another app included, and says which it found.
- [ ] One command gives what a thread for an effort needs in the app at hand: name, folder, model, level and first message; in Claude Code it starts the session itself, and run twice it starts one.
- [ ] A vision is run from one place: opening it in another app takes it over, says what still runs in the old one, and the old one's next beat is told to stop.
- [ ] An effort begun in one app is carried on in another from its own files, and is not started again while its first thread is still working.
- [ ] In Claude Code the vision is told when a session stops, with no timer waking the model for it.
- [ ] The text a Claude project needs is printed ready to paste, names this computer's folder, and is short.
- [ ] `aep land` waits for the forge to see its own push instead of asking for another run.
- [ ] A real vision-shaped run in Claude Code on this machine: two efforts started, one messaged, both reported.
- [ ] In the Claude app a report, a heartbeat and an explanation are drawn as in T3 Code, as a private page handed over by its file and never written out by the model.
- [ ] A thread that can only wait may stop and is not sent back to work by its goal; in T3 Code the message that wakes it sets the goal again.
- [ ] A heartbeat no longer shows an effort's note once what it said stopped being true.
- [ ] human: a small Claude project keeps its threads on this computer and starts one for each effort AEP names.
- [ ] The README, `specs.md`, the changelog and `verify.mjs` cover it, the whole suite passes, and `aep check` has no failure.

# Out of scope
Running AEP's guard in Anthropic's cloud. Moving the human's other projects, which follows the merge.
