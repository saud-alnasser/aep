---
status: implemented
title: Slimmer pages in a chat
effort: medium
merge: human
bypass: never
allow: []
time: 1h 30m
reviewed: 729f842c273daedb8f04c6483ba1dd88152365af
rounds: 2
took: 1h 17m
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
- [x] The Worldline heartbeat of 2026-12-22, drawn again from the same facts, is at most half its 11.6 KB as an agent writes it out, and a test holds a limit: 11.2 KB as a file, 3.3 KB written out; the `page` section holds every kind under 2,000 characters and 40% of its file on the suite's own data
- [x] Every kind of page is smaller than on 5.8.1, with the sizes before and after listed, and carries no rule its body does not use: written out, heartbeat 11.2 to 3.3 KB, landed 7.5 to 1.7, needs 4.4 to 1.0, blocked 4.7 to 0.8, plan 5.3 to 1.1, explanation 12.7 to 2.7; it carries no rule at all, only the link. A page's file stays whole
- [x] Each kind of page, seen in light, dark and at 390 pixels wide, keeps what it said and its look; nothing overlaps or is cut off: old and new compared side by side at 760 and 390 pixels, light and dark
- [x] `--html` prints the page alone, without the Markdown it repeats: `page` passed (111)
- [x] An explanation can be written once where a file is refused: `aep page explain --parts` prints the style and sketches it names, and a page made from it looks the same: met another way, with no `--parts`: it links the style, which draws the sketches it names (`# Decisions`); shown in this effort's own thread
- [x] The timer's message, the script's lines and the runtime page say the same: by its path in a full-access thread, else written out, never swapped for Markdown to save usage: `page` and `effort` passed, which compare the wording
- [x] The explain skill and the protocol say when to draw and when not; `specs.md` and `CHANGELOG.md` say what changed: the skill's table, the protocol's line, 5.8.2 in the changelog; `woven` passed
- [x] The gate passes: `node src/scripts/verify.mjs`: all 51 sections on c5f6891, 0 failed
- [x] Added 2026-12-22: a hook puts one line on drawing beside a question in Claude Code and Codex, and none beside an order, a command, a timer's message or outside AEP: `hooks` passed
- [x] Added 2026-12-22: a commit waits for a missing estimate; past its time every commit goes through and asks for a new one and why; an estimate well over what such efforts took is asked why: `time` passed; past its time the next commit waits for that estimate, as the human said later (`# Decisions`)
- [x] Added 2026-12-22: the real pages show in a T3 Code thread without full access: a heartbeat and four explanations rendered in this effort's own thread, which has none
- [x] Added 2026-12-22: in Claude Code the option the human picks is written into the spec or vision file by a hook; an agent cannot answer that question, reword it, or answer it for another thread: `grants` passed (46), on the hook's own input; not yet seen with a person's pick in a live session
- [x] Added 2026-12-22: after the runtime's own check refuses a call, the agent is told once to set it aside and go on; no permission setting of the runtime is changed: `grants` passed; nothing here writes one
- [x] Added 2026-12-22: a built-in helper that picks a model outside the human's roster is sent back with the roster's: `grants` passed; in a real session `web-fetch` was sent back and then ran on the roster's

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
- The lookup helper, in the human's words: "we can habe the job in aep but its also general
  like the others but it's for sub agents maybe under aep/agents in aep". AEP names the job
  and no model for it; which model does it is each person's roster.
- The second review found a vision's effort with a yes of its own that could not be taken
  back. Such an effort is now asked about by itself, and each answer says what the other
  still allows. Those fixes and the lookup came after the last review round, so tests alone
  cover them.
