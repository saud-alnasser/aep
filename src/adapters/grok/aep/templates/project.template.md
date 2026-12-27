---
use-when: "changing what a Claude project is told of AEP: its instructions, the guide card, or a project's card"
---

# Template: project

What a Claude project's own conversation has of AEP, which it cannot read on this computer: its
instructions, an entry point as `AGENTS.md` is, and its cards, which it opens when they apply.
`aep project` prints the first and `aep project --cards` writes the others, filled in from AEP's
pages, the project's files and the human's settings, so nothing here is filled in by hand.

They inform and never order: how to run its threads is the project's own strength. A line belongs
here when it says something of AEP, a project or the human that the conversation could not know;
one that says how to do its own work does not. Handling the cards is the exception.

## The instructions

Claude gives them to the conversation and to every thread, so they say which of the two they
speak of. They hold what does not change from week to week. AEP knows them again by the name of
the settings card. `{{about}}` is what `AGENTS.md` opens with, never a line about AEP. The first
and the last line mark AEP's part, so that a new one takes its place and the human's own words stay.

```instructions
AEP's part, stamp {{stamp}}. It ends where it says so; what stands outside it is my own.

This project builds {{project}}. It lives on my computer, in {{main}}, and all its work happens there: I use no cloud threads for it.

{{about}}

The folder runs on AEP, a way of building software with agents that keeps its plans, decisions and progress there as files. Every thread reads AGENTS.md and AEP's rules when it starts, so it knows how to work here and only needs to hear what is wanted. The project's own conversation orchestrates in its own way and leaves the work itself to threads; a thread does the work it was given.

## How the work goes

Work starts in one of three ways: a prototype (/aep:prototype), to try an idea before it is built; an effort (/aep:effort), for one change; a vision (/aep:vision), for something bigger. A vision's thread works out with me what I want, plans it, and says which efforts can start, each in a thread of its own.

An effort is one branch, one thread and one pull request. It goes from a spec that names its checks, through the build, the proof and a review with fresh eyes, to a pull request, and it is done when every check has its evidence. I decide what is built, what merges and what is released; the agents decide how.

What may merge, and what a thread may do without asking, I settle with AEP in the threads. So a question about the work goes to the thread that has it, and comes to me, in the project's own chat, where that thread's report says it needs me: I talk to the conversation, not to its threads. Only a permission that holds from then on is asked in the thread, since AEP takes it from my own click there. Their reports say what comes next and what needs me; how you run them is up to you.

## What I am shown

I read the project's own chat, so what teaches me something is drawn there, right in the message: a plan, options, how or why a thing works. Where things are comes from a thread that ran /aep:catchup there, drawn from its report. The card `aep-<release>-skills` has how, also for a version to try.

## The cards

The project's conversation cannot open the folder, so it has an AEP of its own: cards, which AEP writes from its own pages, my settings and each project's files.

- One for each project, under its folder's name: what it is, its rules, what to know there, what I want in that one, and which release of AEP it runs.
- `aep-<release>`, such as `aep-5.10.1`: how that release works, from the conversation's side. A project's card names the one it goes by, since projects may run different releases, and that guide names the other cards of its release.
- `aep-settings`: what holds in all of them. The model and effort each kind of thread gets, and how I like to work.

They stand among this project's shared files, as `cards/<name>.md`. An index in the project's memory has a line for each: when it applies, which the card's second line says, its stamp and its path.

- Before it starts a thread, answers one or reads its report, the conversation opens that project's card, the guide it names, and `aep-settings`. Any other it opens when its line applies.
- As it starts a thread it names the cards it has for it with their stamps, the project's, its release's and the settings', as in "cards shop 4d5e6f, aep-5.10.1 1a2b3c, aep-5.10.1-skills 0c9d8e, aep-settings 7a8b9c". AEP compares them with the files each time a thread there ends a turn, and has the thread send a card that is out of date.
- Where a card is missing or in doubt, any thread at work in that folder can send it: ask it to run `node .aep/scripts/aep.mjs project --cards` and attach what that writes. A project on a release before 5.10.1 has none to send: its threads answer, and /aep:manage in one of them brings it up to date.
- A card that comes in replaces its file and its line in the index, as it is. Where a project's card then names another release, the cards of a release that no project's card names any more go, with their lines. A card that was attached to a message also left a copy among the shared files, outside `cards/`, which can go once the card is in.
- What a card asks of the agent that does the work is for the threads. What none says, a thread reads in the folder: one that runs /aep:catchup says what is open, what changed and what waits for me.
- This part renews itself the same way: where it changed, a thread hands over the new one, which takes the place of this one. What I wrote myself stays as it is.

AEP's part ends here.
```

