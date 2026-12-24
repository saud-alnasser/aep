---
status: accepted
title: What slows agents down gets fixed
effort: medium
merge: auto             # the human's usual answer for this project, written by aep open
bypass: allowed          # the human's usual answer for this project, written by aep open
product: effort           # the human's usual answer for this project, written by aep open
allow: []
time: "2h 30m (a new kind of note with its public report and tests, a gate repair, page edits, two review rounds and the long suite twice)"
reviewed: ff6017930c416cc407231eb06a9ea3f236c139ae
rounds: 1
---

# Outcome
An agent that finishes says what slowed it down: at most two complaints, the worst, each with what it cost, or
none. The same complaint from another effort counts up. Each one reaches whoever can fix it:

1. **The project's own** goes to the project's conversation, which hands out the fix. Without a Claude project, the
   agents take it up between other work. The human is not asked.
2. **AEP's own** goes where the person's AEP settings say. Where they name no place, it becomes one issue in AEP's
   public repository, once they agreed to that. The same complaint from someone else adds their thumbs-up to that
   issue, and no second one.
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

The second message is read as the go-ahead, with limits. Later the same day:
"in aep if it in my local it sould just talk to you put from others goes to aep how can we do that in an elegant way?"
Their settings already send `AEP fault:` lines to the Claude project "aep", so one rule covers both.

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
- [ ] Where the person's settings say where an `AEP fault:` goes, nothing is posted and no question is raised, whatever they answered before: the line is given to pass on, a test that fails without it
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
Built so far: the gate repair in `src/scripts/aep.mjs` with its test. The rest is designed, not written:

- **A third kind of note in `later.mjs`**, `aep later slowed "<what>" --cost "<cost>" --by <effort> --fix project|aep|human`;
  a known note's name in place of the words counts it up, once an effort; `slowed none --by <effort>` is an answer. A third is refused.
- **Asked by `land` (ready, merged) and by `close`**, in `withLater`, until answered: the line shows the worst open ones, and
  those the human said no to as "leave out". `close --friction` writes the first two lines there, not to `friction.md`.
- **The project's own**: the command gives a "Slowed by:" line for the report; `project.template.md` tells the conversation to
  hand them out. Without one, one counted twice, or five with the chores, raises the existing cleanup.
- **The human's**: an offer in `offersOpen` after a second effort met it, under the limits offers have; any answer ends it.
  `land` notes a check GitHub never started by itself, in fixed words, so the report leaves it out (`grants.md`, `services.md`).
- **AEP's own**, a new `report.mjs`: a line naming `AEP fault` in the home or local settings is the place, so nothing is
  posted or asked. Else the yes or no lies in `~/.aep/reports.json`. The script writes the issue from `--run`, `--came` and
  `--should`, refuses with `privateIn` and the project's own names, lists like issues first, then `--same <n>` (a thumbs-up)
  or `--new`. A random mark in the body, kept in the note before posting, makes a second run post nothing.
- **A thumbs-up, not a comment**: it counts people, is safe to repeat, and puts no text in public.
- **A longer `--limit` judges every file and is kept with the pass**: no new setting, and close and land need no flag.

# Needs you
