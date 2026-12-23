---
status: accepted
title: A fresh look for 3D, mockups and proposals
effort: medium
merge: auto             # the human's usual answer for this project, written by aep open
bypass: allowed          # the human's usual answer for this project, written by aep open
product: effort           # the human's usual answer for this project, written by aep open
allow: []
time: "1h 30m (a new small page and helper, edits to a few pages, two real looks, one review round and the release build)"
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
- [ ] The pages say when a look runs and when it does not: 3D work and mockups, once, before the human first sees them; not for small changes, what a test can judge, or while the human is giving remarks
- [ ] They say what the look gets, what it is not told, and what it returns: up to three gaps, each with where it is, and what to leave alone, or that nothing is worth another pass
- [ ] After the pass the maker says whether the result is acceptable, and suggests another run only where it expects one to pay. "Again" buys one run; "all the way" goes on until a look finds nothing that matters, or a pass closes no gap; each look is a new helper
- [ ] A pass that did not close its gap is undone, and the human sees before and after
- [ ] A proposal that is costly to undo or adds something lasting gets one short look before it goes to the human: is it worth it, and when. The helper gets the idea and the facts, not the recommendation; other questions go without one
- [ ] `helpers.md` allows this look and still bars helpers from designing and from double-checking ordinary work
- [ ] The look runs in Claude Code from the built plugin on a real mockup: it can open the pictures and cannot edit or run anything, and its tokens and time are recorded here, against the reviewer's
- [ ] One look at a real proposal, from the built plugin, answers in a few lines whether and when, with its tokens and time recorded here
- [ ] Each new assertion fails with its text or limit taken out; `specs.md`, the changelog and the generated plugins agree; the whole suite and `aep check` pass

# Out of scope
Every other screen or page an effort builds: the human named 3D and mockups. Judging motion or feel.
Changing the code review. Comparing two versions for the human.

# Decisions
- The trigger for proposals is narrow, costly to undo or lasting, because a cold helper does not know the human's priorities and always finds something, and the human already judges each proposal.
- "All the way" also ends when a pass closes no gap; otherwise a gap that cannot be closed would never let it stop.
- It is built after #99 lands: both change the same scripts and generated plugins, and share this computer for the long suite.

# Needs you
