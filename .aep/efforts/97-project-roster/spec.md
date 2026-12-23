---
status: accepted
title: A Claude project knows your settings
effort: medium
merge: human
bypass: never
product: human
allow: []
time: "1h (one placeholder, one comparison and the start line, with tests in a section that exists; a review round and a release build after)"
reviewed: 0f61d595cd67f68a80b490e9dfabcc599b663ffa
rounds: 1
---

# Outcome
A Claude project's conversation manages as its owner would have it, though it cannot read their
computer: it knows AEP as a whole, the owner's roster and preferences and the project's guides as if it
could. Its instructions hold them, filled in from the files and handed over again by themselves when
those change, and say which questions are the owner's; how it orchestrates stays its own. A vision's `Start:` line names the one effort's own model and level.

# Context
The human, 2026-12-23, in the Claude project: "there's a settings of aep that i have like a
roaster we need a way that in the instructions as {{}} it gives you the way and models to use
that are dynamic to my global settings"; "maybe the instructions need to tell you just orchstrate
and manage never do the work ?"; "tell you in project instructions that you read the facts a
thread how you acomdate to the projects perfercnes"; and, asked by it whether two problems should
become issues: "that is managed by aep and threads you cannot be well versed, that what makes you
ask things you don't know"; "the goal is to make you understand aep projects perfrances roaster
like you are seeing aep but it don'st get in your way of orchstration". For 5.10.1, beside another effort's fixes. Read 2026-12-23,
https://code.claude.com/docs/en/claude-projects.md: instructions reach the conversation and each
new thread, up to 16,000 characters; the page names no variable, import or sync from a file. So AEP
fills the placeholders before the text is saved, and tells when it is out of date.

# Constraints
- The instructions stay an overview: how threads are run is the project's own (effort 96).
- The human's own words in the saved instructions are never replaced or repeated.
- No shared file names a model; only what is printed on this machine does.
- A part with nothing in the settings is left out, and with no roster the `Start:` line is as it was.

# Checks
- [ ] `aep project` gives each kind of thread its model and level, as `aep route` picks them from the roster, with only models a Claude thread can run; a changed roster changes the text, and no roster leaves it out.
- [ ] It gives the dated preferences of the home, the team and the person for this project, later ones last, and stays within what Claude takes.
- [ ] It lists the repository's own guides with when each applies, and explains how work goes from a request to a merge.
- [ ] It says who does the work, where the conversation gets its facts, and which questions are the human's, by the protocol's own split, without ordering how threads are run.
- [ ] A thread that stops in a project whose saved list is not the settings' hands over that part alone, once; the same list, or instructions in the human's own words, hands over nothing.
- [ ] Instructions saved by 5.10, with none of the parts in them, are given them once, and never again where the human leaves one out.
- [ ] A `Start:` line names the model and level `aep route` picks for that effort.
- [ ] The Claude projects page, `specs.md`, the README and the changelog say it; the whole suite passes and `aep check` has no failure.

# Out of scope
Changing a thread's model once it runs. Cloud threads. Other apps, where AEP starts the thread or prints its call already.

# Decisions
- **Filled in here, then saved.** Claude resolves no placeholder, so `aep project` does, and the Stop hook that already renews the list of skills compares each filled-in part too. No timer, and nothing is spent while nothing changed.
- **Preferences stand in the text; what changes daily is asked for.** A preference is read at every decision and changes seldom; open work is stale within the hour, so a thread's catch-up gives it when it is needed.
- **The guides are listed, not copied.** A name and when it applies is what one needs to ask for a page or to point a thread at it; their text would cost every thread what it reads anyway.
- **A lasting wish is written in the folder by a thread, not in the project's memory.** Every thread and app reads it there, and it comes back into the instructions by the same road.
- **The words quoted after a preference are left out.** They are evidence of who said it, and cost every thread tokens.
- **A part somebody took out is offered once.** Leaving it out is an answer.
- **The text speaks of "the project's conversation", not "you".** Claude gives it to every thread too, and one told to do no work would do none.
