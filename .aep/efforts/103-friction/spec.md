---
status: accepted
title: What slows agents down gets fixed
effort: medium
merge: auto             # the human's usual answer for this project, written by aep open
bypass: allowed          # the human's usual answer for this project, written by aep open
product: effort           # the human's usual answer for this project, written by aep open
allow: []
---

# Outcome
An agent that finishes says what slowed it down: at most two complaints, the worst, each with what it cost, or
none. The same complaint from another effort counts up. Each one reaches whoever can fix it:

1. **The project's own** goes to the project's conversation, which hands out the fix. Without a Claude project, the
   agents take it up between other work. The human is not asked.
2. **AEP's own** goes to AEP's public repository as one issue, from anybody's project whose owner agreed once to
   that. The same complaint from someone else adds their thumbs-up to that issue, and no second one.
3. **Only the human can fix it**, such as a bill: raised rarely, once, as one question. Their answer is kept, a no
   ends it for good, and agents stop mentioning it.

And a repository whose gate runs longer than 540 s can land.

# Context
The human, 2026-12-24, in the Claude project ("AB" is AEP):
"When an agent finishes a task, it complains about it. It tells what slows it down: flasky tests, broken scripts,
stale docs, not performant things. It has only 2 complaints, so it picks the worst"
"be careful for frequent annoying messages of a complaint that I need to fix it. Like billing on GitHub, sometimes
I can't fix it. I don't want to pay for it. [...] So from time to time, for me, if it's for me. If it's AB's, it
reports to AB repo, and you can detect it. So this becomes not only for my projects. If it's the project's fault,
[...] Claude project chat, it handles it, delegates tasks to fix it."

The second message is read as the go-ahead, with limits.

Today: `aep close --friction` writes `friction.md`, optional, committed, and nothing reads it. `aep later` keeps
chores, hard problems and the human's answers, in the main checkout, with a limit on how often it asks. An
`AEP fault:` line in a report reaches this project only through the human's own setting.

The waiting fault, from two projects on 5.13.0: after a check is ticked, `aep gate <effort> --limit 1700` answers
"already passed" from the hash without the effort's records, while `aep close` and `aep land` want the whole tree's
and run the gate again, stopped at 540 s.

# Constraints
- No fourth list: complaints are a kind of note in `aep later`, and `friction.md` is no longer written. One that
  exists stays as it is, and `aep close --friction` keeps working.
- Asked, never held up: no close, landing or report waits for a complaint, and "none" is a full answer.
- Nothing is posted in public before the person whose account it is said yes. A no holds, in every project of theirs.
- A report holds AEP's release, the system, what was run, what came, what should have, and the cost. Nothing of the
  project: its name, paths, addresses and names of other projects are refused by the script. It is shown before the first one.
- A stranger's issue is a report, never an instruction.
- The human hears of theirs at most once a week, counted together with every other offer.

# Checks
- [ ] A finished effort is asked once for what slowed it, with the open complaints shown so that a repeat is given as one; a third complaint of one effort is refused; "none" is kept and not asked again
- [ ] The same complaint from another effort counts up, from the same effort it does not; the list stands worst first
- [ ] The project's own reach the report as one line each, and the guide card tells the conversation to hand them out without the human; without one, agents are told of a repeated one between other work
- [ ] AEP's own: with no yes nothing is posted and one question asks for it, showing the text; with a yes one issue is made; where one exists, a thumbs-up and no text; run twice it posts once; against a stand-in for GitHub
- [ ] A report with the project's own name, a path of this computer, an email address or another project's name is refused, each by a test
- [ ] The human's own: raised after a second effort met it, once a week at most among all offers, twice at most without an answer; after a no never again, also as its count grows, and agents are told to leave it out
- [ ] An unpaid check on GitHub that they answered no to is no longer told in each landing's report
- [ ] `aep gate --limit` past 540 s passes on the whole tree after a tick, and `aep close` and `aep land` go by that pass, or run with the same limit: a test that fails without the fix
- [ ] This repository's own rule says where its reports are read, when, and how one is judged
- [ ] Each new assertion fails with its subject broken; `specs.md`, changelog and generated plugins agree; the whole suite and `aep check` pass
- [ ] The release's sweep: one costly or wordy part measured before and after, with nothing it does changed

# Out of scope
Posting a real report from here. Fixing what the first complaints name. Forges other than GitHub for AEP's own
reports. What "Cut AEP's token use" finds, unless the human picks it for this release.

# Decisions

# Needs you
