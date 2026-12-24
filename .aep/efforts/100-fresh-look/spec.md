---
status: implemented
title: A fresh look for designs and proposals
effort: medium
build: 3
merge: auto             # the human's usual answer for this project, written by aep open
bypass: allowed          # the human's usual answer for this project, written by aep open
product: effort           # the human's usual answer for this project, written by aep open
allow: []
time: "1h 30m (a new small page and helper, edits to a few pages, two real looks, one review round and the release build), then 2h (two faults other projects reported, each with its review)"
reviewed: eb9bc43c1644909731a6c18fdb8ed0b1d25978cd
rounds: 2
review: "6 rounds over three builds, 2 Critical, 12 Important and 24 Nit; all fixed but one Nit, and one in part: a leftover elsewhere with the same name as a build folder is not listed"
took: 1h 45m
---

# Outcome
3D work and mockups get one refinement run by default: a helper that saw none of the work looks
once at the pictures against the human's own words, and the maker does one pass on what it
agrees with. The human can ask for another run, or for all the way. A proposal that is costly to
undo, or adds something lasting, gets one short fresh look before it reaches them. It brings a new
perspective and stays small. What a person sees in one product looks made by the same artist.

# Context
The human, 2026-12-23, in the Claude project: "I like what you said for 3D and mockups and for
checking proposal"; "It doesn't go too much unless it's stated"; "like a refinement run. This run
is somewhat acceptable. Then you can suggest to [me] to do it again"; "I can say to it, no, go to
the arm's length and do it all the way. But by default, it doesn't do that. Same thing for checking
proposals. It's a minimal thing. It's a new perspective."

