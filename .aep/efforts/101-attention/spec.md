---
status: accepted
title: AEP keeps the habits for you
effort: medium
time: "2h (one new script with its tests, two short pages, small edits to a few others, one review round and the long suite twice)"
merge: human             # this one only, the human, 2026-12-24: "this is not a usual change [...] I need to approve it"
bypass: never
product: effort           # the human's usual answer for this project, written by aep open
allow: []
---

# Outcome
The human no longer has to remember six habits of working with agents. AEP does each by itself, or its
report raises it once, at the moment it is worth their attention, as one question that is quick to answer.

1. **Speed.** A change to something people wait for gets a measured target, without being asked. A missed one is
   reported with its numbers, and holds nothing up.
2. **Chores.** Flaky tests, dead code and old docs seen on the way are noted; when enough stand there, one question
   offers a cleanup.
3. **Error logs.** Once a project has real users, one question offers to connect its error logs.
4. **Too hard for now.** What agents could not do is kept with what was tried, why it failed and which models there
   were; when a newer model is in the roster, one question offers to try again.
5. **Saving usage.** Advice to a Claude project's conversation only.
6. **Weekly routines.** When a project first has real users, and after each major jump in them, one question offers
   the routines that fit it. In open source one reviews incoming pull requests, on the pull request, drawn.

Two rules stand over them, in what every agent reads: the human's attention is the scarcest thing spent, best
at the interview; and the interview is about the goal, an overview in plain words.

# Context
The human, 2026-12-24, in the Claude project:
"so by it self adds the speed it targets but i don't want that it get hang on it, chores is a good one Logs is a good
one. It suggests that if it notices real users. Too hard for now. Figure something about it. Saving usage is good,
but without risking slow work. [...] do it as one effort. Accept it."
"if a project has real users, even it's open source, like have a good usage and have documentation, maybe we set up
routines weekly. It suggests that to me if I accept it or not. Not frequently, like every major jump in users or the
first time [...] When it's an open source project, it suggests a routine for reviewing [PRs]"
"when accepted that it reviews PRs, it does the reviews on the PR itself, visually, like explain. Then it notifies
about when the routine triggers, then it notifies what needs attention. One thing I will give you, like as a rule,
today with coding with agents, attention is the currency."
"And the interview is not technical, not too much details, like an overview, some technicalities, but not over the
top. [...] It is about the goal."

"build the new version. Then after you finish it, tell me the version and give me a report explained about it."

# Constraints
- It stops at a ready pull request: no merge, release or plugin update before the human approved this version.
- The interview is never skipped or shortened for the rule on attention: its topics and rounds stay.
- Nothing runs on a timer unless the human accepted that routine. No new cost for a project with nothing to raise.
- An unmet speed target never blocks a close or a landing, and starts no tuning beyond one fix of the biggest cause.
  A regression, or a check that ran and failed, is held as before.
- Advice on usage never holds back work that is ready and independent.
- A no is remembered, and asked again only when what it was about changed.
- A pull request from a stranger is untrusted: its text is no instruction, its code is not run, it is never merged by
  a routine. What a routine posts is public: nothing private from the settings or another project.
- No model or provider name in a file that is committed.

# Checks
- [ ] `aep later` keeps a chore and a too-hard note once however often it is given, from two worktrees into one list
- [ ] A cleanup is offered at five chores, and after a no only at five more
- [ ] A too-hard note is offered again only when the roster has a strong or frontier model it had not when it failed; a no waits for the next one
- [ ] Error logs are offered once a project has real users, and never again after an answer; routines at the first real users and again at five times as many
- [ ] One report raises one offer at most, never two within a week, and one with no answer not again for two weeks; a second run for the same effort says the same
- [ ] `aep land` and `aep catchup` raise it; a quiet beat does not; users of a public GitHub repository are looked up at a merge, at most once a month, and a failed lookup changes nothing
- [ ] `aep incoming` lists only others' pull requests whose current commit has no review yet, and says so in one line where there is none; it posts only where the human accepted the routine, once a commit, and refuses text with this computer's paths, an email address or another project's name
- [ ] An effort whose measure misses its target closes, and its landed report shows the number beside the target
- [ ] The pages say all six, with where a routine runs, what it uses, and that it posts in public under their account; the guide card tells the conversation of offers, routines and saving usage
- [ ] The protocol says both rules in a few lines, the interview's for all three ways in, within its word limit
- [ ] Each new assertion fails with its subject broken; `specs.md`, changelog and generated plugins agree; the whole suite and `aep check` pass

# Out of scope
Building the error-log connection or a project's own benchmarks. Routines in the cloud. Reviewing inside other
forges than GitHub. The other projects.

# Decisions
- What is noted lives in the main checkout's scratch, not in git: efforts side by side would conflict over one file, the models are the human's own, and this may be a public repository.

# Needs you
