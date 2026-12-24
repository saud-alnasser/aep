---
status: implemented
title: AEP keeps the habits for you
effort: medium
time: "2h (one new script with its tests, two short pages, small edits to a few others, one review round and the long suite twice)"
merge: auto              # the human's answer on 2026-12-24, written by a hook
bypass: allowed          # the human's answer on 2026-12-24, written by a hook
product: effort          # the human's answer on 2026-12-24, written by a hook
allow: []                # the human's answer on 2026-12-24, written by a hook
measures:
  - { name: aep status here, value: 1.5 s, run: middle of 9 runs beside the old one, which took 2.2 s }
reviewed: 2612eeaf05cdc91333f9eda5cff11ba1a5ab4ff8
rounds: 2
review: 2 rounds, 9 Important, 10 Nit and 1 older fault, all fixed
took: 1h 46m
---

# Outcome
The human no longer has to remember six habits of working with agents. AEP does each by itself, or its
report raises it once, at the moment it is worth their attention, as one question that is quick to answer.

1. **Speed.** A change to something people wait for gets a measured target, without being asked. A missed one is
   reported with its numbers, and holds nothing up.
2. **Chores.** Flaky tests, dead code and old docs seen on the way are cleaned up at once where that is easy and quick.
   What is bigger is noted, and agents take it up between other work, with no question to the human.
3. **Error logs.** Once a project has real users, one question offers to connect its error logs.
4. **Too hard for now.** What agents could not do is kept with what was tried, why it failed and which models there
   were. A new model by itself sets nothing off: once the human's roster names one, each gets one limited try, and
   what comes of it may suggest a change to the roster, which stays theirs.
5. **Usage and order.** Nothing is spent for no gain, and never at a cost in quality or time. Nothing stands still
   while other work is ready, what others wait for goes first, and finishing comes before starting more.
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

"Question shouldn't be passed to me. This is a technical thing. You already know the code base, so just clean it up
if it's easy. [...] A newer model need to be careful. This helps you adjust in the roster already established."
"of usage, but don't compromise quality." "Be smart about how you parallelize, schedule work, which work comes before
the other. [...] So you're always making progress." "finishing is a mandatory. Half done, you don't just go with
dozens of half dones. Be balanced."
"Also, in 5.12, try to do some optimizations for performance."

# Constraints
- It stops at a ready pull request: no merge, release or plugin update before the human approved this version. They did on 2026-12-24.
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
- [x] `aep later` keeps a chore and a too-hard note once however often it is given, from two worktrees into one list: section `later`: one note from two worktrees, given twice
- [x] Agents are told of a cleanup at five chores, once a week at most, and no question goes to the human: section `later`; fails with the number, the week or the line taken out
- [x] A too-hard note comes up again only when the roster has a strong or frontier model it had not when it failed, and gets one try for it, also when two threads ask: section `later`: the try is recorded before it starts, a second one is refused
- [x] Error logs are offered once a project has real users, and never again after an answer; routines at the first real users and again at ten times as many: section `later`: 12 users, then 119 ask nothing, 120 ask about routines again
- [x] One report raises one question at most, never two within a week, and one with no answer not again for two weeks; a second run for the same effort says the same: section `later`, with the clock moved by days
- [x] `aep land` and `aep catchup` raise it; a quiet beat does not; users of a public GitHub repository are looked up at a merge, at most once a month, and a failed lookup changes nothing: section `later`; the landing's lines are taken out and it fails
- [x] `aep incoming` lists only others' pull requests whose current commit has no review yet, and says so in one line where there is none; it posts only where the human accepted the routine, once a commit, and refuses text with this computer's paths, an email address or another project's name: section `later`, against a stand-in for GitHub: seven kinds of pull request, six private texts
- [x] An effort whose measure misses its target closes, and its landed report shows the number beside the target: section `later`: 900 ms against 500 ms closes, lands, and is in the report
- [x] The pages say all six, with where a routine runs, what it uses, and that it posts in public under their account; `waiting` says the order of work and that finishing comes first; the guide card tells the conversation of offers, usage and order: section `later`, five assertions on the words
- [x] The protocol says both rules in a few lines, the interview's for all three ways in, within its word limit: section `later`; `protocol.md` is at 1,000 of 1,000 words
- [x] The parts of AEP that run most often, or that every thread reads, are measured; the few slowest or wordiest are made faster or shorter with nothing they do changed, before and after in `measures:`: `aep status`, which each session start reads, from 2.2 to 1.5 s and from 18 to 9 started programs, its output the same to the letter; the hooks at each tool call take 15 to 25 ms beyond starting Node and were left
- [x] An installation of 5.10.2 upgrades straight to this release, skipping 5.11.0: 5.10.2 installed from its own commit, then this one over it: `aep check` 0 failures, the new pages and the eye there, a second run changes nothing
- [x] Each new assertion fails with its subject broken; `specs.md`, changelog and generated plugins agree; the whole suite and `aep check` pass: over 40 faults put in on purpose, each caught, two of them after their test was sharpened; the whole suite on GitHub 4,832 passed, 0 failed; `aep check` 0 failures

# Out of scope
Building the error-log connection or a project's own benchmarks. Routines in the cloud. Reviewing inside other
forges than GitHub. The other projects.

# Decisions
- What is noted lives in the main checkout's scratch, not in git: efforts side by side would conflict over one file, the models are the human's own, and this may be a public repository.

- Chores and hard problems never become a question: the human said both are technical. Only error logs and routines are asked.
- One try for a newer model is recorded as it starts, so a crash loses the try rather than spending two.
- A routine runs on the human's computer. A Claude project's own scheduled tasks run in the cloud, which they use no threads for.
- A review is posted by a command and not by hand, since it is public and cannot be taken back: the command holds the yes, the commit that was read, and what is private.
- The interview's line stands in the protocol, which all three ways in read, and not on three pages.
- Making AEP faster went to `aep status`: it is the slowest thing every session waits for.
- Review round 1 found seven important faults and five small ones; all twelve are fixed, none declined. The worst: one ref to a missing commit made AEP see no branches, and its sweep then removed a live builder's worktree.
- Review round 2 found two important faults, both in what a review may say in public (a Linux path, and text in underscore italics), an older one of the sweep's (a damaged branch of the effort's own also cost its builder's worktree) and five small ones: all eight are fixed. The fixes had no third round; each has a test that fails without it.
- An account name that is an ordinary word still stops a review that uses it: the agent rewords, which costs less than a leak.
- The yes to a routine is kept with the human's own words, and the refusal no longer prints the command that lifts it. A hook that writes it from a picked option, as for merges, was left out: the answer often comes through a Claude project's conversation or an app without that hook, and the yes covers a comment, not a merge.
- A path, name or address in a review counts as private where this computer has it; a word this project's files say already does not. Refusing `docs` or `checkout@v4.1.0` would have stopped most real reviews.
- 5.11.0 merged first, on the human's word, and the 29 December date is gone, on theirs too: "you can release it when it's done. No need to wait."

# Needs you
- `product.md` is yours to change: should "attention is the currency" stand among its pillars? It stands in the protocol and the specification already, so nothing waits on it.
