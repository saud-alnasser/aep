---
status: implemented
title: A Claude project knows your settings
effort: medium
merge: auto              # the human's answer on 2026-12-23, written by a hook
bypass: allowed          # the human's answer on 2026-12-23, written by a hook
product: effort          # the human's answer on 2026-12-23, written by a hook
allow: []                # the human's answer on 2026-12-23, written by a hook
time: "1h (one placeholder, one comparison and the start line, with tests in a section that exists; a review round and a release build after), then 3h (the human widened it in talk, from a roster line to the conversation's own cards)"
reviewed: 283e02303351cc90c09f22d1e05fad07f00b03ad
rounds: 2
review: "2 rounds, 8 Important and 9 Nit; all fixed but one Nit in part: a digest still flattens nested lists"
build: 2
took: 1h 43m
---

# Outcome
A Claude project's conversation has an AEP of its own, though it cannot read its owner's computer: instructions that are its
`AGENTS.md`, and cards AEP writes from the real files, one for each project, a set for each release of AEP, and one for the
owner's settings and roster. Each has a stamp, and a thread sends the new one as soon as a file behind it changed. They inform it and leave how it
orchestrates to it. A vision's `Start:` line names the one effort's own model and level.

# Context
The human, 2026-12-23, in the Claude project: "there's a settings of aep that i have like a
roaster we need a way that in the instructions as {{}} it gives you the way and models to use
that are dynamic to my global settings"; "maybe the instructions need to tell you just orchstrate
and manage never do the work ?"; "tell you in project instructions that you read the facts a
thread how you acomdate to the projects perfercnes"; and, asked by it whether two problems should
become issues: "that is managed by aep and threads you cannot be well versed, that what makes you
ask things you don't know"; "the goal is to make you understand aep projects perfrances roaster
like you are seeing aep but it don'st get in your way of orchstration"; of a filled-in copy of all of it: "read aep from my github you can see what you
are missing so you know why i think that cannot be resolved like that"; and of reading it there: "that's good so you read
each repos aep from url and have things that needed from local in instructions as {{}}", "follow the agents.md but not
affectied by it". For 5.10.1, beside another effort's fixes. Read 2026-12-23,
https://code.claude.com/docs/en/claude-projects.md: instructions reach the conversation and each
new thread, up to 16,000 characters; the page names no variable, import or sync from a file. Then, the same day:
"find a better way efficent and clever and easy and persistant and consisnant"; "the card needs to be very through and
the instructions of the project needs to be {{}}"; "so why cards not become your way aep for you not for threads"; "and instruction act like your agnets.md
for you"; "aep needs to be mechancile update your cards so don't get stale if someting changes local"; "your own aep special
for you that don't get in your best stringth as orchtraor"; of catch-up, explain and show, that the conversation should "use
it"; of projects on two releases, "guide guides towards cards of aep that have same v"; and "make cards template and instructions all pre-made and
templates ready to use in this version".

# Constraints
- Cards and instructions inform; a line that tells the conversation how to do its own work does not belong, except on handling the cards.
- The human's own words in the saved instructions are never replaced or repeated.
- No shared file names a model; only what is printed on this machine does.
- A card reports a permission and never is one.
- One person's own files (`.local`) are on no card, save their dated preferences for that project and their usual answer.

