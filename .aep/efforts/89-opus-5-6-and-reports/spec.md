---
status: implemented
title: "AEP 5.8: live board, no model limits"
effort: high
merge: auto
bypass: never
allow: []
build: 5
reviewed: 55e09b38105e2d0849016d78d36aa0ea195bd1f5
rounds: 2
review: 9 rounds over 5 builds, every Important fixed; the last fixes tested, not reviewed again
---

# Outcome

AEP 5.8.0 stops holding back the models it runs on. A failed attempt gets a
stronger one, a roster that blocks itself is named, and the writing rules no
longer make text stiff.

Everything AEP shows a person uses segmented bars, colour and words, in one
style across the board, the reports, pull requests and issues. An emoji only
heads a section.

The board is live on the person's machine without using a model, and can be
published as one page when they want to share it.

An agent leaves nothing of its own on the machine when it is done, and a build's
output stays bounded while its effort still runs.

Specs and the pages agents read stay true as the work moves, and AEP itself
answers quickly.

What AEP tells a person is explained and drawn so that it needs no legend, by
`/aep:explain` and by ready pages a script fills. Every effort has a time to aim
for, counted by a hook, and what it took stands beside it.

A repository on any older release can be brought to 5.8 as if it had started
there: `AGENTS.md` alone, no `CLAUDE.md`, and nothing in a person's own
entrypoint changed before they accepted the diff.

# Context

- An audit of AEP and the global files, asked for on 2026-12-22: "i don't want
  to be limited on your opus 5.6 and sonnet 5.6 capabilities by my aep workflow".
  It found that an escalation reran the same model at the same level and logged
  it as a step up, that a floor cancelled `low`, that one gate could never
  open, and that nothing said so.
- "opus 5.6 with max is just better [...] opus5.6 is now the frontier": a roster
  may have one model for both `strong` and `frontier`, so the step up is a level.
- On the look: "i like progress bars more than just emojis emjois maybe used
  just at headings not as a tool of representation utilize coloring", and
  "find a balance between the two not full visualsition".
- On entrypoints: "no longer claude.md needed in projects only agents.md", and
  one that is not like the template, or is a previous version's, "needs to show
  diff for user to accept the rewording and change or removal".
- Opus 5.6 and Sonnet 5.6 both default to `medium`, and levels do not map one to
  one from 5.5. A controlled language makes their writing stiffer.
- Issues #80 and #81 are defects in the routing this changes, so they are fixed
  here.
- On the board: "live updates of the work without taken usage of their
  subscription", with "very very very small updates by model" held "strict maybe
  by hooks", and "compiled" as an artifact on demand. On its look: "liquid glass
  elegant smart designs", also for HTML reports, with cards and varied
  components, and "uniformity in spaces sizes and alignment".
- "progress pars i don't like them segmented bars give indication at what stage".
- "refine the readme please", and "optimize instructions in the heartbeat
  automation template".
- "does v5.8 tells agents to remove their footprint after they are done in the
  disk so there are no left overs ?" Until then only worktrees and build output
  were covered, by `aep close`. "make sure footprint is by hooks or thing strict
  and reliable tracked"; "it uses this list filtered by the agent in what to
  delete it's just a way to force the agent to go through that process and not
  forget things"
- "ensure this a way to ensure threads are updated with a representing name by aep
  5.8"
- "the creation of toolkit debug and automatic testing and unit testing and agent
  testing needs to emphasizes support for parallel automation and use with
  interface or not interface cli or mcp and so on based on prefs of the project"
- "testing when it tocuhes outside service watch for usage cost and qutoa set by
  the user if not described in the ruleing it asks the user to help it have a manual
  on how to use these"
- "need to nudge agents to keep specs and other things up to date for them and
  their work but it's also for board live", and on contexts, "how well they are
  updated".
- "please also do a performance sweep on aep 5.8 optimizations".
- "opus 5.6 at max shoud almost always be avoided it's token hungry and it most
  time gives worst results". The vendor's pages say `max` is prone to
  overthinking and often costs more for no gain.
- Another project's build output grew to 205 GB in a day and a half while its
  effort ran: trimming skipped a profile written to in the last ten minutes, ran
  only from `status` and `close`, and missed 81 GB whose build record was gone.
  The human wants "a general solution by aep 5.8".
- Anthropic's post on getting the most out of Opus 5.6: seven of its habits were
  approved for this release.
- "encode this way of explanation into aep", and "you premake them now so they are
  mechanically updated", then "redo the board html and style to match". Of the key
  to the colours: "no need to have what color is what press this should be intuitive
  and encode this into the rule".
- "the model should by default estimate time [...] if it needs more then it nudges the
  time records in the specs how much it was set and how much is took".
