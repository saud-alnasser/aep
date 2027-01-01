# AEP 6: specification

What AEP 6 does, one paragraph for each part, and how sure it is. The files here carry it out.
Where the two disagree, a person decides which one is wrong. A change to one changes the other.

**What it is.** Written pages that Claude Code loads by itself, and a few small programs that
do what a page can't: bring the pages back, hold what can't be taken back, and move files. It
never tells an agent how to think. The simplest thing that works is kept. What only Claude Code understands stands in `claude/`:
the hooks, the agents and the page for its chats. `pages/`, `forms/` and `lib/` stand beside it for any tool, except the programs that the hooks
call, which read Claude Code's records and stay in `lib/` with what they share. *With another tool nothing was tried.*

**The core** (`pages/aep.md`) is in view from the first word of each chat and helper, and
again after a chat is shortened. It says what waits for a yes, what a job is, when work is
finished and where to look. It holds the list of all pages by their moment; `tools/index.mjs`
writes that list. *Tried in small, long and real jobs.*

**What waits for a yes** is what can't be undone, money, someone else's project, keys and
access. Only the person's own message is a yes: for one act, in one version, once. *Tried.*

**The walls** (`claude/hooks/wall.mjs`, `lib/`) read each command before it runs and hold what the
paragraph above names. They see the command and not what a script does inside. The question names everything that would be lost, and a plain
sentence stands before it. What lies in an agent's own places, `scratch`, `worktrees` and `~/.aep/held`, is its to clear and no
question (`lib/places.mjs`): unsaved work in a work folder it saves first. An original from elsewhere is held when it would be moved in, except under
`held/theirs-…`, and what stands there goes back and is never cleared. *Tried against a
table of commands and in jobs; the gaps are named in the README above this folder.*

**A job** has a page of its own when it is more than a small fix (`forms/job.md`). It comes back
after a shortened chat. It lists the person's wishes, so that nothing is lost
without a decision. *Tried in a long job, shortened three times.* Its goal is the outcome in the person's own sense, with
their number, and a few lines that are true or false only where a guess would miss it; its limits hold what must stay; its proof
begins with the whole, used once. *This form is judgement: no study has tested it.*

**The finish line** (`pages/work/finish-line.md`, `forms/finish.md`, `forms/features.md`). A product, or work of several jobs, has one page for
the iteration now, one for each feature it has (`.aep/features/<area>/`), and one for the iterations that were accepted. A feature that is taken out loses its
page in the same change; one moved to another area is not lost. The folder is the area; a page right in `features/` may still name it in a line, `area:`. No list is kept: the start of a chat counts the features by area, and the program lists them. With the check,
before a merge, it says which one would be lost without a word. What is written down never points to code: agents find that themselves. An iteration becomes a version of the product, whose number it names. The person agrees to the lines; a wish in between goes to the next iteration; done is
done, and is changed on purpose, was / is. What a person didn't name and would expect is added and said; what is large or costs something is
asked. Before an iteration closes, the product is held against the lists. Each line stands in one file at a time. `lib/finish.mjs` counts;
a tick without a proof, or whose test is gone, is "not known". It doesn't run the tests, and the look at the product can't see how
something behaves inside a page or a command that is listed. Others who change the project without AEP write nothing: their
changes are laid against the lists (`pages/work/with-others.md`). A project on its way is brought there by `pages/work/half-built.md`.
*Tried against 6.2 on ten invented products, one to three runs each, the person played by another model. It agreed the lines first,
kept what wasn't agreed out of the iteration, said truthfully how far things were and asked before it called one accepted. Hidden and lost
features, teams and a list of sixteen wishes 6.2 handled too. A small fix costs the same, larger work about a fifth to a half more, a
rough idea up to twice as much, for more of it built. A page for each feature was tried in three more: one changed and one removed, one lost and one hidden,
and an old spec taken apart; all kept right. Not tried: real people, a product over months, and moving open issues and pull requests.*

**The Board** (`board.mjs`, `lib/board.mjs`, the page in `lib/board/`, `claude/hooks/note.mjs`). One page for each project, on `127.0.0.1` only, read from
the finish line, the jobs' pages, Git's own files, the last checks and the chats' records; no model takes part, and it writes nothing into the
project. Two things stand in no file, which chats are open and which helpers began and ended, so a hook notes a line for each under
`~/.aep/state/board/`, only in a project that Git knows, and after Claude has gone on. It looks 2.5 times a second while a page is open, a little
less often after a minute without a change, not at all with no page open, and ends 10 minutes after the last one closed.

- What is done and which iteration is the current one come from main, also from what was fetched and isn't pulled yet. A line ticked only
  in a work folder is being checked. Every folder on Git's record counts, whoever made it; a job is one card, told by the page in its own folder.
- What isn't surely known is left out: no number and no state is guessed. What an agent does at the moment is the last tool in its record. Who
  says it is busy and wrote nothing for half an hour is not shown at work.