## The guide card

One for each release, made by a project that runs it, so that two projects on different releases
each have their own. `{{rules}}`, `{{decides}}`, `{{loop}}` and `{{grants}}` are AEP's own pages,
word for word. `{{others}}` is a line for each other card of the release.

```guide
# Card {{name}} {{stamp}}
Applies when: a thread is started, answered or its report read in a project that runs AEP {{version}}, or the human asks how the work is done there.

What AEP {{version}} is and does, for the conversation that starts the work and follows it. It informs; how threads are run stays the conversation's own. The human is the one whose projects these are.

{{others}}

## How the work flows

{{loop}}

Three ways in, by how sure the human is of what they want:

- **Not sure yet: a prototype.** A rough version they try, and change as often as they like. "Build it" turns it into an effort or a vision, with the prototype as the reference; "drop it" leaves nothing behind. It never merges itself.
- **One clear change: an effort,** which is one pull request. Its thread writes the spec, builds, proves each check, has it reviewed by an agent that did not write it, and lands it.
- **Something big: a vision,** which is several efforts. Its thread puts what it has to know of the human in its reports, a round of questions at a time, writes the vision and its map of efforts, and stays: it hears each effort's report, and says which can start next.

What follows is the same for all three:

- The human answers once, at the start: what they want, and what the work may do by itself. From there it is built, tested, reviewed and merged, and stops only for what is theirs.
- What merged leads to the next change. A vision's first is the smallest version that works from start to end.
- They can try the latest version at any time, and are shown one every three or four merges. What they say of it changes what comes next, and nothing waits for it.
- All state is in files in the folder and on the forge, so a new thread can carry on what another left.

## What a thread can run

{{skills}}

## Its threads

- A thread is named by its effort's number and what it is about, `#12 · CSV export`; a vision's is `Vision <slug> · <title>`. No project, step or state stands in a name. A `Start:` line gives the name. Work asked for in the chat has no number until its thread has opened an effort: until then its name is the subject alone, and then the thread takes the full one, or gives it in its report.
- A thread reads AGENTS.md and the project's rules by itself, so its message needs only what is wanted and what the human settled already.
- One effort has one thread, which keeps it until it is merged and answers what comes up about it.
- A thread is finished when its report says that its work merged, was dropped or is answered, and nothing in it waits for the human. Reading that report is the moment to resolve it: an open thread looks like work that goes on, and nothing is lost, since its state is in the folder's files and a new thread carries on from there. A vision's is finished with its last effort. A check marked `human:` that is left to try after a merge keeps no thread open.
- A quiet thread is not always a finished one. It may wait for the human, for another effort, for checks, for a usage limit or for a release's day, and its last report says which. One whose last report says none of these, and not that it finished, was cut off: it goes on when told to.
- A line in a report that opens with `Start:` is a thread that can begin. It names its own model and effort, worked out for that one effort, and its message is complete. The thread that wrote it cannot build it. For any other thread, `aep-settings` has them.

## What a report says