- After seeing every report and the board: "unnecessary interactive behaviours are not
  useful [...] redo the templates to remove" them, as a rule for UI; the sketches "are
  amazing [...] it helps to understand"; and "the badges or titles in board i.e. 1
  thing needs you nums and labels needs a better way of representing both in board
  and templates".
- After the merge the human wants the local plugins updated and every AEP
  repository beside this one upgraded. Those are their own efforts.

# Constraints

- The guard stops everything it stopped before.
- No other repository is touched before the merge.
- `aep upgrade` never changes or deletes a person's words without `--apply`,
  and shows the whole diff first.

# Checks

- [x] An escalation gives a stronger model, or the same model at a higher level up to the cap; at the top it says there is nothing stronger and logs no escalation: `verify --section effort` passed (276)
- [x] `aep check` and `aep status` name a roster that blocks itself: nothing to escalate to, a gate phrase that cannot fire, a floor that cancels a lower level: `effort` and `check` passed (276, 17)
- [x] A model's roles come only from `roles:` (#81), and the Codex probe asks about the model being routed and reports its real error (#80): `effort` passed (276)
- [x] `levels.md` says when `xhigh` and `max` are worth it, and the shipped examples name current models: read `levels.md` and `settings.md`; `effort` passed (276)
- [x] The guard and session hooks answer faster than 5.7.1, measured on this machine, with every guard case in the suite still passing: guard 314 to 63 ms and session start 1.0 to 0.7 s on this machine; `guard` passed (417)
- [x] The writing rules drop the controlled language and keep short, plain sentences: `register` and `budgets` passed (256, 46)
- [x] An unrelated defect met while building is fixed or noted by the human's standing preference, the same in `effort.md` and `review.md`: read both pages; `woven` passed (57)
- [x] Reports, `aep status`, the board, the README and the templates show progress as segmented bars and state as a coloured word; the suite finds no emoji outside a heading in anything AEP prints or ships: `style`, `readme` and `catchup` passed (28, 48, 82)
- [x] `aep upgrade` lists out-of-date machine settings, and shows a diff for an entrypoint that differs from the template or comes from an older release: `upgrade` and `entrypoint` passed (34, 125)
- [x] `aep board --serve` redraws the open page when the work changes and does nothing while it does not, answers only this machine, and uses no model: `board-live` passed (35)
- [x] `aep board --share` writes one page with no local path and no request in it, and says when nothing changed: `board` and `board-live` passed (31, 35)
- [x] An agent's write to the board is refused, save `aep note`, which holds its length and rate: `board-hook` passed (8)
- [x] The board and the HTML report share one set of colours, spaces and sizes, are readable in light, dark and narrow, and turn solid for reduced transparency: `board-live` passed (35); looked at in light, dark and narrow
- [x] A hook records the temporary files a command makes, `aep footprint` lists them with the programs still running from the worktree, and the Stop hook and `aep close` hold the effort until the agent has answered for each line. Nothing is removed without an answer. The suite clears what a killed run of its own left: `footprint` and `hooks` passed (103, 38)
- [x] The kit page tells unit tests, automated runs and an agent's own drive apart, has every tool run as several instances at once, and takes the interface the project prefers: `kit` and `drive` passed (101, 20)
- [x] No test calls an outside service without a manual that holds the human's limit, and where there is none the agent asks for it and writes it: `woven` and `drive` passed (57, 20)
- [x] A session that starts in an effort's worktree gets the effort's name, and each later step says the name: `hooks` and `effort` passed (38, 276)
- [x] The upgrade page has a fresh start from 4.x or 5.x, and its steps are safe to run twice: read the upgrade page; `upgrade` runs it twice and passed (34)
- [x] Claude Code's best-practices page was read whole again, and the rule file carries its new hash: page read whole; `practice` passed (19)
- [x] A run of commits that leaves the spec alone gets one line from the guard on every third, and no turn is spent on it: `spec-behind` passed (6)
- [x] `aep review` names the contexts, rules and references that speak of the files changed, and `aep check` warns of a page whose files are gone: `knowledge` passed (8)
- [x] Nothing sends an agent to `max` by itself: only a spec, the roster or `--level max` does: `effort` passed (276)
- [x] `aep status`, the board and the catch-up start git far less often, and take less time than 5.7.1 did, measured: `speed` passed (8); `aep status` with six open efforts 183 to 68 git starts, 8.0 to 4.6 s, and on a small copy 2.0 to 1.1 s
- [x] A heartbeat trims what no build can use from each open effort, also one that is building, runs a project's own `trim`, never takes what a running build or test may need, and says what each effort takes, how it grew, and which is over its limit: `disk` and `catchup` passed (229, 82); a run beside real Cargo 1.100 kept what its tests needed
- [x] `/aep:explain` explains anything in words and drawings of its own choice, in one look, with a reference of parts that is no limit: `page` and `budgets` passed (83, 48); every part on the reference page is taken by the command
- [x] `aep page` draws a landed effort, a question, a block, a plan and an explanation from a few words and the repository's facts, as a page and as Markdown, and refuses what breaks the look: `page` passed (83)
- [x] No page or board has a legend, and none hides what it says behind a press: every colour stands beside its word, a state is a shape and its word, and the board's bar has the only links: `page`, `board` and `catchup` passed (83, 36, 99); every page looked at in light, dark and narrow
- [x] The board and the catch-up open with one picture of the work, every effort at its stage; what needs the human is named, not counted; and an effort's done, now and next are in the open: `board` and `catchup` passed (36, 99); looked at with 3, 14 and 20 efforts
- [x] One set of named sketches draws how a thing works or where it breaks, on every kind of page: `page` passed (83)
- [x] The rules for any UI an agent builds say that the look carries the meaning, below a project's own design system: `woven` passed (63)
- [x] The seven habits from the Opus 5.6 post stand on the pages an agent reads when they apply: `woven` passed (63)
- [x] A spec's `time:` is estimated from what earlier efforts took, a hook counts the work, its owner is told at three quarters and at the end, a moved time keeps the first and why, and no check gives way to it: `time` passed (35)
- [x] Ending a program ends what it started and nothing else, also where the system has given its number to another: `footprint` passed (121)
- [x] `specs.md`, README, CHANGELOG and all four plugins describe 5.8.0 as built, and the whole suite passes: the whole suite passed (3,800 in 52 sections); `adapters`, `readme` and `links` passed (106, 50, 397)