# Checks
- [x] `aep project` prints the conversation's `AGENTS.md`: what the project is, how work goes, who does what, and how it uses, asks for and cleans up cards, in under 5,000 characters and with no order on how threads are run: 4,027 characters with this repository's text; section `projects` counts them and refuses words of command
- [x] A project's card has its release, what new efforts may do, how work lands, its own preferences, `AGENTS.md` and `product.md` whole, what each rule and context demands and how each reference opens, within 40,000 characters, and nobody's own file: section `projects`: with 240 references and a long `AGENTS.md` it stays within 40,000 and says what was shortened; a `.local` page is on none
- [x] The guide and the skills card carry the release in their names and take AEP's own pages word for word; the settings card gives each kind of thread the model and level `aep route` picks, and the dated preferences: section `projects` compares AEP's pages line by line, the README's three ways in, and each role with `aep route`
- [x] A project's thread gives AEP's reports in Markdown with no page, and the cards tell how threads are named and that questions come through the conversation: section `projects`: a project's thread gets the Markdown, any other session its page; the names and the questions stand in the guide
- [x] The same files give the same stamps, and only the card whose content changed gets another: section `projects`: also from a worktree with another AEP, through a linked `.aep/`, and where a setting on no card changed
- [x] At the end of any turn, a thread sends exactly the cards the conversation lacks or has old, once, also after a setting changed by hand, from a second project's folder, and after an upgrade: section `projects`, through the hook itself: old, lost, none named, put back, upgraded, a second folder; 200,000 random runs by the reviewer found no repeat; three cards arrived in a project byte for byte
- [x] Instructions from before the cards are offered the new ones once, with the human's words left alone: section `projects`: offered once, however long ago, without the human's words
- [x] A `Start:` line names the model and level `aep route` picks for that effort: section `projects`
- [x] The Claude projects page, `specs.md`, the README and the changelog say it; the whole suite passes and `aep check` has no failure: the whole suite, 4,645 of 4,645: two runs, each failure of wording in a page fixed and its section run again; `aep check` 105 artifacts, 0 failures

# Out of scope
Changing a thread's model once it runs. Cloud threads. Other apps, where AEP starts the thread or prints its call already.

# Decisions
- **Cards, not a copy in the instructions, links or a mirror.** Built and turned down in turn: AEP explained in the instructions (always loaded, and it drifts), links to the pages on GitHub (private repositories cannot be read), and a private published copy of every project (the human: too much, and nothing they want to approve).
- **The cards are the conversation's own AEP.** An entry point, an index in its memory, and a page opened when it applies, as AEP works for an agent in the folder.
- **A stamp named at the start, compared at the end of each turn.** A thread cannot see the project's memory, so what the conversation names is the only thing a script can compare. The end of a turn is the one moment every thread has; one at the start would only move the message earlier, since a thread reads the real files itself.
- **Cards go as files.** Retyping a long page costs usage and can change a word. The trial arrived byte for byte.
- **One guide for each release.** The newest for all was built first; a thread of an older project would have been answered by another process. The conversation removes a release's cards when no project's card names it.
- **Settings on a card of their own, stamped by the roster and the preferences.** Two releases word it differently, and would otherwise replace each other's without end.
- **The main checkout's scripts make a project's cards,** whichever worktree asks. Two copies of AEP on one project replaced each other's at every turn, as the review found. So an upgrade's cards come once it has merged.
- **A project's thread reports in Markdown, and the conversation draws.** The human: "make when we use claude projects theads use the md fallbacks and you use the eplain based on it". A drawing made in a thread would be written out again to be shown in the chat.
- **Questions reach the human through the conversation.** The human: "I don't want to talk to any thread, just you." A thread's question stands in its report. A grant is still asked in the thread, since only their own click there is one; a card of the conversation's for it is for a later release.
- **AEP's thread names as they are,** with no project before them: the human turned that down.
- **Rules by what they demand.** Whole pages were tried and read by the conversation as its user: most was for the agent that builds. A page's shape tells the two apart: how a section opens, its tables and its points stay; the reasons and the code are left on the page.
- **A permission for the whole project is the usual answer AEP has** (`aep grants --new-efforts`), told on the card. No new kind, and none for one app alone: what may merge is about the repository, not about where the work was started.
- **No check of what a card says of who may read the repository but once a week**, since it asks GitHub; what was told last stands when offline.
- **The words quoted after a preference are left out.** They are evidence of who said it.
- **The text speaks of "the project's conversation", not "you".** Claude gives it to every thread too, and one told to do no work would do none.