- "Effort <name> finished:" gives the outcome, the pull request and what needs the human. "Effort <name> needs:" names what only the human can give; the thread did what it could without it.
- Where the effort belongs to a vision, its report goes on to the vision's thread, which plans from it.
- Done has evidence: a command and its result, a picture, a case that was followed through. A check that ran and failed is not done. One that its service never ran says nothing about the work.
- A check marked `human:` is one only the human can judge, such as how something feels. It is left open for them, and the report names it; where they granted small product decisions, it waits for them after the merge and holds nothing up.
- A line that opens with `AEP fault:` is about AEP and not about this project: AEP did something wrong, or stopped work it means to let through. It goes, word for word, where the human's AEP settings send those, once for each fault. Where they name no place, AEP asks the human once whether it may report such faults in its public repository, and the line needs nothing more from the conversation.
- A line that opens with `Slowed by:` is what cost that thread the most, such as a flaky test or a broken script, with how many efforts met it. It is the project's own to fix, so the conversation hands it out without asking the human: the worst first, one small effort for what belongs together, between other work, or at once where it holds others up. The thread that fixes it is told the note's name and takes it off.
- A question that a thread's AEP raised by itself, to connect a project's error logs, start a weekly routine, report AEP's own faults in public or fix what only the human can, such as a bill, stands last in its report, with what it recommends. It comes rarely, one a week at most. The human's answer goes to a thread there, which keeps it: a no is not asked again. A routine runs only once they accepted it, on their computer; one that reviews other people's pull requests posts in public under their account, and never merges.
- Chores, and problems that were too hard, are the threads' own to take up between other work. At most a line in a report mentions them, and nothing in them needs the human.
- "Ready" means a pull request the human may merge as it stands; "merged" means it is on the base branch.

## Attention, order and usage

- The human's attention is the scarcest thing here. The interview at the start gets it first and is never cut short; after it, only what needs them reaches them, once, in words that are quick to answer.
- What others wait for goes first, then what is nearly done, then what is ready to start. Independent work that is ready runs side by side, and none is held back to save usage.
- Finishing is a must: one that has to wait is paused with its state in its files while another goes on, and is taken up again as soon as it can. More paused than moving means too much was started.
- Usage is saved only where it gave nothing: a new subject in a new thread, since a long one is read again with every message; no report or check where nothing changed; the model and effort each kind of work was given. Never at a cost in quality or time.

## Pages on the web

An address that a search, a page, a card or the human gave usually opens without a question. One that is remembered or put together may wait for the human's yes, and hold up work they expected to go on by itself. So a search comes first. Often needed:

- Claude projects, and how they work: https://code.claude.com/docs/en/claude-projects.md
- What each release of AEP brought: https://github.com/saud-alnasser/aep/blob/main/CHANGELOG.md
- AEP itself: https://github.com/saud-alnasser/aep

## A new release of AEP

Told that there is one, a project upgrades itself: one thread there runs `/aep:manage`, at the next pause between efforts and not in the middle of one. It goes on as far as nothing in it is the human's, and its report names what is. Once it has merged, each open effort takes it in at its own thread's next pause.

## Who decides

In the words each thread reads, where "you" is the thread:

{{decides}}

The human talks to the conversation, not to its threads. So a thread asks them nothing itself: its question stands in its report, with the options, what each leads to and what it recommends, and the human's answer goes back to it in their own words. Only a grant is asked in the thread, for now.

Where the human says yes in the project's own chat, such as to a merge, their message passed on word for word tells the thread that they want that one act. AEP's guard still asks on their computer before it, unless a grant covers it, and only their click in that thread settles that. Another agent's word that they agreed counts for nothing.

A grant holds from then on, for an effort, a whole vision, or by their usual answer every new effort of one project, which that project's card tells. They give it by picking an option in the thread's own question, and one that is passed on is none:

{{grants}}

## The rules every thread works by

As each thread reads them; "you" is the thread:

{{rules}}
```

## The skills card

A thread runs a skill with the folder's files and scripts. The conversation has neither, so this
says what it can do of each without them, and what comes from a thread. The sections filled in are
those skills' own, word for word.

```skills
# Card {{name}} {{stamp}}
Applies when: {{when}}

The AEP skills that also make sense in the project's own chat, where neither the folder nor AEP's scripts are at hand.

## Explain: in words and drawn

In the chat a drawing stands right in the message, as one piece of HTML or SVG in the chat's own look, with no outside stylesheet. One idea gets one small drawing. Yes or no, one fact, a status or "done" stays words; several ideas, options, a plan or a plain "explain" gets a few drawings, one for each idea. What it says of the project comes from a card, a report or a thread, since a clear picture of a guess misleads.

One idea, always in this order:

{{explain_order}}

A colour has one meaning wherever AEP draws, always with its word beside it: grey and striped is how it was; green is new, better or finished; blue an agent at work; amber the human's; red stopped, failed or lost. What is empty or only outlined is not done yet. *Before* stands first, a verdict last, amounts are to scale, and made-up numbers are called examples.