# Out of scope

- Upgrading the other repositories, which follows the merge.
- Publishing to a plugin directory (#83), and issues #84 and #78.

# Decisions

- **Build 2**: the human asked, after review began, that agents clear their
  footprint, held by hooks and tracked. It changes the outcome, so its review has
  its own budget.
- **Build 3**: after the second review the human asked for specs and pages that
  stay true, a performance sweep, no automatic `max`, and build output bounded
  during an effort. They change the outcome and the hooks, so a fresh pair reviews
  them.
- **While a build runs, only what has no build record goes, and stale caches.** The
  review showed that two newer copies of the same settings prove nothing: Cargo
  keeps copies apart by their dependencies too, and may start the oldest. Its second
  round showed that a quiet folder proves nothing either, so the running programs
  are looked at. The two review rounds were spent by then, and the human
  asked for one more look at this fix and the guard's.
- **Build 4**: after the third pair of reviews the human asked for the explain skill,
  the ready pages, a board in their look, and the time. They change the outcome.
- **Build 5**: the human saw build 4 whole and asked for less to press, more sketches
  and better labels. It redraws every page, so it is a build; it also holds the fixes
  for what the first review of build 4 found.
- **`merge: auto`** on the human's word on 2026-12-22, after the reviews and the green
  checks: "make sure this project uses v5.8 by it's self then merge". So this
  repository also got its own fresh start here: a product page, the decisions that
  still bind in one context, and no finished efforts.
- **The road is the header**: the stages as sketches with each effort standing at its
  own say in one look what the counts and pills said in five.
  Efforts in one state stand together, the state said once: the human found a line for
  each unreadable with many.
- **Past six open efforts a report is brief on those that need nothing**: a whole card
  each buried the ones that need the human.
- **A long log is the one fold left**, since it has no form in the open.
- **No legend on any page.** A key and a "Press" mark were built, seen by the human and
  taken out: a page that needs one is not clear yet.
- **A hook counts the time, not the model.** A model's own sense of time is a guess;
  the time between its calls is there to be read. A pause of ten minutes is no work.
- **A `#` two shells read differently is judged both ways**, and the stricter
  answer stands.
- **A `trim` runs on a beat, not at the end of a turn**, since it can take minutes
  and a turn's end would wait for it.
- **The footprint is a list, never a cleaner.** A machine makes it and the agent
  answers each line, since another agent may still need a file.
- **A folder that holds another effort's file is never removed**, by its id
  either: the first effort keeps it until the second is done.
- **Where the machine does not say a program's folder** (Windows, macOS), the
  guard's record of each command left running says whose it is. Reading another
  program's memory for it was the other way, and looks like an attack.
- **Text sits on nearly solid sheets**; only the bar that floats over the page is
  true glass. Glass behind text falls under 4.5:1 contrast.
- **Cells in Markdown are `■◧□`**, since `█▓░` drew uneven in GitHub's font on
  Windows.
- **A crashed guard blocks a merge tool alone.** Blocking every call would lock a
  session out by one broken file.
- **The board's live page is served on this machine**, so publishing stays an act
  the human asks for.
