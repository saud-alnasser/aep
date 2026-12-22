---
status: accepted
title: Slimmer pages in a chat
effort: medium
merge: human
bypass: never
allow: []
time: 1h 30m
reviewed: 729f842c273daedb8f04c6483ba1dd88152365af
rounds: 2
---

# Outcome
A page AEP shows in a chat costs far less where the runtime will not take its
file and an agent has to write it out: half the text or less for a heartbeat,
and an explanation is written once, not three times. It looks as it did. An
agent draws an explanation when options, a plan or a change go to the human, or
when they ask how something works, and not for a short answer.

# Context
On 2026-12-22 a heartbeat came as Markdown: T3 Code takes a page by its path in
a full-access thread only, and the thread would not write 13 KB. Of that page
5.8 KB was style, 5.7 KB the body and 1.7 KB of the body its words. The human:
"do the slimmer page, templates that are html; you ran into a real usage issue
optimize them so less in size and less token usage; also for explain what should
we change about it and when it's triggered? and how to optimize".

# Constraints
- The look stays: the same colours and their meaning, bars in cells, sketches,
  cards, light and dark, and phones.
- A page still loads nothing and runs no script. One that is written out loads AEP's
  own style file alone, as proposed to the human and answered "do it"; `pages: whole`
  turns that off.
- The full index stays, and the live board is not touched.

# Checks
- [ ] The Worldline heartbeat of 2026-12-22, drawn again from the same facts, is at most half its 11.6 KB as an agent writes it out, and a test holds a limit.
- [ ] Every kind of page is smaller than on 5.8.1, with the sizes before and after listed, and carries no rule its body does not use.
- [ ] Each kind of page, seen in light, dark and at 390 pixels wide, keeps what it said and its look; nothing overlaps or is cut off.
- [ ] `--html` prints the page alone, without the Markdown it repeats.
- [ ] An explanation can be written once where a file is refused: `aep page explain --parts` prints the style and sketches it names, and a page made from it looks the same.
- [ ] The timer's message, the script's lines and the runtime page say the same: by its path in a full-access thread, else written out, never swapped for Markdown to save usage.
- [ ] The explain skill and the protocol say when to draw and when not; `specs.md` and `CHANGELOG.md` say what changed.
- [ ] The gate passes: `node src/scripts/verify.mjs`.
- [ ] Added 2026-12-22: a hook puts one line on drawing beside a question in Claude Code and Codex, and none beside an order, a command, a timer's message or outside AEP.
- [ ] Added 2026-12-22: a commit waits for a missing estimate; past its time every commit goes through and asks for a new one and why; an estimate well over what such efforts took is asked why.
- [ ] Added 2026-12-22: the real pages show in a T3 Code thread without full access.
- [ ] Added 2026-12-22: in Claude Code the option the human picks is written into the spec or vision file by a hook; an agent cannot answer that question, reword it, or answer it for another thread.
- [ ] Added 2026-12-22: after the runtime's own check refuses a call, the agent is told once to set it aside and go on; no permission setting of the runtime is changed.
- [ ] Added 2026-12-22: a built-in helper that picks a model outside the human's roster is sent back with the roster's.

# Out of scope
Asking T3 Code for a change, the live board, and the other improvements proposed
the same day.

# Decisions
- The style is linked, where the first draft of this spec had a `--parts` flag: a
  public CDN serves one file from this repository, named by its content, so an old page
  keeps its look and an explanation needs no script before it.
- The time was added while this was built, in the human's words: "specs needs to
  estimate their time and forced to do so", "wrong estimate don't block the work give new
  estimated and tells why", "it should not over estimate to give it's self a time it
  should be honest". So a missing estimate holds a commit, and a wrong one holds nothing.
- Changed the same day, in the human's later words: "it should be required to give
  estimation on overdue or first time and why so it knows and goes through that process
  ... can re-estimate if overdue and continue". So a commit past its time waits for a new
  estimate and why, then the work goes on; the added check on time is read that way, and
  an estimate well over such efforts is told so, since every first one now says why.
- Permissions were added in the human's words: "find a better way for permissions managing
  and hooks so automation is not blocked when permissions are granted make it in this v
  too", "just steer the wheel at first ... and they continue working non-blocked", and to
  the plan drawn for it: "i like what you explained do it in this v5.8.2". Of 34 commands
  Claude Code's auto mode stopped in two weeks, about 15 were an agent recording a grant,
  using one or rewriting a spec by script. So a hook records the grant, and nothing in AEP
  loosens that check or adds a rule to it.
- Helpers and models: "why also haiku is used even in my roaster it's not specified".
