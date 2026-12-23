---
status: accepted
title: A fresh look for designs and proposals
effort: medium
merge: auto             # the human's usual answer for this project, written by aep open
bypass: allowed          # the human's usual answer for this project, written by aep open
product: effort           # the human's usual answer for this project, written by aep open
allow: []
time: "1h 30m (a new small page and helper, edits to a few pages, two real looks, one review round and the release build)"
reviewed: 0116e66d5c8737d8dc92324e2b417c10cffccad8
rounds: 1
---

# Outcome
3D work and mockups get one refinement run by default: a helper that saw none of the work looks
once at the pictures against the human's own words, and the maker does one pass on what it
agrees with. The human can ask for another run, or for all the way. A proposal that is costly to
undo, or adds something lasting, gets one short fresh look before it reaches them. It brings a new
perspective and stays small.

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

# Constraints
- By default one look and one pass, never more. The pass counts as one of the two `ui.md` allows.
- The helper advises. It never edits, designs, scores or picks between versions; the maker owns
  the look and may decline a gap, saying why.
- For 3D and mockups it gets the human's words, a reference picture where there is one, the
  pictures, and a line on what is fixed or faked. Not the code, the plan, the history, which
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
- [x] Each new assertion fails with its text or limit taken out; `specs.md`, the changelog and the generated plugins agree; the whole suite and `aep check` pass: nine text breaks and two of the tool limit each failed their own assertion; `aep check`: 110 artifacts, 0 failures; the whole suite here: 4,709 passed and 1 failed, a sentence cut from `helpers.md`, put back, with its section and seven others passing since; the whole suite again in CI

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
- It merges on 2026-12-26 at the earliest, held by hand: merging is the release, at most one every 3 days comes out, and this one is not critical. `rules/releases.md` now says how a feature the human asked for goes out.
- From review round 1, all fixed: an effort could show 3D work before its look; the changelog said a roster without `eye` runs it on the default, where it runs on the nearest strong model; and five Nits, from what a mockup is to a line on status for the eye's model.

# Needs you