- A press on a card opens its thread. Its round button opens what it wants looked at, in a pane beside it: pictures, films, texts, the app, or a
  question with its options. What the person answers is saved in their browser and goes to the chat once, as one message, when the last is
  answered or the pane closes. An answer belongs to the question it was given to: where the card asks something else by then, or is gone, it is
  shown beside it, and only they drop it. Where the page can't reach the chat the message is copied, and they paste it. It never counts as a permission, and
  a permission is given in the thread alone.
- It opens only web addresses and files inside the project, never through its own address. It runs one command, the app's (`lib/app.mjs`): only in
  the exact form ``- try: <address on this computer> with `<command>` `` as committed in main, with main checked out, in the person's own project.
  The first press shows the command and its folder, and nothing starts before "Start it"; a changed command is asked again. What answers already
  is only opened. The app ends with the board and all it began, by its own process id; if the board itself is killed, the app may stay.
- GitHub is asked only for how the pull requests on the board stand, with the person's own `gh`, and only while a page is open.
- **In Claude** (`lib/feed.mjs`, `lib/pages.mjs`, `lib/board/away.js`, `join.js`) the same page is an artifact: one for all projects, and a small one in
  each Claude project that shows its own, since a page can't tell where it was opened. A chat of the app puts each up once, empty, without a question,
  and a release refreshes it at the same address. Data goes out only after the person allowed the reader on their computer, and nothing private.
  What has no data yet says in one line what is missing. A reader that stopped lets its board grow old, never look busy.
  *Tried with invented data: sending live, a second computer and the cloud not.*
- **A project without AEP** has the same pages in `~/.aep/outside/`, read by the same programs, and its board from there. Nothing goes into it.
  *Tried once, on an invented project with rules of its own: branches, commits and text came in its form, and nothing of AEP.*

**Tests.** A new one was seen failing. An old one's expectation changes only when the person's words changed it or it was wrong,
and the person hears what it was and is. `second-reader` asks for the words behind each such change. *Tried on three small invented projects against 6.1: the person heard of
more changed tests; neither version broke anything, so whether it breaks less is open.*

**A work folder of its own** and a branch for each change to a project's files, a small one too,
so that two chats never collide. *Not yet tried for small changes.*

**Merging.** Each change says its risk. A project of the person's that nobody uses takes every
change that passed its check, except one that can't be undone or costs money. One that is live or
used takes them up to its `auto-merge`, and `risk-reader` says the risk before a change goes in by itself.
Someone else's project gets nothing without the person's yes; after that its own `auto-merge`
decides, where it uses AEP. A project names its check once (`check:` in `project.md`, as it stands in main);
`lib/check.mjs` keeps its result for exactly those files, and a merge or a push to main waits until it passed.
What GitHub ran and failed holds too, what it never began does not. A pull request whose own commit passed goes in
also where main has moved on since; only GitHub can require more. *The rule was tried in small jobs, the reader on two invented changes.*

**Readers.** `second-reader` looks once at every change that isn't small: goal, limits, proof, what breaks, how it fits the project, and what came in that
nobody asked for and nobody said, which the maker then writes down as added; `rules-reader` always at work for
someone else's project. *The first was tried, also with two things nobody had asked for: it named both. The second not in this form.*

**Wishes, principles, goals and notes.** Wishes hold everywhere, rules in one project. Principles
decide where no rule does, the project's own before the general ones. Goals say how one sees that a project goes well; they guide and are
never a score. A note holds one fact, with its source, its date and its moment. *Wishes were tried,
principles and goals not yet.*

**A project's stage and format.** `.aep/` is optional. `project.md` says how far along a project
is, who uses it, and in which format its files are written. *Moving over was tried.*

**Pages by their moment:** kinds of work, security, stage and ways of working. Each says how sure
it is, where that isn't plain. *Whether an agent opens the right one was tried on the list alone.*

**The private page** (`lib/shelf.mjs`) gives chats and cloud threads copies of the real files. Only
the computer writes them; chats add wishes to a waiting list. A page that someone else changed is put
up anew. *Tried with invented notes.*

**Disk** (`lib/leftovers.mjs`, `claude/hooks/start.mjs`). The program names what in a
finished job's work folder is nowhere else, and removes nothing. The agent then lets Git remove
the folder, never forced. The start of a chat says when space is short. *Tried on Windows.*

**The lock on GitHub** (`lib/lock.mjs`) sets GitHub's own rules on a project after a yes. *Tried
against a stand-in for GitHub only.*

**Setup** (`setup.mjs`) puts AEP in, takes it out, moves a project from version 5 and back. A move also switches
version 5's plugin off, in that project's settings alone, and the way back switches it as it was. It
changes nothing else that it didn't make, and running it twice changes nothing more. After a file moved, a chat that is open still finds its hooks at the
old place. *Tried.* `v6/` holds two lines for a computer with 6.3.0 or older: where that looks for news, and the line it tells people to run.

**Agents on one computer** take turns with heavy builds and tests, across all chats; their changes go on side by side. No program
holds that.

**Checked by** `node --test "tests/*.test.mjs"`. A new claim that a program can check comes with its test.