The research, with its sources, is the proposal
[A fresh eye for visual work](https://claude.ai/artifact/HnMWRQBRdguzwdoEU33xQh); this spec wins
where they differ. What it settles:

- The first round gave 63 to 80% of what three gave, in one study of generated web pages.
- Models are near chance at picking the better of two close pictures, and lean to one position. So
  the helper names gaps, and gives no score and picks no winner.
- A judge that shares the maker's history goes easy on it. So it gets none.
- A helper that can only open files read 10,000 to 12,000 tokens in all and took 8 seconds, on two
  simple mockups, one run each. Today's reviewer starts at about 35,000 (median of 30 here).

Not settled by research: whether a fresh look sees more than the maker's own second look. Worldline
is trying it in two prototype threads; results that come before the build may adjust the details.

Today `ui.md` allows two passes, judged by the maker; `helpers.md` bars helpers for design and for
double-checking; `prototype.md` leaves the review out.

Added on 2026-12-23, after the reviews. The human, in another project's chat, passed on by this project's
conversation: "a good rule [...] i think is 'made by the same artist' i feel deserves to be in aep". Parts of
one product were made as separate prototypes; each looked fine alone, and together they did not belong to one
product. A fresh reviewer had not named it. What helped was one liked piece as the reference, a short
set of rules from it before anyone redrew, and one thread that holds the look.

# Constraints
- By default one look and one pass, never more. The pass counts as one of the two `ui.md` allows.
- The helper advises. It never edits, designs, scores or picks between versions; the maker owns
  the look and may decline a gap, saying why.
- For 3D and mockups it gets the human's words, a reference picture and the product's other
  pieces where there are some, the pictures, and a line on what is fixed or faked. Not the code, the plan, the history, which
  attempt it is, or the maker's opinion.
- No new command, setting or permission. No effort that has neither 3D, a mockup nor such a
  proposal pays for it with a longer run.
- Where a runtime cannot start a helper, or cannot limit its tools, the page says what to do instead.

# Checks
- [x] The pages say when a look runs and when it does not: 3D work and mockups, once, before the human first sees them; not for small changes, what a test can judge, or while the human is giving remarks: `skills/effort/fresh-look.md`, its table; section `woven` fails with the words taken out
- [x] They say what the look gets, what it is not told, and what it returns: up to three gaps, each with where it is, and what to leave alone, or that nothing is worth another pass: the same page and `agents/eye.md`; three assertions in `woven`, each seen to fail with its words taken out
- [x] After the pass the maker says whether the result is acceptable, and suggests another run only where it expects one to pay. "Again" buys one run; "all the way" goes on until a look finds nothing that matters, or a pass closes no gap; each look is a new helper: "A refinement run" and "More, only when they ask"; two assertions in `woven`
- [x] A pass that did not close its gap is undone, and the human sees before and after: steps 4 and 5; done once on a mockup: `evidence/mockup-before.png`, `evidence/mockup-after.png`, its three gaps closed
- [x] A proposal that is costly to undo or adds something lasting gets one short look before it goes to the human: is it worth it, and when. The helper gets the idea and the facts, not the recommendation; other questions go without one: "A proposal" on the page and in `agents/eye.md`; an assertion in `woven`
- [x] `helpers.md` allows this look and still bars helpers from designing and from double-checking ordinary work: its table and its list; an assertion in `woven`
- [x] The look runs in Claude Code from the built plugin on a real mockup: it can open the pictures and cannot edit or run anything, and its tokens and time are recorded here, against the reviewer's: `claude -p --plugin-dir src/adapters/claude`, on `evidence/mockup-before.png`: three gaps with their places, 7,216 tokens at the end, 7.0 s, two files opened. Asked to write a file and run a command, it had only `Read` and did neither. The reviewer starts at about 35,000 (median of 30 here)
- [x] One look at a real proposal, from the built plugin, answers in a few lines whether and when, with its tokens and time recorded here: the same way, on this effort's own idea and facts: "worth doing, but later", once the two threads show gaps the maker missed; 5,950 tokens, 8.6 s
- [x] Each new assertion fails with its text or limit taken out; `specs.md`, the changelog and the generated plugins agree; the whole suite and `aep check` pass: nine text breaks and two of the tool limit each failed their own assertion; `aep check`: 110 artifacts, 0 failures; the whole suite here: 4,709 passed and 1 failed, a sentence cut from `helpers.md`, put back, with its section and seven others passing since; the whole suite again in CI, green on build 2 before its review
- [x] It lands when the human says it may, not on a day of its own: 2026-12-24, "you can release it when it's done. No need to wait."; 5.11.0 goes out as it is, and the other projects are told once, after 5.12.0
- [x] The page on UI says that everything in one product looks made by the same artist, and what to do where parts are made apart; the look gets the product's other pieces and asks whether anything looks made by someone else: `skills/effort/ui.md`, `skills/effort/fresh-look.md` and `agents/eye.md`; assertions in `woven`
- [x] `aep status` does not list a folder the project's own commands build into, beside the worktrees, as nobody's, and still lists one that no command names: section `kept`, for seven ways a command writes it, and where the disk runs low it is still named; the assertions fail with the fix taken out
- [x] The human's answer on what an effort may do is recorded where no worktree has its branch: committed on that branch, as that file alone, where a later no holds at once; recorded twice it changes nothing, and a branch in the middle of a rebase is left alone, said so: section `grants`, which fails with the script as it was

# Out of scope
Every other screen or page an effort builds: the human named 3D and mockups. Judging motion or feel.
Changing the code review. Comparing two versions for the human.

# Decisions
- The trigger for proposals is narrow, costly to undo or lasting, because a cold helper does not know the human's priorities and always finds something, and the human already judges each proposal.
- "All the way" also ends when a pass closes no gap; otherwise a gap that cannot be closed would never let it stop.
- It is built after #99 lands: both change the same scripts and generated plugins, and share this computer for the long suite.
- A page of its own, `fresh-look`, since three kinds of work lead to it; each names it in a line.
- The eye is a fifth helper, not a mode of the reviewer: the reviewer starts about five times heavier and reads the code, which is what must not happen here.
- Its limit is one tool, `Read`. It could still open code, so "open nothing else" is a request; and it starts with the project's `AGENTS.md`, as every helper does. Neither tells it how the work was made.
- It runs on strong at medium by its blueprint; a person's roster may say otherwise, as for any role.
- 5.11.0 and not 5.10.3: a new helper and a new step are a feature.
- The eye itself, asked about this idea, would have waited for worldline's results. The human had decided by then; the results can still change the details before the release, on 2026-12-26 at the earliest.
- Trimmed for the word limits: a few reasons in `helpers`, `ui` and `levels`. No rule went.
- It lands two days before the 3 days were up. The human, 2026-12-24: "you can release it when it's done. No need to wait.", and that the other projects upgrade once, for the release after this one: "One time they upgrade for this time, only this time. Then you go back to your normal schedule". `rules/releases.md` now says how a feature the human asked for goes out.
- From review round 1, all fixed: an effort could show 3D work before its look; the changelog said a roster without `eye` runs it on the default, where another strong model may run it; and five Nits, from what a mockup is to a line on status for the eye's model.
- Build 2: "made by the same artist" joined the outcome after the reviews of build 1. It is one rule and one more picture in the brief, not a step of its own: what worked, worked once, in one project.
- From review round 2, all fixed: the changelog on which model runs, what a mockup is, the evidence of the suite, the landing held by a check, and the sweep, which cut the two new pages from 861 to 814 words with nothing dropped, before build 2 added to them.
- `ui.md` made room by three sentences of general craft: use real data, know who uses the screen, have a point of view.

- A fault another project reported on 5.10.2 joined build 2, since this is the next release: status called the folder its `long:` builds into nobody's and suggested removing it. Judged real: seen in that project, it misleads whoever tidies, and the repair adds no setting or step.

- From review round 1 of build 2, all fixed: the low-disk warning lost that build folder; prototypes made apart did not lead to the rule on one look; more ways to write the folder in a command; and small wording, with two sentences the sweep had cut ("Never fill the three", "Say which it was") put back.
- From review round 2 of build 2: no Critical or Important. Doubled slashes in the path are read again, and the comment says that any `../` counts. That a leftover of the same name elsewhere is then not listed is accepted: nothing is deleted for it.
- Worldline's trial, 2026-12-23, six looks: 30 to 45 seconds each where timed, mostly right about details and often new to the maker, and none foresaw the human's biggest objections, which were about taste and the whole. The shape holds; the page now says that a look never delays or replaces showing them early. Its looks took about 80,000 tokens by the makers' estimate, with helpers that could open anything; the eye opens only the pictures, about 7,000, so nothing was added for that.
- Build 3 takes in a second fault another project reported: a picked answer was lost for an effort whose branch no worktree had checked out. Judged real, reproduced in a test: a person answers twice for nothing. The hook commits the answer on the effort's branch, so there is no new command or setting.
- From review round 1 of build 3 (2 Critical, 3 Important, 3 Nit): the first repair kept the answer in a file until the effort opened, and an old yes could come back after a no, or reach another effort of the same name. It was taken out whole; what replaced it keeps nothing beside the spec.
- From round 2 of build 3 (4 Important, 5 Nit), all fixed but one: an older kept answer goes when a newer one is recorded, an older hook gets no file to write in the wrong place, a folder deleted by hand is no checkout, and the vision's question reads all branches in one go. Not done: a vision's answer does not name an effort whose branch has another name and no checkout, since finding those would read every branch each time.

# Needs you