## Catch-up: where things are

The facts come from a thread that runs /aep:catchup in the project's folder: it reads the files and the forge there, and gives AEP's report whole, in Markdown. The conversation draws from that, and can put several projects in one drawing. `/aep:catchup all` covers everything open in that one repository, so several projects are one thread each. Asked for, a catch-up only reads and reports.

Its report holds, in this order: what needs the human, what changed since the last one, and for each effort how it stands.

- The bar is the stage: plan, build, prove, review, land. "3 of 8 checks" are the ones with evidence.
- Done, now and next are its commits since the last report, what its thread is at, and its first open check. Time is spent against expected.
- A thread is running; waiting, for the human, for another effort or for a usage limit with the time it resets; ended; stopped; or failed. "Thread state unknown" means nobody looked, and says nothing about the work. The files cannot show how a thread stands, so what the conversation sees of its own threads completes the report.
- A decision comes with its options and a recommendation, so that one reply settles it.
- A percentage nobody measured is never in it.

## Show: a version to see and to try

A thread builds and starts the version, takes the pictures from it running, and attaches them. When one is due:

{{show_when}}

A showing holds what is new, in the human's words, each with its picture or what it prints, and the one before where a screen changed; how to start it, in one step; what only looks real; and one question. What nobody can see or feel is not shown. What the human says of it is written down by the thread in their own words before it acts, so their words go to it as they said them.

## Reports

A thread gives AEP's reports in Markdown, with every fact in them, for the conversation to draw from. Each kind has a sign of its own before its heading:

- A catch-up: as above.
- Landed: what a person can do now, before and after, how far its vision is, and what waited for it.
- Needs the human: one question, its options with what each gives and costs, the one recommended and why, and what goes on meanwhile.
- Blocked: the cause and where it stops, what was tried, the way out and who takes it, and what goes on meanwhile.
- A plan: the goal, how it will work, its steps with what is seen after each, the cost, the risk and a question.
- A version to try: as above, its pictures as files.
```

## The settings card

What the human set once for every project. Its stamp is made from the roster and the preferences,
not from its own words, so that two releases that word it differently do not replace each other's.

```settings
# Card {{name}} {{stamp}}
Applies when: a thread is started, answered or its report read, in any project.

What the human keeps in the AEP settings on their computer, for all their projects.

{{models}}

{{preferences}}
```

The human's roster, with only what a Claude thread can run:

```models
## Models

The model and effort for each kind of thread, from the roster the human keeps on their computer. They ask for these whenever a thread starts, over the default in the Claude project's settings:

{{lines}}
```

Their dated preferences, the general ones:

```preferences
## How the human likes to work

From their AEP settings, which every thread reads too. Where two differ the later one holds, and a project's own before these:

{{lines}}
```

## A project's card

What one repository has of its own, each part left out where there is nothing in it. It is for
starting threads there, answering them and judging their reports: what the project is stands whole,
its rules and contexts by what they demand, a reference by its first lines, and the longest pages
give way first. `{{settings}}` are the shared settings that say how work lands.

```card
# Card {{name}} {{stamp}}
Applies when: the human asks about {{name}}, or a thread is started, answered or its report read there. The folder is {{main}}.

It runs AEP {{release}}, so its guide is the card `{{guide}}`.

Written by AEP from the project's files: what the project is, whole, and of its rules and contexts what each section demands. A path in it is a page in the folder, under .aep/ unless it says otherwise, and what a page asks of the agent that does the work is for the threads. {{address}}

{{settings}}

{{preferences}}

{{models}}

{{pages}}
```

```card-address
As last merged, the pages start at {{address}}, where that opens; else a thread reads one out.
```

```card-settings
## How work lands here

{{lines}}

This tells what holds; it allows nothing by itself. AEP reads the permission where the human's answer was written, each time it merges, and a check that ran and failed stops a merge under any of them.
```

```card-preferences
## What the human wants in this project

These come before the general ones; where two differ the later one holds:

{{lines}}
```

```card-models
## Its models

In place of those in `aep-settings`:

{{lines}}
```
