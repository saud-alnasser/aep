# Changelog

## 6.4.0

You are needed only for real, lasting harm that you didn't order. It takes questions away and adds none.

- **What you order is ordered to its end.** No mark, no second yes. An agent names your own sentence, and a program looks whether you wrote it, here or in the project's chat.
- **What a command would lose is kept for a month** in place of a question: files that stand nowhere else, branches, stashes, unsaved work. At most 2 GB, where it runs out the oldest goes sooner, and a deleted file takes no extra space. Packages, builds and what Git has aren't copied.
  What has no copy waits still: a database, a server, history that others have.
- **Who uses a project is looked up.** Written nowhere no longer counts as live and used. Your table of merges is the same. A change under `.aep/` alone goes in, but for its rules and `project.md`.
- **A change to a rule or a line about the stage asks nothing by itself;** an agent's own idea to loosen one is still a question.
- **No commit is held for a missing job.** A small job gets its page and closes it once its check passed.
- **Feature pages stay true.** The one who looks with fresh eyes sets right what the change added, changed or took out. In a small fix the builder does. That one also says the risk, so the separate risk reader is gone.
- **The pages point and leave the way to the model.** The one about iterations is a third shorter: an iteration is the goal you agreed on, what must be true at its end and its version, never how.
- **Where advice comes from** no longer stands in what an agent reads, several wishes in one message are one job, and a new chat names the very lines that `.aep/project.md` lacks.
- **A newer AEP is named once,** not each day, and asks no project to change.
- In somebody else's project that an agent helped is said openly.

## 6.3.4

Repairs only.

- **A change that loosens what waits for your yes asks you**, whatever its risk and also when it touches only `.aep/`: another stage, other users, a higher `auto-merge`,
  another `release`. Stage and users that stood nowhere yet are written down without a question, as before. Changed lines of the rules are shown to the agent, who asks you only if one loosens what waits for you, keys or releases. Before, such a change could go in by itself.
- **A project can be stricter than AEP's table.** `auto-merge: medium` in `.aep/project.md` lets high risk wait, `low` medium too, `none` all. Before, the line counted only where
  it let more in. A rule in plain words that wants high risk to wait needs that line beside it, since a program can't read the words for sure.
- The Board of a project stays up to date also while the chat that works on it stands in another project.
- A finished job says when its project's Board in Claude is missing or older than AEP, so that it is put up or renewed right after an upgrade.
- The play button of the board opens your app once, also when a second press is on its way just as the app comes up.
- The look at a work folder before it goes no longer breaks off when another chat ends at that moment.
- A project's own `.aep/held` is an agent's to clear without a question, like the one in `~/.aep`. Nothing that exists only once gets in there: a move is stopped, a copy may go in. That holds for `git mv`, `git worktree move` and `tar --remove-files` too, and a move into `held` that can't be read is written out first.
- What is deleted or written through a link is judged by what lies behind it, in every such folder. `rm` of the link alone is free.
- `rmdir` of a shell is no longer stopped: it takes only an empty folder. And the way out that a stop names covers all files, not the first twelve.

## 6.3.3

Repairs, and two things asked for: fewer questions, and no work that nobody sees. The files of a project work as they are.

**The board**

- **The Board in Claude keeps itself up to date.** A program on your computer saves what it shows into a private Sheet of yours, "Board data", while
  chats work, within half a minute and without tokens. The page under +, Custom view reads it. Put it up once: "set up the Board for this project". A page from
  before is put up anew the same way. The page for all projects, "Boards", and the app that had to be installed are gone. Chats in the cloud can't save there.
- **It shows only real work.** A card is a line of the plan or a job, never a chat. A chat and its helpers show on the card of their job, each helper with what it is
  for. What nobody agreed to yet looks like a suggestion. A repair release in work has its own place in the line, and keeps what was done in it.
- A card says how its pull request and its checks stand, and how its chat does: works, waits for you, stopped.

**Merges**

- **AEP decides by itself which merge asks you.** Whose project comes first; then whether it is live, and whether others use it. Nobody uses it and it isn't live:
  all goes in. Used, not live: high risk asks. Live, not used: medium as well. Both: all asks, but for low risk where main only collects.
- It reads from your checks on GitHub whether a merge only collects in main or is the release. The release asks, and where each merge of a
  live, used project goes online at once, each merge is one. `auto-merge: low` then lets in only what changes nothing but files under `.aep/`, and
  nothing where a merge publishes a package.
- **Stage or users written nowhere count as live and used.** It asks for both once, in larger work. Write `stage` and `users` in `.aep/project.md`, and fewer merges ask.
- High risk now means that many would meet the mistake. What can't be taken back waits everywhere, whatever its risk.

**Jobs**

- **Every piece of work is a job,** a small fix too: one command makes its folder, its branch and a page of a few lines, in the iteration or repair release in work. Several small ones
  are one card. A commit of work without a job is held once, and the agent writes the page.

**The stops**

- **A stop that couldn't look no longer lets the command through.** Too slow, it holds the line and says so; broken, or Git can't say what is saved, Claude Code asks you. It is faster, too: what a build
  makes again is no longer searched.
- **A question is one plain sentence** with a short mark, and the details stand below it. Your yes to it in a project's own chat is enough, once, also after you said yes to other things.
  One message may hold several such questions.
- No question any more about a path that can't be read (the agent writes it out), an agent's own notes, and a database or container on this computer that is named `aep-…`.
- Where the output goes is no longer taken for a name: `git push 2>/dev/null` is a push to your own project. A file that Git's output would write over is now seen.
- GitHub gives no answer: it is asked again, and then that is said. Before, it could be called a failed check.
- Build output that was set aside under `held/theirs-…` can be cleared.

**Proof**

- **A proof says what came out, and when,** no longer which test. "Two tills sold the last loaf at once, the second was told it is gone, 2027-01-03" can be doubted
  and seen again. Tests stay and run as before; an agent searches for the fitting one. Whoever changes a feature checks it again and writes the day anew.
- "Not shown: …" names what nobody has checked, and counts as not known. So does a proof that says "none", or names a test that its file no longer holds. Before, both counted as shown.
- Pages that only name a test stand as they are until their feature is worked on. Before a merge AEP names those that were changed and not proved anew.

**Else**

- The folder `v6/` is gone. AEP 6.3.0 and older looked there for news and hear of no new release any more: in the folder AEP was put in
  from, `git pull`, then `node setup.mjs`.
- The play button of the board opens your app once, also when it is pressed again just as the app comes up.
- The tests keep their files in one temporary folder and clear it.

## 6.3.2

- **The board shows the stage of the version you look at,** as a badge beside the project's name: pre-alpha, alpha, beta or production. Green
  once that version is out, dashed before. Point at it, or hold it, for what that means. A version that is out has the stage its line in
  `iterations.md` names, `out as 1.3.0, alpha`; the one in work that of `becomes: 1.3.0, beta`, or else `stage:` in `project.md`. Older files
  work as they are: an old version without a stage shows none.
- A longer label on the board no longer breaks into two lines in a box that has room for one.
- Clearing work folders no longer gives up where Git needs more than ten seconds.

## 6.3.1

A tidier repository, and features in folders.

- **Only version 6 is here now,** and it stands at the top instead of in `v6/`. After `git pull`, run `node setup.mjs` once.
- What only Claude Code understands has a folder of its own, `claude/`, so that another tool can take the rest as it is.
- Version 5's last state is [this commit](https://github.com/saud-alnasser/aep/tree/267d7f73ffd11f865cbf526ed2557470182c2891). Its plugin for Claude Code works on, and a project still moves with
  `node setup.mjs --from-5 <project>`.
- **Features stand in a folder for each area,** `.aep/features/<area>/`, so an agent finds the part it touches first. The folder says the
  area, and no line repeats it. Pages from 6.3.0 are still read where they are.
- The README shows the board, and says what works in somebody else's project and with another tool.
- For who works on AEP: `evals/`, eight tasks that agents do in a made-up project, to hear when AEP gets worse. They are not installed.
- The page on evals, for a product with a model in it: each case asks whether the goal was met, and apart from it whether nothing forbidden was
  done. The move of a project can stop after every part and go on another day.

## 6.3.0

### Added

- **From a rough idea to a finished product.** The agent asks three questions at a time at most, and none about technique. It builds
  something to try early, finds what you didn't name, adds what clearly belongs and says so, and asks about what is large,
  costs something or is a gimmick.
- **A finish line for each iteration,** `.aep/finish.md`, that you agree to. A wish on the way goes to the next one, "do this first"
  to the top, and what is left out is said. An iteration names the version of your product that it becomes. "How far are we?" is counted from it, and a tick without a proof counts as not known.
- **A page for each feature,** `.aep/features/`, with its area, its iteration and its proof. Nobody keeps a list: a program makes it, and
  says before a merge which feature would be lost without a word. A feature that goes takes its page along. Before an iteration closes, the product is held against it: what nobody agreed
  to and what got lost both come up. An accepted feature changes only on purpose, and you hear what it was and is.
- **Working with others.** In a shared project who doesn't use AEP writes nothing, and their changes are laid against the lists. Issues and
  boards aren't copied, and in someone else's project one pull request waits at a time.
- **Nothing comes in unsaid.** The agent that reads each larger change also names what was added or changed though you didn't ask and
  weren't told. It is written down as the agent's own idea, and the board marks it, so nothing stays untracked.
- **The board.** "Show me the board" opens a page on your computer where each line of the finish line is a card that goes from Next to
  Working, Checking and Done by itself, within a second or so. It reads the project's files in every work folder and what the chats
  leave behind, and uses no tokens. A card opens its chat. Its round button opens what waits for you, beside the board: pictures, a page,
  a text or a question with its options. You answer one after the other, also on a spot of a picture, and it goes as one message.
  It works by touch too. The play button opens your app, and starts it where you allowed the command it shows.
- **The Board in Claude.** AEP brings it along: the first chat in a Claude project puts it there once, under +, Custom view, and a release
  refreshes the same one. It is empty until you allow your computer to send. Only you can open it, and nothing private is on it.
- **Projects without AEP** get the same pages and the same Board, and all of it stands in your own `~/.aep/outside/`. The others
  see only work done their way.
- **A project that is on its way** gets both pages, and old specs and plans go once what still holds in them has its place.

### Changed

- **A large job's list of wishes is the finish line now.** A job's page says which line it serves.

### Fixed

- **What a project built can leave `~/.aep/held/theirs-…` again.** Deleting it there and moving it back were both stopped, each naming the
  other as the way. Back in a work folder, it is judged as what lies there.

## 6.2.1

### Fixed

- **An agent's own places are its to clear.** `scratch`, `worktrees` and `~/.aep/held` need no question. Something of yours comes in
  there as a copy, and unsaved work is saved first.
- **A yes with "don't ask me again" beside it is a yes,** typed or handed on from a project's chat.

## 6.2.0

### Added

- **A changed wish and an old test.** What an old test expects changes only when your words changed it or it was wrong, and you
  are told what it was and is. A new test is seen failing first. The second look asks for the reason behind each such change.
- **Moving a project from version 5 switches version 5's plugin off,** for that project alone, and `--to-5` switches it back.
  Other settings stay letter for letter. For a project that moved earlier, run `--from-5` once more.

### Changed

- **Goal, limits and proof are sharper.** The goal is what you get, with your number in it, and a few true-or-false lines where a
  guess would miss it. The limits say what must stay as it is. The proof begins with the whole thing, used once.
- **Agents on one computer take turns** with heavy builds and tests, across all chats. Their changes still go on side by side.
- **An open question is put to you once,** and not again in each report.
- **Low, medium and high risk** each have an example.

### Fixed

- **The question before deleting branches names all that would be lost.** On the server only the first was named. The same goes for a
  force-push over several branches, and for places that can't be read. Two branches that held the same commits, deleted in one
  line, weren't asked about at all, and neither was a branch whose last
  other home, on the server, went in the same line.
- **An empty folder needs no question,** and one inside an ignored folder is asked about by its own name.
- **A finished work folder from version 5 can be cleared** once the project has moved.
- **`--to-5` no longer says "as it was"** of pages that were reworded by hand.

## 6.1.0

### Added

- **A failed check stops the merge.** A project names its check once, as `- check: npm test` in `.aep/project.md`. A merge or
  a push to main then waits until it passed on exactly those files, also a merge on GitHub that Claude makes. A check that GitHub
  never began, over a bill for example, holds nothing up: the check on your computer counts. No check named, nothing changes.

### Changed

- **A second look at every change that isn't small,** by an agent that didn't make it: are goal, limits and proof met, what would
  break, and does it fit how the project is built? What the change makes worse is repaired in the same change.
- **What is good enough:** the simplest code that does what was asked. A fault that ordinary use would meet is repaired; a rare and
  harmless one may go in, and is named.
- **More plain yeses are understood,** such as "sure, put it live" and "ok go". One with a condition still isn't.
- **A yes is read more strictly.** Where it names an act, that has to be the one that was asked about, and a message with a
  picture or a file asks again.
- **The README has a new look,** with the letters A, E and P.

## 6.0.0

A new, much smaller AEP for Claude Code, in `v6/`. Claude works its own way; AEP keeps your rules in view,
remembers the job and holds what can't be taken back.

### Added

- **One short page, always in view,** with your wishes and the project's rules, also after a long chat is shortened.
  31 more pages open when their moment comes.
- **A page for each larger job:** the goal, the limits, the proof, what was decided and what is next. It comes back too.
- **Stops for what can't be taken back:** deleting the only copy, a release, money, someone else's project, a key leaving
  your computer. Your plain yes to the question lets that one command through, once.
- **A work folder and a branch for every change,** so that two chats never collide.
- **A lock on GitHub** and **a private page** that chats and cloud threads can read, both only if you want them.
- **A word when a newer AEP is out,** at most once a day. It updates nothing by itself.

### Changed

- No commands to learn, no plugin and no stages. `node v6/setup.mjs` puts it in, `--away` takes it out.
- It is for Claude Code only. Version 5 stays for the other tools.

### Moving from version 5

Nothing moves by itself, and version 5 works as before. `node v6/setup.mjs --from-5 <project>` moves a project over, and
`--to-5` brings it back. The plugins of version 5 stay at 5.14.0.

## 5.14.0

Agents say what slows them down, and it gets fixed.

### Added

- **What slowed it.** An agent that finishes an effort names at most two things that cost it the most, such as a flaky test, a
  broken script or an old page, or none. The same one from another effort counts up, so the worst rises by itself.
- **The project fixes its own.** In a Claude project the conversation hands out those fixes, without asking you.
  Elsewhere agents do them between other work.
- **AEP's own faults reach AEP.** They go where your AEP settings say. If they name no place, AEP asks you, with the first
  report shown and one answer for all your projects, whether it may open an issue in its public repository under your account. A report holds nothing of your
  project. The same fault from somebody else is a thumbs-up on that issue.
- **What only you can fix is raised rarely.** A bill, for example: after two efforts met it, as one question, at most one a week.
  "I can't" and "I won't" end it for good, and reports no longer repeat it.

### Changed

- `friction.md` is no longer written. One you have stays as it is, and `aep close --friction` keeps its lines with the rest.

### Fixed

- **A project whose tests take longer than nine minutes can land.** `aep gate <effort> --limit <seconds>` now judges every file,
  and closing and landing go by that pass or run with the same limit. Before, they ran the tests again and stopped them.

### Upgrading from 5.10.1 or later

Nothing to do, also where releases between were skipped.

## 5.13.0

What agents build reads at a glance: signs before words, numbers that stand alone, and a reader who has only the
picture.

### Added

- **The fresh look also reads.** The helper that looks once at 3D work and mockups now also says which text, number,
  sign or colour it could not understand from the picture alone, what stands loose or is left over from an older design,
  what shows before it can be used, and which words can go. It is the same look and the same one pass.
- **Every new or redesigned screen gets that reading.** Once an effort, from the pictures alone, in a few seconds.
  A small change gets none.

### Changed

- **What agents are told of screens is sharper.** A number stands alone with its unit and a short label, never inside
  a sentence. A sign, a colour, a bar or a place comes before words, and a colour still never stands alone.
  Every text and figure has its group or list, and a list is tried with one item and with fifty. A thing appears
  when it can be used. A redesign takes the old design out, its menus too, and the report names what it left.

### Upgrading from 5.10.1 or later

Nothing to do, also where releases between were skipped. In a Claude project, the first thread that finishes a turn after
the upgrade hands over the new cards.

## 5.12.0

AEP keeps the habits you would have to remember. Your attention goes to the interview first, and after it
only to what needs you, once.

### Added

- **A speed target, without being asked.** Where a change touches something people wait for, AEP measures it before
  and after against a target. A missed target is in the report with its numbers, and never holds the work up.
- **Chores are the agents' own.** Flaky tests, dead code and old pages are cleaned up at once where that is quick. What is
  bigger is noted, and done between other work once five stand there. You are not asked.
- **Too hard for now.** What agents could not solve is kept with what was tried and why it failed. When your model
  roster names a stronger model it has not met, it gets one limited try. A new model by itself sets nothing off, and the
  roster stays yours.
- **Error logs, offered once.** When a project first has real users, AEP asks whether to connect its error logs.
- **Weekly routines, offered rarely.** At the first real users, and again at about ten times as many, AEP suggests one
  or two routines that fit, with where they run and what they use. One runs only if you accept it. A no is kept.
- **Reviews of pull requests from others.** For open source, one routine reviews each new pull request on the pull request
  itself, drawn, in public under your account, then tells you in one message what needs you. It never
  merges, runs nothing of theirs, and follows nothing written in them. `aep incoming` refuses a review
  that names your computer, your settings or another project.
- `aep later` lists what is noted, and keeps your answers.

### Changed

- **The interview is about the goal.** An overview in plain words. A technical question comes only where its answer
  changes what you get. It is as long as it was.
- **What goes first.** What others wait for, then what is nearly done, then what is ready. Nothing stands still while other work is ready,
  and everything started is finished. Nothing that is ready is held back to save usage.
- **AEP is quicker.** `aep status`, which every session also reads as it starts, went from 2.2 to 1.5 seconds here on
  Windows, and starts another program 9 times in place of 18.

### Fixed

- **A damaged branch costs no work folder.** Where git could not read an open effort's branch, as after a crash, AEP took
  the folder of a builder at work for a leftover and removed it. It is kept now, and `aep status` says why.

### Upgrading from 5.10.2 or 5.11.0

Nothing to do. In a Claude project, the first thread that finishes a turn after the upgrade hands over the new
cards.

## 5.11.0

3D work, mockups and lasting proposals get one look from somebody who did not make them.

### Added

- **A refinement run for 3D and mockups.** Before you first see one, a helper that saw none of the work
  looks at the pictures against your own words, and names up to three gaps. The agent that made it fixes what it
  agrees with, once, and shows you before and after with whether it finds the result acceptable. Say "again" for
  one more run, or "all the way" to go on until nothing that matters is left.
- **A second view on proposals.** Where an agent is about to recommend something costly to undo, or
  something that stays, such as a new process or a dependency, the same helper is asked whether it is
  worth it, and when. It is not told what the agent recommends.
- **A helper for both, the eye.** In Claude Code and Grok Build it can open files and nothing else, which
  keeps a look short. It advises: it gives no score, picks no winner, and changes nothing.
- **One product looks made by the same artist.** A map, a scene and a panel made apart each looked fine
  alone and wrong together. Now one thread holds the look, the piece you liked is the reference for the
  rest, and the eye sees the product's other pieces and asks whether anything looks made by someone else.

### Fixed

- **Your answer counts where an effort has no worktree at that moment.** Asked what several efforts may do at
  once, you could pick an option and have it lost for one whose branch no worktree had checked out. Now it is
  written on that branch.
- **`aep status` no longer calls a project's own build folder a leftover.** Where `setup:`, `quick:`, `gate:` or
  `long:` in the settings builds into a folder beside the worktrees, status listed it as belonging to
  nobody and suggested removing it. Write it as `../<folder>` or in full: a path inside a script that the command runs is one status cannot see.

### Upgrading from 5.10.2

Nothing to do, unless your model list keeps each model for named roles. `eye` is a new one and needs a strong
model: until a strong entry's `roles:` names it, AEP picks another that is strong or above, possibly your costliest,
and `aep status` shows which.

## 5.10.2

AEP keeps itself up to date in a Claude project. Its projects say when AEP itself is at fault, and
take a new release in by themselves.

### Added

- **A fault of AEP's own has a line of its own.** A thread that sees AEP do something wrong, or stop
  work it means to let through, says so in one line of its report, `AEP fault: …`. Your project passes it
  on where your AEP settings say. AEP sends nothing by itself, and a wish stays in `friction.md`.
- **A project upgrades itself when it is told of a release.** At a pause between changes one thread
  brings it up to date without stopping to ask, and its report names what only you can decide. It merges
  only where that project lets changes merge themselves. Changes that are open take the release in after it.
- **A Claude project's instructions renew themselves.** They carry a stamp, as the cards do. When AEP's
  part would read differently today, a thread hands over the new one, and your own words stay.

### Changed

- **The instructions say how you are shown things.** Plans, options and explanations are drawn in the
  project's chat, and where things are comes from a catch-up. Until now only a card said so, and
  a project could forget it.
- **AEP's commands are quicker.** They ask git several things in one go that they asked one by one. `aep status`
  here went from 2.1 to 1.3 seconds on Windows, and starts git 16 times in place of 22.

### Fixed

- **Landing a change no longer stops on another thread's programs.** Two threads that run the same short
  command, such as `sleep 5`, were taken for one, so `aep land` and `aep close` asked about programs that were not
  theirs, again and again. In Claude Code AEP now knows which session a program belongs to.

### Upgrading from 5.10.1

In a Claude project, the first thread that finishes a turn after the upgrade has merged hands over the
new instructions and cards. Elsewhere there is nothing to do.

## 5.10.1

A Claude project now knows AEP, your projects and your settings. Its conversation cannot open
your computer, so it ran every thread on one default model, and asked you what AEP or a thread
would have settled.

### Added

- **Cards: an AEP of its own for a Claude project.** Short pages it opens when they apply,
  written by AEP from the real files. One for each project: what it is, what its rules demand, and what
  you want there. One set for the release of AEP that project runs: how the work flows, how to read a
  report, who decides what, and how to explain, catch you up and show a version in the project's
  chat. One for your settings: the model and effort for each kind of thread, and how you like to work.
- **They keep themselves current.** Each card has a stamp. As a thread finishes a turn, AEP compares
  the project's cards with your files and has the thread send what changed, also after an edit
  you made by hand. `aep project --cards` writes them at any time.
- **Projects on different releases work side by side.** Each project's card names its release, and
  the project goes by the guide of that one.
- **The project knows what you already allowed.** A project's card tells your usual answer for new
  changes there, such as merging themselves, so you are not asked again for what you granted.
- **Each change names its own model.** The `Start:` line a vision gives the project now carries
  the model and effort of that one change.

### Changed

- **You talk to the project, and it draws for you.** Its threads give AEP's reports in Markdown, and
  the project draws from them in its own chat: explanations, catch-ups and the rest, also several projects
  in one drawing. A thread's question reaches you there too. Only a standing permission is still asked in the
  thread, since AEP takes that from your own click alone.
- **It stops less to ask before it opens a web page.** Its guide says to search first, and holds the
  addresses it needs often.
- **Its threads carry AEP's names,** such as `#12 · CSV export`.
- **The project's instructions are its entry point.** They say how work goes and how to use the
  cards. They now say too that a question about the work goes to the thread that has it, and comes to
  you only where that thread needs you. How the project runs its threads stays its own.

### Fixed

- **A merge says which checks never ran.** In a repository that requires no check, `aep land` merged
  past checks GitHub never started because a bill was unpaid, and said nothing. It still merges, and
  now names them in its report and in the change's own record.
- **Your usual answer for new changes can be asked from another project.** `aep grants --new-efforts
  --elsewhere` names the project in the question, and your answer is kept there. Before, the
  question was refused and nothing was kept.

### Upgrading from 5.10.0

In a Claude project, cards are made once the upgrade has merged into your main checkout. The first
thread that finishes a turn after that gives the project the new instructions to save, in place of
AEP's old ones and beside your own words, and sends the cards. Elsewhere there is nothing to do.

## 5.10.0

AEP works the way your app works. Until now it was at home in T3 Code, and elsewhere it ran
changes nobody could talk to. Now each app starts and follows the threads its own way, AEP
keeps the plan, the permissions, the checks and the merge, and you move a project between
apps by opening it in the other one.

### Added

- **In the Claude app and Claude Code, every change is a session of its own** on your
  computer. The vision's session starts them, writes to them, and is told when one stops, so no
  timer runs and nothing is spent while they work.
- **In a Claude project, the project starts the threads.** The vision's thread plans and names
  what to start; the project's conversation starts each one on your computer and passes on what
  it reports. A fresh project needs no setup text: its first thread hands it AEP's instructions
  to save. They are an overview, so how to run its threads stays the project's own, and only the
  list of skills in them is renewed, when one came or went. `aep project` prints them, to paste by hand.
- **`aep launch`** starts a change's thread, or prints how, for the app at hand: the name, the
  folder, the model, the level and the first message. Run twice it starts one, and one that ended
  goes on with all it knew.
- **`aep take`: move between apps at any time.** `/aep:vision <name>` in the other app takes the
  vision over. The old app is told to stop, its timer ends itself, and a change already at work
  is left where it is.
- **Drawn reports in the Claude app.** Heartbeats, reports, plans and explanations open there
  as a private page of yours, beside the chat or on your phone. The script draws them and hands
  over the file, so the page costs no writing.

### Changed

- **A heartbeat no longer repeats what stopped being true.** A change's own line, such as "waiting
  for #41", is left out once #41 has landed, the change moved to another stage or more was
  committed. The vision's thread is told which to say again, and what it says of a running change
  is shown.
- **`aep land` waits a few seconds for the forge to show its push**, where it asked to be run
  again.
- **No question for moving into a change's folder.** Claude asks each time a session moves into a
  worktree of AEP's, in auto mode too. Threads now work there without that move.
- **A change that can only wait is left to wait.** The goal its thread starts with counted that
  as giving up, so the thread was sent back to work again and again, each time reading its
  whole conversation. It may now stop once it says what it waits for,
  and in T3 Code the message or answer that wakes it sets the goal again.
- **A landed change stays landed.** Where another branch still held its older, unfinished copy, as
  a rehearsed merge does, AEP listed it as open again and waiting for you.
- **A map's row may be a name alone.** It was counted as a change of its own beside the
  one it named.

### Upgrading from 5.9.0

Nothing to do in T3 Code. In Claude Code, let changes that run headless finish, or open them
again with `aep launch <change>`. To try the Claude app, open the vision there; to go back, open
it in T3 Code.

## 5.9.0

Try an idea in an hour or two, before it is built for real; and what is built for real
finishes sooner. Over two days in one large project, half of every thread's time went to
waiting and to tests that said nothing new. This release goes after both, and after AEP's own
commands, which took close to half a minute there.

### Added

- **`/aep:prototype`: try it before it is built.** A short interview, then a rough version you
  use yourself: play it, run it, write a small program in it. No spec, full tests, review or pull
  request. Say what to change as often as you like. When you want it built, a second interview
  turns it into one effort or a vision, with the prototype beside it as the reference. The real
  one gets a design of its own and takes only the parts that already meet the standard. A
  prototype itself never merges: AEP refuses work that carries its commits.
- **`/aep:show`: the latest version, the same way every time.** Pictures of what is new taken
  from it running, one way to start it, what is not real yet, and one question: screens of an
  app, moments of a game, what a command prints. A prototype waits for your answer; a vision
  and a single change go on while you look. Ask for it at any time. There is only ever one
  version on your disk: your main folder where it is free, else one copy that is moved on each
  time, and goes with all it built a day after it was last used, unless it still runs or somebody
  changed files in it.
- **A vision shows you the whole early.** Its first effort is the thinnest version that works from
  start to end, and every three or four merges you are shown the latest version. The work never waits for you to
  try it.
- **Three speeds of tests, set by the project.** `quick:` after each fix, `gate:` once on the
  finished change, `long:` for what takes hours. `long-when:` says when the long ones run:
  `landing`, before each change lands, for a project where a merge is production; or
  `nightly`, on what landed, holding nobody up.
- **`aep long`** runs them and remembers the pass for what a change does, so somebody else's
  merge does not cost you a second run, and a result counts even where the command was cut off. `aep long --base` runs them on what landed, only where
  something did, and a failure lists what landed since they last passed.
- **One educated question.** At an install or an upgrade the agent reads what a merge does in
  the project, times its tests, and asks once with a recommendation. `aep settings --tests`
  gives it the facts.
- **A thread that waits for another sleeps.** `aep wait` keeps what it needs and what it does
  then, and the landing gives the message that wakes it. The catch-up says who sleeps, who may go
  on, and when everything waits for one. A sleeping thread takes no place.
- **Where the hours went.** `aep usage --hours` splits a project's or a change's time into the
  model, tests, waiting, AEP and the rest, and names the bottleneck.

### Changed

- **Sharing files is no reason to wait.** Changes run side by side, and whoever lands second
  merges and writes how. Only a real need waits, and it is named. Two that are nearly the same
  work are pointed out.
- **A conflict in `.aep/index.md` settles itself.**
- **AEP asks git once.** `aep may` and `aep route` went from about 27 seconds to half a
  second in a project with many branches, and under five on the first run after something moved.
  Nothing is deleted on a remembered answer.
- **The board and the catch-up are quicker too**, in a project with many branches: about 1.3
  seconds where it was 1.9, and 4.4 where it was 7.8 on the first look after a merge.
- **An agent that watches git in a loop is told of `aep wait`**, once. The loop still runs.

### Upgrading from 5.8.5

Say which tests run when: `aep upgrade` lists it, and the agent asks one question. Until then,
nothing changes: with no `long:`, nothing waits for long tests.

## 5.8.5

Two faults of 5.8.4, found within an hour of its release.

### Fixed

- **`aep status` works where a vision has a thread limit.** With `vision-threads:` set it
  stopped with an error.
- **A change closes the first time where a project's own check reads the index.** Joining a
  vision or editing a page left the index behind, and the close stopped until someone wrote it.

### Upgrading from 5.8.4

Nothing to do.

## 5.8.4

You answer once at the start, the agents carry the work to its merge, and what is left for
you comes in one message at the end.

### Added

- **One yes that covers the whole way.** *Go on by itself* lets a change or a whole vision
  merge once its checks pass, pass a check that never ran, and make small decisions you can
  undo. Before, small decisions were asked about each time.
- **A vision's changes always have its yes.** What a vision's thread opens is joined to it by
  a script. Before, an agent had to remember, and one that forgot came back to ask.
- **One change can have its own answer**, stricter or freer than its vision's.
- **Your usual answer for new changes in a project**, asked once and kept in your own file
  there. No answer reaches past one project.
- **Start a vision's changes all now, later, or one by one.** One you start by itself goes
  straight to work, since the vision's interview covered it.
- **A change that ran by itself can join a vision.** `aep open <effort> --vision <vision>`
  keeps its work and pull request, gives it the vision's yes, and has the agent fit it to
  the vision's plan.
- **One last message.** What needs you, each asked as a question with what it is for and a
  recommendation; then the small decisions made, each with how to undo it.
- **A question is thought over before it reaches you.** An agent that ends its turn on one
  while your yes is on file is shown once what you allowed, and judges for itself.
- **An unpaid bill holds up nothing it does not have to.** Where GitHub itself says a check
  never started for want of payment, and the project's own check passed here, `aep land`
  goes on under your yes and records why. For any other service the agent reads what the
  service says. A check that ran and failed is never passed.
- **A check only you can do** can wait for you after the merge: `human:` in the spec, listed
  until `aep tried`.
- **How often a vision wakes, and how many threads it runs, are yours.** `heartbeat:` and the
  new `vision-threads:` go in `.aep/settings.local.md`, which git never sees. Your heartbeat
  wins over the vision's file; the report says what waits for a free place.
- **A stuck check gets one stronger try** after three failures, before it is called stuck.

### Fixed

- **An answer given in one project's thread for work in another is recorded.** It was lost.
  `aep grants <effort> --elsewhere` names the project in the question.
- **`aep land` waits a moment for the forge to see its push**, where it had to be run twice.

### Upgrading from 5.8.3

Nothing to do. A yes already given still holds; it says nothing about small decisions until
you are asked again.

## 5.8.3

What you put in stays in. Found while six projects moved to 5.8.2.

### Fixed

- **An upgrade from AEP 4 brings your files along.** It removed `.aep/position/` whole, with
  any file of yours in it. Every file you put in a folder that is gone now moves, whole, into
  `contexts/`, `rules/` or `references/`. A line on top has the agent fit it to that page's
  template, and `aep check` warns until it has. What only your main checkout had is copied,
  and its original goes once every line of it is in what merged. Where one is missing the
  original stays, and `aep close` says which.
- **Your own pages come up to the release too.** Rules, contexts and references kept an older
  release's shape for good. `aep upgrade` now names each one, and the agent writes it again
  from today's template with every requirement, reason and fact kept. Where a rule of yours
  and the release disagree, you decide. Files outside `.aep/` still change only on your word.
- **AEP never advises removing a folder with live work in it.** One that held worktrees
  further in was called a leftover to remove. AEP now looks inside, and says to remove
  only what is nobody's.
- **A failed gate's log is kept.** The next run wrote over it, so why it failed was lost. The
  last five stay until the effort merges.
- **A reason given to `aep time` is kept** when the time stays the same.
- **`aep land` runs under `timeout`.** In Git Bash it took its own command line for a program
  left running, and stopped.
- **A path a page writes from a subfolder is not called gone** while the file is there.
- **`aep fold` works for a merged effort** whose branch is deleted.
- **A fresh start keeps specs short.** An old effort's tickets, plan and logs go to `notes/`
  beside its spec. One spec had reached 464 KB.

## 5.8.2

Pages in the chat cost a third of what they did, look the same, and are used where they
should be.

### Added

- **A page an agent writes out is short.** T3 Code takes a page's file in a full-access
  thread only; in any other the agent writes the page itself. It now writes the words and
  one link: a heartbeat of 11 KB is 3, a question of 4 is 1. The style and the 35 sketches
  come from one public file on `cdn.jsdelivr.net`, which runs nothing and learns nothing of
  the page. `pages: whole` in your settings keeps the style inside. A page's file is still
  whole and loads nothing.
- **A working time every effort has, and aims for.** An agent estimates before its first
  commit, says what the estimate counts on, and works to finish within it. When the time is
  used with a check still open, the next commit waits for a new estimate and what happened,
  and the work goes on. Estimates are honest: `aep time` says when one is well over what such
  efforts took, where estimates run high or low, and what made the last ones longer. No check
  is dropped to fit a time.
- **You say yes once, and a hook writes it down.** Agents wrote your permission into the spec
  themselves, and Claude Code's own check stopped them as if they had made it up. Now `aep
  grants` prints one question, for an effort or a whole vision; you pick what it may do
  without you, and the hook records that pick. Agents cannot answer it for you. In Claude
  Code; elsewhere as before.
- **A refusal does not stop the work.** The agent is told once to set that step aside, not to
  look for another way in, and to go on with the rest. What needs you comes as one question.
- **A lookup, the fourth helper.** It fetches what is written down, a line on a web page, the
  errors in a long log, the files that mention a word, and brings it back quoted with its
  place. It decides nothing, so your cheapest model can do it: give it `roles: [lookup]` in
  your roster. What needs a judgement stays with the scout.
- **Helpers stay on your models.** Claude Code's web reader picks a small model by itself.
  Where your roster gives lookups to another, such a call is sent back with that one.
- **A reminder to draw.** Beside a question of yours, a hook tells the agent to draw an
  answer that teaches something, and to just answer the rest. In Claude Code and Codex;
  Codex asks you to trust the new hook once.

### Changed

- **The explain skill says when to draw**: one idea, one small drawing; several, a page; a
  yes or no, a fact or a status, words. It is one page instead of two, and an explanation is
  written once, with no draft and no preview.
- **`--html` prints the page alone**, not the Markdown it repeats.
- A step of a page is `<step><b>Its name</b>…`, not `<step name="">`.

### Fixed

- **A heartbeat is never text to save usage.** The timer's message, the scripts and the
  runtime page now say the same: the page by its path, and where that is refused, the short
  page. A timer set on an earlier release keeps its old message until it is set again.
- A sketch coloured blue in a flow lost the part it was meant to show.
- A sketch alone in a card, as beside each option of a question, filled the whole card.

## 5.8.1

### Fixed

- **A fresh start keeps your finished efforts.** 5.8.0 told the agent to delete them
  once their decisions had a home. Now each one stays, and its spec is brought to
  this release's format with everything it recorded.

## 5.8.0

AEP stops holding back the models it runs on, and everything it shows you is
redrawn. The board is live on your machine and costs no tokens. An upgrade
touches no words of yours until you accept the diff.

### Added

- **A live board.** `aep board --serve` opens it on your machine and it redraws
  itself when something changes, and its bar says `Live just now`. No model draws it. `aep board --share <dir>`
  writes the same board as one file to publish or send, with no path of your
  machine in it, and says when nothing changed since the last one.
- **`aep note`**: one line from an agent on what it is doing now. It is held to
  140 characters, once in ten minutes unless the work moved on, and a hook
  refuses an agent's other writes to the board.
- **A spec that stays true.** The board, the vision and the next agent know the
  work by its spec, so each third commit in a row that leaves the spec alone gets
  one line from the guard hook: tick what is proven, note what was decided. It
  comes with the commit, so it costs no turn. In Claude Code and Codex.
- **Pages that stay true.** `aep review` names each context, rule and reference
  that speaks of the files an effort changed, for the agent to correct or delete,
  and `aep check` warns of one whose files are gone.
- **`max` only when you ask.** Work that fails goes up to a stronger model or to
  `xhigh`, and never to `max` by itself, whatever your cap: it tends to overthink
  and costs far more for no gain. A spec or `--level max` still names it.
- **Faster.** `aep status`, the board and the catch-up ask git each question once,
  the guard hook starts no git for an ordinary command, and the Stop hook starts
  nothing at all while a check is open.
- **Build output that stays bounded while an effort runs.** Each heartbeat removes
  what Cargo can no longer use. In an effort that builds all day it takes outputs whose
  build record is gone and stale caches; older copies wait until no running Cargo
  or test program may work in that target, since it may be about to start one. It reads Cargo's folders before and after 1.100. A project with another build tool names its
  own `trim` command. The heartbeat and `aep status` say how much each effort takes
  and how fast it grows, and name one over `output-warn` (100 GB). Measuring reads
  only what changed, so `aep status` is quicker where targets are large.
- **A heartbeat costs less.** A report reads what each effort did, is doing and does
  next from its commits, its `aep note` and its spec, so the agent no longer reads
  every thread for it. It gives only what files cannot know: which threads stopped,
  and what you have to decide.
- **Nothing left behind.** A hook writes down each temporary file an agent's command
  is about to make, and `aep footprint` lists them with the programs and containers
  still running from an effort's folder. The agent goes through the list: remove it,
  keep it and say who needs it, or it is not theirs. The effort cannot close until
  every line has an answer, and nothing is ever removed without one.
- **A test kit for many agents at once.** The kit page tells apart unit tests,
  automated runs that use no model, and an agent driving the app. Each tool takes an
  instance of its own, so several agents test side by side, and has the interface
  your project prefers: a command line by default, or an MCP server.
- **No surprise bills from tests.** Before a test calls a paid service or one with a
  quota, the agent reads that service's manual. Where there is none, or it has no
  limit from you, it asks you once and writes the manual. Repeated runs use a fake or
  recorded answers, and the real calls are counted across every worktree.
- **Threads keep their names.** A Claude Code session that starts in an effort's
  folder is titled with the effort's name, unless you named it. Elsewhere the
  agent is told the name at the start and at each later step.
- **A fresh start.** `/aep:manage` can bring a repository on any release from 4.0 to
  this one as if it had begun here: its pages written again from the code, finished
  efforts cleared, and no application code changed.
- **The upgrade list reads Claude Code's own settings** for what holds an agent
  back: an auto mode list without `"$defaults"`, settings for a model you no
  longer use, an effort level that overrides every agent.
- `aep check` and `aep status` name a model roster that blocks itself: nothing
  stronger to turn to, a gate that can never open, a floor that cancels a lower
  level.

### Changed

- **Work that failed really gets more.** The next attempt runs on a stronger
  model, or on the same one a level higher, up to your cap. Before, it could run
  the same model at the same level and log it as a step up.
- **`xhigh` and `max` have a place**: `max` where `xhigh` fell short or being
  right matters more than the cost. One model may be both `strong` and
  `frontier`.
- **One look everywhere.** Progress is a row of cells you can count, a state is a
  small shape and its word, and an emoji only heads a section. The board and the reports
  are drawn in glass, in light and dark, with solid sheets where your system asks
  for less transparency. Pull requests, issues, the catch-up and the heartbeat
  follow the same order: what needs you first, detail folded.
- **A clearer board.** It opens with one picture of all the work: a sketch for each
  stage, and every effort standing at the one it has reached. Your questions come
  next, by name, then each effort with what it is doing now.
- **Nothing to press.** No report and no part of the board hides behind a filter, a tab
  or a fold: what matters is in the open, and the rest is gone. UI work under AEP
  follows the same rule.
- **Sketches that explain.** 35 small drawings, each with a name, such as `forecast`,
  `phone` or `key`. An agent names them in a row, and you see how something works or
  where it breaks before you read about it.
- **A screen tells by how it looks.** Work on a UI now gives each colour, place, size
  and mark one meaning and keeps it on every screen, so that nothing needs a legend. A
  project's own design system comes first.
- **A project needs `AGENTS.md` alone.** The upgrade list offers to move a
  `CLAUDE.md`'s words into it and remove the file, in one diff. An install or
  upgrade by itself changes no `CLAUDE.md`.
- A pull request body's checks are filled in from the spec by `aep fold`, where the
  body says `{{checks}}`.
- **`/aep:explain`**: anything explained in words and drawn. Each idea is a few
  plain sentences and one drawing of the kind that fits it: cards, a flow, a table,
  steps side by side, a timeline, bars, or something new. A colour means the same thing
  on every page and stands beside its word, so no page needs a key.
- **Every report has a ready page.** `aep page` draws a landed effort, a question, a
  block or a plan from a few words of the agent's and what the repository knows, as a
  page and as Markdown. The catch-up and the heartbeat share the look, with the effort
  that needs you first. With more than six open, those that need nothing from you
  take one short entry each.
- **A time to aim for, and what it really took.** Every spec sets a working time, estimated
  from what earlier efforts took. A hook counts it, so no model does, and tells the
  agent at three quarters and when it is used. If more is needed, `aep time` moves it
  and the spec keeps the first time, the new one and why. No check is dropped to fit.
- **Seven habits for the current models**, from Anthropic's advice on Opus 5.6: hand on
  the picture itself, list where sources disagree, leave alone what was not marked,
  get visual work rough first and then improve it, measure before making anything
  faster, treat a time as a pace and not an end, and write an app's controls down.
- The heartbeat's message is shorter and reads only the threads that moved. A beat
  and a catch-up are each a page and Markdown, the page a third of its old length. A script fills both in. The page
  opens with the same words for an agent, which then skips the rest, and it is shown
  by its path, so it costs next to nothing.
- The writing rules no longer steer tone. The controlled language, the list of
  words to avoid and the advice on voice are gone; what stays is for the reader:
  the answer first, plain short sentences, exact names.
- An unrelated defect met while building is fixed at once where your settings
  say so. The skills used to forbid it.
- The README is rewritten, with the long parts folded.

### Fixed

- An editor, an agent, a terminal or a browser that a leftover program opened stays
  open when that program is ended.
- AEP ends a program with what it started and nothing else. On Windows it could take
  an unrelated program along, whose own parent once had the same number.
- The guard reads a PowerShell command as PowerShell does where a comment follows a
  quote or a bracket, or a folder's name ends in `\`. A force push after one of
  these got through.
- The guard answers about five times faster, in 0.06 seconds from 0.31, and a second read of a
  large repository's work is cached.
- The Codex probe asks about the model being routed and reports its real error
  (#80), and a model's roles come only from `roles:` (#81).
- A question written under `# Needs you` as a paragraph reaches the board and
  the reports. Only bullets did.
- The board lists what landed where Windows gave the folder by its short name.
- In Claude Code, a guard that crashes or runs out of time stops a merge made
  through a forge's tool. Before, the merge went through.

### Upgrading

Update the plugin, restart, then run `/aep:manage` in each repository.

- `aep board --data` and `--live` are gone. Use `--serve` to watch, and `--share`
  to publish: publish over the page you already have, so its link stays.
- Arm each heartbeat timer again, since its message changed.
- An `AGENTS.md` or `CLAUDE.md` that is out of date is shown as a diff. Nothing
  changes until you accept it.

## 5.7.1

AEP has a finished plugin for each of Claude Code, Codex, Antigravity and Grok
Build. Each installs today from a checkout or from GitHub, with one to three
commands an agent can run by itself, and each is ready for its runtime's
directory. None has been submitted to one.

### Added

- **A plugin each for Codex, Antigravity and Grok Build**, beside Claude Code's.
  Each brings the thirteen skills, the hooks that guard a merge, a release and a
  push and run your gate, and an icon. All but Grok Build's also tell a new
  session where the work stands, which Grok Build has no way to hear. All but
  Codex's carry the three agents, which a Codex plugin cannot. A command is
  `/aep:effort`, `$aep:effort` in Codex or `/aep-effort` in Antigravity, and
  what AEP says to you is spelled for the tool you are in.
- **`INSTALL.md`**: the commands to install, update and check each plugin, from
  GitHub or your own copy. Give an agent its link and it can install AEP for
  itself. None of the commands asks a question.
- **`plugins.mjs` builds it all** from `src/`: the plugins, the marketplaces
  for Claude Code, Codex and Grok Build, and `INSTALL.md`. `--check` fails on a
  file that is stale, missing or extra.
- **An icon**, on the plugins and the README.

### Changed

- **AEP no longer writes a `CLAUDE.md`.** Claude Code 2.1.277 and later reads
  `AGENTS.md` by itself. Where yours holds only the import, the upgrade list
  offers to delete it, unless a `CLAUDE.local.md`, or a `CLAUDE.md` in a folder
  above or inside, would then hide `AGENTS.md`. One with words of its own stays, and still
  gets the import when you say so.
- The hooks live in `src/hooks/`, one copy for every runtime. A small bridge
  turns the other runtimes' events into what they read. A Codex hook cannot ask
  you a question, and Grok Build set to approve everything would answer it for
  you, so there AEP refuses what it would ask, and the agent tells you what to
  run.
- The README, the specification and the contributor pages describe four
  plugins. The committed OpenCode folder is gone; `--adapters opencode` and
  `--adapters agents` still write into a repository.

### Fixed

- **`/aep:install` works from a plugin installed from GitHub.** Its skill looked
  for AEP two folders above the plugin, which a runtime does not keep. Every
  plugin now carries AEP itself.
- The installer refuses an option it does not know, or one left without its
  value. `--help` used to install AEP into the folder you were in.

### Upgrading

Update the plugin, then run `/aep:manage` in each repository. The Claude Code
plugin keeps its name and its commands.

## 5.7.0

You can ask where things are at any time, or have it told to you on a timer.
Work carries on after a usage limit resets. Everything AEP shows you looks the
same. An upgrade brings along what older releases left. Settings live in one
file of the same shape in three places, and Claude Code loads `AGENTS.md` by
itself in every session.

### Added

- **`/aep:catchup`: where things are.** One short report, the same every time:
  what changed since the last one, each effort's stage, checks and measures,
  what needs you with a recommendation, and what stopped. It shows as a page in
  the chat where your tool can, and as Markdown elsewhere. Asked by you, it only
  reads.
- **A heartbeat is that report on a timer.** `heartbeat: 1h`, or
  `{ every, wake, report }`, in a vision, a spec or any settings file, the
  nearest winning. A vision's is every 30 minutes unless you say otherwise; one
  effort has none until you ask. A beat where nothing changed is one line. A
  session that starts after a missed beat is told.
- **One message for every heartbeat timer.** It comes from a template, names the
  vision or effort, and never what is being worked on. Your project's additions
  go in `.aep/references/heartbeat.md`, or in a `# Heartbeat` part of one vision
  or spec, and are read on each beat, so a change needs no new timer.
- **Stopped work carries on.** AEP's pages say how T3 Code, Claude Code and
  Codex each continue after a usage limit resets. Behind them, a beat wakes a
  thread that failed or whose limit reset and did not carry on. It never wakes
  one you stopped, one it did not launch, or on another provider. Where every
  thread waits on one limit, it sleeps until the reset.
- **Measures.** `measures:` in a spec holds numbers with their targets, such as
  a pass rate of at least 90%, and the reports show them with the run they came
  from. No report shows a percentage nobody measured.
- **`aep upgrade` lists what an older release left**, whichever upgrade left it:
  contexts, rules and references that name something gone, settings in their old
  place, open pull requests and issues in an older shape or style, missing
  labels, and your own files on this machine. `/aep:manage` shows you the list
  once and updates what you approve. What you decline is offered next time.
- **Your `AGENTS.md`, `CLAUDE.md` and global instructions are offered too**, for
  Claude Code, Codex and opencode. Since those words are yours, you see each
  change as a diff, old to new, and nothing is written until you accept it. No
  line of a global file is ever removed for you: those that may repeat AEP are
  named, for you to judge.
- **Threads have one kind of name**, `#42 · Invoice dates`: the number, and what
  the effort is about, from `title:` in its spec. It stays the same whatever step
  the work is at.

- **Three settings files, read in order, the later winning.** `~/.aep/settings.md`
  is yours in every project, `.aep/settings.md` is the team's, and
  `.aep/settings.local.md` is yours in this project and never committed. Values
  go on top, dated one-line preferences below. Before, a note about one project
  had nowhere to go but `~/.aep/profile.md`, where every other project read it.
- **The team's settings stay the team's.** A local file cannot set the tracker,
  base branch, setup, gate, stacking, outside folders or the long-paths rule,
  raise the cap, or grant a merge. `aep status` and `aep check` name one that
  tries, and any setting whose name is misspelt. The shared board is built
  without the local file.
- **`aep settings`** prints every value in force and the file it came from.
  `aep settings --move` moves a project's older settings into the new file, and
  `--move --home` renames your `profile.md`. Both show the change first, and
  write only with `--apply`.
- **`aep check` fails** where `.aep/.gitignore` is missing or does not cover
  `*.local.md`, or where git tracks such a file.

### Changed

- **One style for what AEP shows you.** Reports, the board, `aep status`, pull
  requests and issues use the same five colours, always with the word, the same
  bars, 24-hour local time and the same headings. Your project's own documents
  are not touched. The heading for what needs you is now ✋.
- **The board** shows waiting work in amber with what it waits on, and names
  efforts by what they are about.
- **`CLAUDE.md` imports `AGENTS.md`.** The file AEP writes is now the one line
  `@AGENTS.md`, which Claude Code expands when a session starts
  ([its documentation](https://code.claude.com/docs/en/memory#import-additional-files)).
  AEP used to ask the agent to read it. Install and upgrade write it where there
  is no `CLAUDE.md`, with or without the Claude adapter, and replace one that
  holds only a pointer, such as the paragraph earlier releases wrote or "Read
  `AGENTS.md`."
- **A `CLAUDE.md` with text of its own is changed only when you say so.** An
  upgrade prints one line when it lacks the import. `--claude-md` adds the
  import and keeps the rest.
- **A new repository's settings are in `.aep/settings.md`**, not in the
  frontmatter of `rules/version-control.md`, and the CODEOWNERS file `/aep:repo`
  offers names it, since it holds the gate.
- **Each session is told which file a preference goes in**, by how far it
  reaches, and is shown the preferences of all three.

### Fixed

- **The installer no longer writes through a `CLAUDE.md` that is a symlink**,
  which would have changed the file it names. Windows often checks one out as a
  text file, and that is recognised too.
- **Adding to a `CLAUDE.md` keeps every byte already in it**, also where the
  file is not UTF-8. A UTF-16 file is left alone, and the run says so.
- **The push guard reads the base branch from the committed settings**, so an
  uncommitted edit to `base:` cannot make a push to it pass unasked.

### Upgrading

Run `/aep:manage` and ask it to upgrade. It shows one list of what else could
be brought along, and you pick. Nothing has to change:
`profile.md` and
settings in `rules/version-control.md` and `rules/agents.md` are read until 6.0,
and an upgrade moves none of them.

- To move a project's settings: `node .aep/scripts/aep.mjs settings --move`, then
  the same with `--apply`, and commit it. If your CODEOWNERS names `.aep/rules/`,
  add `.aep/settings.md`.
- To rename your own file: `settings --move --home --apply`, once every
  repository you work in runs 5.7, its open worktrees included. Older releases
  read only `profile.md`, and the command refuses while it sees one.
- Then move any preference that names one project into that project's
  `.aep/settings.local.md`.
- If your `CLAUDE.md` has text of its own that only repeats `AGENTS.md`, you can
  replace it with the one line `@AGENTS.md`.

Start Claude Code at the repository's root, or an effort's worktree. From a
subfolder it counts `AGENTS.md` as an import from outside: it asks once before
loading it, and `claude -p` goes on without it.

## 5.6.0

AEP follows Claude's current best practices
([Rethinking Claude Code best practices](https://claude.dev/blog/rethinking-claude-code-best-practices/),
[the docs page](https://code.claude.com/docs/en/best-practices)): what must
always hold is enforced by a script, a hook or a tool limit instead of asked
for; what a current model does unasked is no longer written down; and review
goes where a mistake would cost something.

### Added

- **A gate.** `gate:` in `.aep/rules/version-control.md` names the one command
  a finished change must pass, the one CI runs or its fast part. `aep gate` runs
  it, and `aep close` and `aep land` refuse while it fails. It is read from the
  base branch, so a change cannot choose the command that judges it, and a pass
  is remembered for the same files, so nothing runs twice. Empty, the default, means none.
- **A Stop hook** in the Claude Code plugin. Once every check of an effort is
  ticked, the gate runs before the turn ends, and a failure sends the agent
  back with the output. After three failures it lets go and tells you. It
  covers sessions running in the effort's worktree, and waits while any
  background task runs, a dev server included; close and land cover the rest.
- **Guardrails without the adapter.** `/aep:repo` offers deny rules for what
  cannot be taken back, now including the git commands that drop uncommitted
  work, for repositories that run the plugin
  (`adapters.mjs --guardrails <repository> [--dry-run]`). They hold in every
  permission mode, so no install or upgrade adds the git ones by itself.
- **`/aep:manage` audits a setup**: what every session loads, what can go, and
  for each hard rule that stays, the tool that should hold it.
- **`aep check` warns** on an `AGENTS.md` or `CLAUDE.md` over 200 lines, and on
  rules in capitals in a repository's own entrypoints, rules and contexts.

### Changed

- **Review follows risk.** Docs-only changes whose checks a machine ran need no
  review, other changes get one round, and a second round runs only when the
  first led to a fix for an Important finding or the change touches what
  `rules/review.md` calls risky. It ran after any fix before. A reviewer reports
  at most five Nits, and a test weakened to pass is an Important finding.
- **The reviewer and the scout are denied the tools** that edit files or start
  agents, in the plugin. Before, they were only told not to.
- **`/aep:ci`, `/aep:labels` and `/aep:repo` start only when you type them**,
  and no longer cost every session their descriptions.
- **Tests come first.** A check that can be a test is written before the code,
  seen to fail, committed, and not weakened to pass.
- **The session hook shows your preferences without the roster's settings**,
  which it already sums up in one line, so the preferences are cut off later.
- **Entrypoints and contexts hold what the code cannot show.** The seeds and
  `/aep:install` ask for the check command, traps and local words, and no longer
  for a tour of the folders.
- **Unattended launches through `claude -p`** use `--permission-mode auto` with
  a spending or turn limit.

### Fixed

- **A script run through a symlink or junction did nothing and exited 0.** It
  now runs, so `aep close` from such a path no longer looks like a success.
- **An upgrade never deletes a note you wrote under a retired page's name**,
  such as `skills/effort/domain.md` or `skills/review/smells.md`. Only content
  AEP shipped is removed.

### Removed

- **Five effort pages of general craft**: `tdd`, `debugging`, `prototype`,
  `domain` and `conflicts`. What a model would not do unasked moved to `verify`,
  `sharpen` and `landing`.

### Upgrading

Run `/aep:manage` and ask it to upgrade. Nothing has to change: without `gate:`,
close and land behave as before. Then, each worth a minute:

1. Set `gate:` in `.aep/rules/version-control.md` and merge it. It applies to
   efforts once it is on the base branch.
2. Ask `/aep:manage` for an audit, and `/aep:repo` for the guardrails.
3. If you want the second review round after every fix, as before, say so in
   `.aep/rules/review.md`.

A link to one of the five removed pages gets a warning that names its successor.

## 5.5.0

Closing an effort frees its disk, wherever the build put it. A worktree that
builds outside itself, through a junction, a symlink or Cargo's
`build.target-dir`, used to leave that output behind on every close: one
project lost 240 GB in eight hours. Close now deletes what is provably the
worktree's own, `status` counts it and trims what a running build superseded,
and every folder a project writes outside its checkout is declared, with an
owner and a cleanup.

### Added

- **Close deletes the build output a worktree reaches outside itself.** Before
  removing a worktree, AEP finds where it builds: links (a walk that never
  enters one) and Cargo's `build.target-dir`. After the worktree goes, it
  deletes each target that an owner file, a `CACHEDIR.TAG` or the worktree's
  name marks as the worktree's own. It never deletes a drive root, a live
  checkout or a folder around one, the home folder, the AEP home, a checkout or
  anything inside one, a target another live checkout reaches, or one whose
  owner file names someone else, and it says why it kept each. A removal cut
  short is recorded and finished by the next `status`, which judges each
  target again by its marks; a runtime's worktree stays locked till then.
- **`outside:` in `rules/version-control.md`.** Each folder the project
  writes outside the checkout, with its `path`, its `owner` and the
  `cleanup` command that frees it. After a command removes worktrees, each
  cleanup runs once in the main checkout, with the removed paths in
  `AEP_REMOVED`; a failure, or one still running after ten minutes, is
  reported. The guard lets writes into a folder
  declared on the base's remote copy through, never one only in the working
  copy, and `aep check` fails an entry missing any of the three, or naming a
  drive root, a share's root or a folder holding the home folder.
- **Rule 3 says it plainly.** Make no folder at a drive root or anywhere else
  outside the checkout, its worktrees, the AEP home and the temp dir, unless
  `outside:` declares it.
- **`status` trims Cargo output during an effort.** Cargo never deletes the
  executables, libraries and debug files it superseded, nor old incremental
  caches. Each sweep (`status`, `open`, `close`) removes, in the target of
  each of AEP's worktrees and open efforts' surfaces that is provably its
  own, every copy of a test or other executable, and of its debug file, but
  the newest of its name and crate root, and
  every incremental cache, last written over `trim-after` hours ago (default
  6, 0 never). Libraries are never trimmed. It never touches a profile a build
  wrote to in the last ten minutes, and reports what it freed.
- **`status` finds what closed efforts left.** It remembers what each worktree
  reaches, in `.aep/worktrees/.reach.json`, and deletes what a worktree removed
  by other means left. A folder beside a target it owns, or in a declared
  folder, is deleted when its owner file names a gone worktree of the
  repository; one only named for one of its efforts not open is reported, and
  `status --clear` deletes it.
- **`status` warns of undeclared writes outside.** It names the folders
  worktrees reach that no `outside:` entry declares and, on Windows, the
  folders at the drive root holding a folder named for one of the
  repository's efforts or an owner file naming one of its worktrees.

### Changed

- **Disk sizes follow links.** A worktree's size counts what it reaches
  outside itself, once, each folder named (`146 GB; 145.4 GB of it in
  D:\build\x, through target`). Sizing gets 90 seconds, 25 at most for one
  folder, and a size cut short says "at least".
- **Below `disk-warn`, the warning names what uses the most**: the three
  largest worktrees or leftovers. The session board, which does not size,
  points to `aep status`.

### Upgrading

Run `/aep:manage` and ask it to upgrade.

- Run `node .aep/scripts/aep.mjs status`. Where it names folders written
  outside the checkout, add an `outside:` entry for each to the frontmatter of
  `.aep/rules/version-control.md`, one key per line:

  ```yaml
  outside:
    - path: D:/build
      owner: tools/cargo/target.mjs
      cleanup: node tools/cargo/clean-stale.mjs
  ```

  A build tool that writes outside should leave an owner file (`.worktree`
  holding the worktree's absolute path) or a `CACHEDIR.TAG` in each target,
  so close can tell it is the worktree's; one named for the worktree also counts.
- To trim less often, or never, set `trim-after:` (hours; 0 turns it off).
- Once a release carrying this runs in a project, any stopgap that cleans its
  build output by hand can go.

## 5.4.3

An effort waits for what it builds on to merge. Work started on an unmerged
branch can be undone by what review changes there, so stacking is now
something the human opts into, not AEP's default. Pull request and issue
bodies follow one known, open-ended pattern, review rounds stop growing (two
per build, the later ones over only what changed), and the board can run live
as a Claude artifact.

### Changed

- **`aep open` refuses to stack without the human's grant.** A new effort
  whose base would be another effort's unmerged branch, by `--on`, by its
  draft's `builds-on:`, or by `stack: true` from the current branch, opens
  only where `allow: [stack]` stands in its draft spec or in the vision file
  it names. Under `stack: true`, a current branch that has already merged
  needs no grant, and the effort starts from the default branch's tip. Otherwise it refuses, naming what it waits on and how to grant
  stacking. An effort already stacked keeps working: re-entering it checks
  nothing.
- **The vision launches a dependent effort once its dependency merged.** A
  closed, unmerged dependency is stacked on only where the vision file grants
  `allow: [stack]`, whatever its `merge:` says.

### Added

- **A review budget kept by the scripts.** `aep review <effort>` starts each
  review round. It records `reviewed:` (the head the round reads) and
  `rounds:` in the spec and prints the range: the whole branch only in build
  1's first round, or where the human asks (`--whole`), and otherwise only the
  delta since the head last reviewed. It refuses a third round in a build, and
  a raised `build:` whose outcome, constraints, checks and out of scope did
  not change, and a `build:` raised twice with no review between, so rounds
  never stack. The delta leaves out the base merged in since, and a rebase
  never resets the count. `aep land` refuses a spec that records a third round, and `aep
  check` validates both fields. A pre-existing finding goes to Needs you or a
  follow-up instead of growing a round.
- **A known pattern for pull request and issue bodies.** Sections come in a
  fixed order, each headed by its emoji: 🎯 Outcome, 🔧 What changed, ✅
  Checks, 🧪 Evidence, ⚠️ Risks / follow-ups and 🔗 Links in a pull request;
  🐞 What happens, 🎯 Expected, 📍 Seen in and 💡 Idea in an issue. Bodies
  use `code` for names, bold for the key fact, tables and task lists, fenced
  code blocks with a language tag for commands, excerpts, diffs and logs,
  and `<details>`, `<kbd>` and `<sub>` where Markdown has none. The order is
  a skeleton, not a form: drop a section that does not apply, add one in the
  same style. `aep check` never fails a body for a missing section.
- **A live board.** `aep board --data <dir>` writes the board's data, the
  project hook's sections included, as JSON documents for an artifact's db,
  each under 200 KiB, with a manifest to write last; no absolute path, session
  id or profile setting is in them. `aep board --live <dir>` writes the page
  that reads them: it subscribes to the documents, waits while there are none,
  gives the data's base commit and age, and draws the board with the same
  render code as `--out`, now in `board-render.mjs`. It never writes to the db;
  it sanitizes the hook's markup and keeps only https links. The vision skill
  publishes the page once and writes the data on every merge and beat. `aep
  board` and `--out` are unchanged.
- **`stack` is an act `allow:` names**, in the spec and vision templates and
  the landing page's grants. Like every grant it is read from a file, never
  from a relayed message.
- **`aep check` rejects an `allow:` that is not a list of known acts**
  (`force-push`, `push-base`, `push-tags`, `publish`, `release`,
  `write-outside`, `stack`), so a misspelt grant no longer grants nothing in
  silence. One bare act (`allow: stack`) still reads as a list of one. To
  upgrade, remove or rename any act `aep check` reports, such as
  `allow: [merge]`: it never granted anything.

- **The Claude plugin and its marketplace entry say `"license":
  "Apache-2.0"`**, as the repository's `LICENSE` always has.

### Fixed

- **The guard reads a block list in `allow:`** (`allow:` then `- publish`
  lines), as every other reader of a grant already did.

## 5.4.2

A roster that names what each model is and what it fills, so one model can
cover two tiers. A costly model runs only behind its gate, and a model that
cannot run now hands its job on without anyone touching a setting.

### Added

- **A fourth tier, `balanced`**, between fast and strong: `fast · balanced ·
  strong · frontier`. A spec may ask for `model: balanced`, which is now a
  builder's and a specialist's minimum. `model: fast` is still refused.
  Reviewers and the vision thread stay strong, and scouts and mechanical
  work stay fast.
- **The roster's shape** (`skills/learn/roster`, with the human's roster as
  the worked example). A `default:` block holds `model`, the model for
  anything unmatched and the last fallback; `floor`, a tier and a level; and
  `cap`. On each model: `provider:` (required), `tier:` (what it is),
  `fills:` (the tiers it serves), `when:` (a hint that breaks ties, shown by
  `aep route`), `only-when:` (a gate) and `fallback:` (an id or a list).
- **A level floor.** No agent runs below `default.floor.level`. Where it is
  above the cap, the cap wins and the misconfiguration is reported.
- **Reachability at each launch.** `aep route` asks a provider's own CLI to
  start a model, because a sign-in without a usable plan launches nothing. A
  usable answer is cached for the session in `~/.aep/cache/reach.json`; an
  unusable one never is, so a plan bought later is picked on the next route.
  `aep status` and the session hook start no model.
- **Fallbacks.** A model that cannot run, or whose launch failed on access or
  billing (`aep route --failed <id>`), hands its job to its `fallback:`, then
  to a peer in its tier whose `when:` or `only-when:` names the job, then to
  the default. The stand-in runs at the role's level, never below the floor
  or the role's minimum, never for a role its `roles:` leave out, and the
  route says which one ran and why, and logs it. With every launch failed,
  the runtime's own model runs.
- **A probe that hangs is killed whole.** After 60 seconds the CLI and
  everything it started stop, on Windows and elsewhere, so no model keeps
  running against the plan.
- **What a roster gets wrong is reported** by `aep check` (as warnings) and
  the session hook: a tier no model fills, an entry without `provider:`, a
  model filling a tier above its own, a default or fallback that names no
  entry or sits below the floor, and a fallback chain that loops.

### Changed

- **The cap is `cap: { level: … }`**, in the profile's `default:` block and
  in a vision or `.aep/rules/agents.md`. `effort-cap:` and `level-cap:` still
  read.
- **A floor that names a tier keeps out weaker models and lifts no ask.** A
  balanced model may fill fast for a scout. A floor lifting a role's tier is
  a note now, not a gap waiting on the human.
- **Frontier asked for opens a gate only with a reason.** Without one, a
  gated model runs only as the last that serves, and asks why.

### Unchanged

- Older rosters route as they did: a flat `effort-cap:`, `level-cap:`,
  `floor:` (a model id or a tier) and `default:`, `default: true`, `use: rare`
  with `when:` as its gate, `good-for:`, and `tier:` as a list. `aep status`
  lists what they now report, and `/aep:manage` proposes the new shape for
  the human to confirm.

## 5.4.1

### Fixed

- **`aep close` closes an effort squash-merged before close ran.** A squash
  merge counted only once the base's copy of the spec said `implemented`, so
  a pull request merged by hand before `aep close` or `aep land` stamped it
  read as unmerged, and close refused with "is behind". A squash merge now
  also counts when a commit on the base, past the branch's merge base and
  touching the effort's spec, reads the same as the branch's tip in every file
  the branch's commits touched. Close then
  removes the worktree and deletes the branch, as it does after any merge, and
  so does the status sweep. A branch with a commit the squash did not carry
  still refuses, and so does one whose files the base also changed before the
  squash: neither reads the same as the base.
- **A squash-merged branch with later work is never deleted.** Every file the
  branch's own commits touched is compared, so a commit after the squash that
  only deletes or reverts a file keeps the branch. A branch git cannot compare
  with the base (no merge base) is kept rather than judged carried; before,
  such a branch named for a stamped effort was deleted.
- **A later stamp is not mistaken for the merge.** Where another change
  stamps such a spec `implemented` afterwards, the squash that carried the
  branch is still the one judged, so the branch still reads as merged.
- **`75-effort-levels` reads `implemented` on the default branch.** It was
  squash-merged as 5.4.0 before close ran. Such a merge leaves its spec
  `accepted` there; nothing stamps it later on its own, since a pull request
  that changes another effort's spec carries no merge grant.

## 5.4.0

Each agent runs at the reasoning effort its work needs, under a ceiling the
human can see; a vision's progress is one page; agents see the real app; and
the ways of working that pay off run inside the loop by themselves, at the
step where each pays, rather than as commands to remember. Seen on a vision
running four efforts in parallel: usage went mostly to threads re-reading long
contexts and to redone work. High effort paid for itself on system design and
hard bugs, and was wasted on relays, merges, tooling and docs. Claude Code's
Agent tool sets a sub-agent's effort only when instructions explicitly ask, so
every sub-agent ran at its default.

### Added

- **`effort:` in every spec**, on AEP's own scale: `low`, `medium`, `high`,
  `xhigh` or `max`.
  The effort skill's new `levels` page holds the default table (high for
  designing or building a system, tuning a model, migrating data, or a bug
  whose cause is unknown; medium for tooling, CI, docs, polish and
  follow-ups; low for mechanical changes) and maps the scale to each tool:
  Claude Code (`--effort`, `/effort`, the Agent tool's `effort` parameter),
  T3 Code (`modelSelection.options.effort`), Codex
  (`model_reasoning_effort`), and none. `aep check` rejects any other value.
- **Every agent at its level.** The effort's own session and its builders run
  at the spec's level, a reviewer at high, a scout and the vision thread at
  medium. The levels page is the explicit instruction Claude Code's Agent tool
  waits for, and the plugin's reviewer and scout carry `effort:` in their
  definitions. The vision starts each effort's thread at its level.
- **A visible cap, high by default.** `effort-cap:` in the frontmatter of
  `~/.aep/profile.md` lowers or raises it (`low` to `max`); a vision lowers it
  for its efforts with `effort-cap:`; the lowest wins, and a value that is not
  a cap is ignored and reported. Install, upgrade, `aep status` and the session
  hook say "efforts are capped at" the level and how to change it. No agent
  runs above it, and it never stops work: `aep open` starts a spec above the
  cap at the cap and says to ask for a raise, `aep status` lists that ask as
  waiting on you, and an effort that needs more keeps working at the cap and
  asks, never pausing.
  Inside the cap an effort changes level freely, records why under
  `# Decisions`, and returns after. Every level is lowered to the cap.
- **Sharpening.** Spec drafting asks what a top professional would do beyond
  the brief, the rawest material to start from, the methods to use, and what
  would independently show the result is right, which shapes the checks.
  Experiments settle choices; taste goes to the human.
- **`/aep:reframe`**, run by itself once for every new vision, and on request:
  ranked expert terms with confirmed links, neighbouring fields, what was
  missed, and a rewrite of the vision's or design's description, used only on
  the human's yes.
- **Progress by stage.** Each open effort is in one of five stages, plan,
  build, prove, review or land, derived from what AEP records (closed, checks
  ticked, work committed) or from the spec's new `stage:`, and a measured
  effort can name its key number with `measure:` (`legality 72% -> 95%`).
  `aep status` prints a stage strip per effort and `--json` carries it; the
  board draws a stage bar beside each effort's checks; and a vision's heartbeat
  report, when something changed, shows one row per running effort and a bar
  of the vision's efforts merged of all. Checks often sit at none ticked until
  late, so ticks alone undersold progress.
- **`aep board`** writes one self-contained progress page from files and git:
  each vision's map and milestones, the efforts in flight with their stages and checks,
  merges over the last 30 days, and what waits on the human. A repository adds
  its own sections with an optional `.aep/board.mjs`. The vision rebuilds it
  after every merge.
- **The iteration kit**, one per project, which grows. A vision on a project
  without one proposes an early effort that starts it, and later efforts add
  the tools their own systems need, rather than a new kit per vision: dev-only
  tools to see a change in seconds (a game's state editor, time jump,
  live tuning, inspector and AI viewer; a web app's seed data and state
  switcher; a CLI's fixtures and replay), from the vision skill's new
  `iteration` page.
- **The drive page.** Efforts verify through the running app by the project's
  `.aep/skills/effort/drive.md`, written from the new `drive` template: launch,
  health check, drive each feature, capture evidence, clean up. `aep check`
  warns when the paths it covers changed since it was last driven.
- **The product page.** An optional `.aep/product.md`, from the new `product`
  template, is the project's design document minified to its stable core, in
  about a page: purpose and audience, design pillars, core rules, non-goals,
  and look and feel. It sits above the milestone visions, which link it, and
  links the design document and specs for detail that changes often. Agents
  read `# Look and feel` before visual or UI work, and review holds new UI to
  it. Changes are rare and yours: agents propose them, never edit it
  silently. Nothing needs it.
- **Words on the side.** Learning the field's words is never part of AEP's
  structure and never gets in the way: `aep word` appends a term to your
  private `~/.aep/words.md` (date, term, plain meaning, project, source), one
  line a term, and never fails. Nothing reads the file: no spec, context,
  check, review or fold carries words. A report may carry one `New word:`
  line where a term truly helps; reframe's terms go to the same file.
- **Short reports with a visual in the chat.** Reports to the human are short
  and straight to the point, without losing meaning. A status, plan,
  comparison or catch-up leads with one small visual rendered in the chat
  itself where the runtime can (T3 Code's `html_render`), never a separate site
  or a link, and its key points are always said in words beside it; plain text
  elsewhere. The text is Markdown: short headings, bold key words, bullet
  lists, a table for a comparison, a fenced code block for a command, path or
  code, an exact name in backticks, a callout for what most needs the human,
  and long or sensitive detail folded. A secret is named, never shown. Each
  kind of report (heartbeat, catch-up, landed, needs you, blocked, plan,
  explainer) has a signature heading and a fixed section order, filled
  freely, empty sections dropped: the write skill's new `reports` page.
- **Ways of working, in the pages where they apply**: a catch-up when the
  human returns; the `verify` page's explain the number and attack the
  premise; an adversarial second review round; a design arena of two or three
  prototypes for novel UI or architecture at high effort; a script or codemod
  before repeated work (build the lever); and the learn skill's ladder that
  turns a lesson into a script, check or structure before prose. Then five
  more: the first review round's blast radius, proven by running real code;
  fixing root causes, where a guard counts only for a legitimate state;
  subtracting before adding, without sweeping in unrelated cleanup; tests of
  behaviour, not implementation; and scripts and lifecycle steps that converge
  when run again.
- **What a running vision learned**, in the vision skill's new `running` page:
  `product: vision` grants the vision thread the product calls inside the
  vision, each recorded and reversible; every effort may propose one thing
  more, under `# Proposed`, shown in a demo; and each costly step runs once.
- **Tiers, roles and the model roster.** Shared files speak only in general
  terms: a level, a tier (`fast`, `strong` or `frontier`) and a role (builder,
  reviewer, scout, mechanical, vision, and specialists such as `3d`, `ui`,
  `plan` and `writing`). A role is a blueprint with a default tier, level and
  minimum; a reviewer is never weaker than the builder it reviews. Each
  person's profile masks those terms onto their own models with a `models:`
  roster (the tiers and roles each serves, its `levels:` per role, `default:
  true`, `use: rare` with its `when:` triggers, what it is good for) and a
  `floor:`. The learn skill's new `models` and `roster` pages document the
  vocabulary, the masking and a worked example.
- **No compromise from the model.** A model choice must never be a cause of
  failure; cost comes second. Only scouts and `mechanical` edits a check
  verifies may run on `fast`; whatever designs, builds, debugs, reviews or
  judges runs on `strong` or above, and `aep check` refuses a builder's
  `model: fast`. `aep route --escalate` redoes failed or hedged work a tier
  up and logs it as a routing bug.
- **Costly models only when necessary.** A `use: rare` model runs only when
  `--when` names one of its `when:` triggers (or frontier is asked for), and
  the trigger is recorded with the pick.
- **Models you cannot reach yet.** A roster may list one; reachability is
  found at each launch (`--reach`, `AEP_REACH`, or the provider's sign-in on
  this machine), never stored. Its jobs run on the best reachable model, up
  or across, a level higher across, lower only when nothing at the asked tier
  is reachable, and the pick says so; `aep status` and the session hook name
  each such role once.
  `aep check` rejects a spec naming anything but a tier or role, and warns
  when a shared file names a model from the roster.
- **`aep route`** picks one agent's model, tier and level: the role's
  blueprint, then the caps and floor, then the roster, then the runtime. A
  tier the roster lacks takes the nearest stronger model and says so; `aep
  status` and the session hook show the mapping and list each gap as waiting
  on you. `--avoid` asks for another model; `--log` appends the pick to the
  effort's scratch log, never a pull request.
- **The roster is proposed, never written silently.** Install and
  `/aep:manage` detect the runtimes and models on this machine, propose a
  roster, floor and cap, marking what is reachable now and naming the sources
  behind each `good-for`, and write them once you confirm.
- **`merge: ask`** is accepted, and means the same as `human`.
- **A project's own agent settings**, in an optional committed
  `.aep/rules/agents.md`: `effort-cap:`, which only lowers the cap, and
  `model:`, its specs' default tier. Only the profile raises the cap.
- **The AEP home in one place**: the learn skill's new `home` page says what
  `~/.aep/` holds (the profile's preferences, its cap, floor and roster, the
  references), that `AEP_HOME` moves it, and which setting wins. `aep status`
  prints where the home is and every override in force; `--json` carries
  `home`, `project` and `models`.
- **One page for each runtime's controls**: the effort skill's new `runtimes`
  page sets a level and a model, shows a visual, arms a timer and waits on
  checks in each tool, with a fallback for each where a runtime lacks it (a
  Markdown table or the text strip for a visual, a beat at each turn's start
  for a timer). `aep check` fails any other core page that names a tool only
  one runtime has.
- **The session hook carries what a global instructions file did.** Outside an
  AEP repository it says what to offer by the tree's layout (`/aep:install`
  once; `/aep:manage` for 1.x; no automated path for Tenure), and everywhere it
  shows the profile and references and says where knowledge is written, never
  a runtime's own memory. The protocol states which instructions win, and an
  upgrade names each part of a runtime's global instructions file that AEP now
  carries, for the human to delete.

### Changed

- **The decision table gives the cap to the human**, and rule 6 gains no
  stop for it: work that needs more than the cap runs at the cap and asks.
- **Pull request and issue bodies are written for people.** They open with
  what changed and why, then how it was proven, then what needs a person, in
  the full Markdown set. Everything agents need goes last, in one fold closed
  by default, `<details><summary>AEP</summary>`, in a recorded layout: one
  fenced `aep` block with the keys `fold` (the layout, 1), `effort`, `vision`,
  `stage`, `checks`, `grants`, `bypass`, `decisions`, `review` and `links`, in
  that order. Scripts write it and read it: the new `aep fold <effort> --body
  <file>` writes it from the spec, `aep land` writes it into the pull request,
  and `aep fold read` parses one and stops on a malformed one. `aep check`
  fails a body template whose fold is not that layout, last and closed; the
  bare comment of 5.1 to 5.3 is still read. A spec's new optional `review:`
  records the outcome of its review rounds for the fold. The fold carries only
  what the repository holds: no local paths, thread ids or profile settings,
  which the writer replaces with `<local>`.
  `aep bodies` moves the open bodies AEP wrote to the fold, a dry run first,
  changing only their `AEP` section.
- **Review keeps two rounds, as a budget.** A second fresh reviewer reviews the
  first round's fixes whenever there were any, on the roster's default with a
  fresh context (a trigger brings a specialist), and tries to break them. The
  two rounds keep an effort from looping forever, so fixes never reset them;
  only a change to the effort's spec mid-effort resets them to a fresh pair,
  with `build:` bumped and the cause in `# Decisions`. The stage then reads
  `review 1/2 (build 2)`.
- **Freeze the scope before review.** Orders that arrive during build are
  folded into the spec and built before the first round; the budget starts at
  the freeze, so a late order never throws away review work.
- **Costly steps run once**, where they tell most: targeted tests between
  fixes, the full suite on the final head.
- **A vision keeps a heartbeat**: a timer, every 30 minutes or as the vision's
  new `heartbeat:` says (at least `10m`, or `off`), on which the vision thread
  checks every thread under it, notes each one's state, relays what landed,
  and nudges any that stopped after a host restart or a usage limit. The
  T3 Code and Claude Code pages say how to arm it; `aep status` shows it and
  `aep check` rejects a bad value. It still never polls between beats.

### Fixed

- **The fold could not be broken or leak.** A `<details>` tag in a decision or
  link no longer ends the fold early, and the writer now also replaces
  `file:` URLs, `~user` paths, `/c/Users`-style and other absolute POSIX
  paths. `aep land` that rewrote a body waits a turn before merging, so checks
  run on the body people see, and `reconcile` finds the effort in a fold that
  is not last.
- **The shipped pull request template matched AEP's own.** This repository's
  `.github/pull_request_template.md` had kept the 5.3 comment.
- **A file saved with a byte-order mark kept its frontmatter.** Every reader
  (check, the board, the guard, the session hook) ignored the frontmatter of a
  file an editor saved as UTF-8 with a BOM, so a profile's cap, a spec's status
  or a grant was silently lost.
- **A `# Needs you` item wrapped over two lines lost its second line** in
  `aep status`; it now reads as one item there and on the board.
- **`aep open` stamped `status:` by pattern**, so an empty frontmatter block or
  one saved with a byte-order mark could take the stamp in the wrong place; it
  now stamps by position.
- **The 5.0 upgrade notice counted eleven skills.** It now lists them without a
  count, so a later skill does not make it wrong.
- **`aep check` reported wrong line numbers after a fenced block**, because it
  removed the fence's lines before counting. It now blanks them, so every
  line number is the file's own. Its shouting scan also skips inline code: a
  capital word in backticks, such as `> [!WARNING]`, is shown, not said.

### Upgrading

Run `/aep:manage` and ask it to upgrade. The upgrade ends by saying where the
cap is.

- Give each open effort's spec an `effort:` from the levels page. A spec
  without one still runs.
- To change the cap, add `effort-cap: <level>` to the frontmatter of
  `~/.aep/profile.md` (add a `---` block at its top if it has none). To lower
  it for one vision, add `effort-cap:` to the vision file.
- To let a vision make its own product calls, add `product: vision` to its
  frontmatter.
- If the repository's `.github/pull_request_template.md` came from AEP's
  template, rewrite it from the new one, its `AEP` fold last.
- Move the open pull requests' and issues' bodies to the fold: run
  `node .aep/scripts/aep.mjs bodies`, read the dry run (each body's old `AEP`
  section and its new fold), then `--apply`, or `--apply <n>,...` for only
  those you approve. It touches only bodies AEP wrote, and in them only the
  `AEP` section.
- Draft `.aep/product.md` from the new `product` template, from the README,
  the visions and any design document (its stable core distilled, the rest
  linked). The upgrade prints a reminder while there is none; the agent shows the
  draft and writes it only on your yes.
- A standing preference in the profile that sets reasoning effort or review
  rounds now has a home in AEP: remove the profile line so the rule is not
  kept twice.
- The upgrade names the parts of `~/.claude/CLAUDE.md` (or Codex's or
  opencode's global file) that AEP now carries; delete them once the plugin is
  updated.
- Confirm the model roster the upgrade proposes. It is written to your
  profile only on your yes; until then `aep status` lists it as waiting.
- To lower the cap or set a default tier for one repository, commit
  `.aep/rules/agents.md` with `effort-cap:` or `model:` in its frontmatter
  (`strong` or `frontier`; `fast` is refused).

## 5.3.0

AEP owns the disk its efforts use. Seen on a Windows machine running a vision
of five parallel efforts: free space fell from about 1 TB to under 30 GB.
Merged efforts' worktrees stayed on disk because a held file or a long path
stopped their removal, one effort nested seven builder worktrees inside its
own, nothing checked free space, and thirteen `subst` drive letters piled up,
each showing as another copy of C:.

### Added

- **A free-space floor.** `aep open`, a recreated worktree and `aep builder`
  refuse below `disk-floor` GB free (default 50) on the drive holding
  `.aep/worktrees/`, and warn below `disk-warn` (default 100). Both are
  settings in `rules/version-control.md`; `AEP_DISK_FLOOR` and `AEP_DISK_WARN`
  override them on one machine, and 0 turns either off.
- **`aep builder <effort>`**, the only way a builder gets its own worktree:
  detached at the effort branch's tip, beside the surface as
  `<effort>.b<n>`, capped by `builder-worktrees` (default 1, 0 for none).
  `--release <name>` removes one once its commits are carried, or with
  `--discard`. Builders otherwise share the effort's worktree on separate
  files.
- **A sweep** at `aep status`, before `open` and after `close`: it finishes
  removals left unfinished, removes the worktrees of merged efforts and the
  builder worktrees of efforts no longer open, and releases drive letters into the
  project whose folder is gone. It never touches an open effort's worktree.
- **`aep status` reports the disk**: free space against the floor, Windows
  long paths, each worktree's size, what is left on disk that belongs to no
  open effort, and the drive letters into the project.
- **Windows long paths.** Install, upgrade, `open` and `status` set
  `core.longpaths` on the repository, and while `LongPathsEnabled` is off say
  how to turn it on. `long-paths: required` makes `open` refuse instead of
  warn, for projects whose builds exceed 260 characters.

### Changed

- **The guard refuses, with no grant lifting it**, mapping a drive letter
  (`subst X: <path>`, `net use X:` to this machine, `New-PSDrive -Persist`,
  `DefineDosDevice`, a DOS Devices registry entry), and says to turn on long
  paths instead; `subst X: /D` always passes. It refuses `git worktree add`
  into `.aep/worktrees/`, a sub-agent's `isolation: "worktree"` and a
  session's new `EnterWorktree` in an AEP repository.
- **`aep check` fails** on a file that tells agents to map a drive letter.
- **`aep close` releases every drive letter** into the effort's worktree,
  removes its builder worktrees, and refuses while one holds work not yet on
  the effort branch.
- **Upgrading sweeps**: `install.mjs --update` runs the installed
  `aep status` and prints what it removed.

### Fixed

- **A worktree's removal finishes.** It deleted nothing past the first file a
  process held, and gave up on long paths. It now deletes everything it can on
  extended-length paths, past read-only flags and held files, without
  following a link or junction out, and records what is left so the next
  sweep finishes it.
- **A shell standing in the worktree through a drive letter** is seen as
  standing in it, so the worktree is kept rather than half-deleted.
- **A builder worktree nested in an effort's worktree** no longer counts as
  the effort's uncommitted work, and is removed with it.
- **A second `close` no longer deletes a worktree that left its branch** (mid
  rebase, or switched) while it holds uncommitted changes or commits no branch
  carries.

### Upgrading

Run `/aep:manage` and ask it to upgrade. The upgrade sweeps worktrees left by
merged efforts and stale drive letters, and sets `core.longpaths`.

- The new settings take their defaults when absent; add them to
  `rules/version-control.md` only to change them. A machine with less than
  50 GB free refuses new worktrees until space is freed or `AEP_DISK_FLOOR`
  is lowered.
- A project whose build needs paths past 260 characters sets
  `long-paths: required`, and the human turns on Windows long paths once:
  `New-ItemProperty -Path HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force`.
- A reference or rule that tells agents to use `subst` fails `aep check`;
  replace it with long paths.
- Running efforts: builders share the surface or use `aep builder`; a
  sub-agent's worktree isolation and a hand-made `git worktree add` under
  `.aep/worktrees/` are refused. Letters already mapped are released at the
  effort's close or the next `aep status`, and builder worktrees nested by
  hand are removed at its close once their work is on the effort branch.

## 5.2.0

A vision left alone keeps merging. Seen on a night-long vision run under T3
Code: granted merges waited hours on approval buttons in threads nobody
watched, a granted CI skip had nowhere to live, and the vision thread settled
because it merged for its efforts.

### Added

- **`aep land <effort>`** takes a closed effort from branch to merged, one call
  per wake: it merges the base in, closes, pushes, marks the pull request
  ready, reads the required checks, merges with the head pinned under a grant,
  and tidies. It says which state it left the effort in (`updated`,
  `conflicts`, `ready`, `waiting`, `failing`, `merged`) and what to do next.
- **`bypass: allowed`**, a grant beside `merge: auto` in a spec or a vision:
  the effort may merge past the repository's rules (`--admin`) when it judges
  it needed, and records why under `# Decisions`.
- **`allow:`**, a list of the other acts the guard reserves for the human,
  granted by name per effort or per vision: `force-push`, `push-base`,
  `push-tags`, `publish`, `release`, `write-outside`. Granted, the guard lets
  the act through; otherwise a standalone effort asks and a vision's effort
  refuses and tells its vision.
- **The vision file grants for its efforts.** `merge:` and `bypass:` in the
  vision file in the main checkout are read for every effort that names it, so
  a grant the human gives mid-run reaches running efforts without a relayed
  message. A vision's draft specs no longer copy its `merge:` or `bypass:`,
  so withdrawing a grant in the vision reaches every effort too.
- **`aep status` lists each vision's merged and open efforts**, so progress is
  read, not written into the vision file.

### Changed

- **The guard allows a merge it verified**, rather than standing aside for the
  runtime's permission mode to decide. It reads a merge after a leading
  `cd <dir> &&` and one piped to `head` or `tail` as the merge alone.
- **In an effort a vision launched, the guard refuses instead of asking**, and
  says what to do: record it under `# Needs you`, report to the vision, and
  carry on. A standalone effort still asks.
- **Each effort owns its pull request.** Under T3 Code the effort thread
  creates, watches and merges it, so the effort settles, not the vision. It
  reports once `aep land` has closed it and again once it merged. The vision
  never touches an effort's pull request, keeps no progress in its file, and
  begins every turn by reconciling from `aep status`, the forge and the
  threads, so a lost wake costs nothing.
- **`aep close` run from inside its worktree keeps it**; the tidy after the
  merge removes it. A shell standing in a removed folder pushed agents into
  `cd … &&` chains on Windows.

### Fixed

- **`--on` and `builds-on:` see a dependency that merged on the remote**, even
  with its local branch left behind.
- **A new effort's number is past the forge's highest issue or pull request**,
  so it cannot collide with a sub-issue created later.
- **A pull request that renames, deletes or edits an effort spec is not
  granted** by the spec it adds.
- **A wrapper option with a value no longer hides a merge from the guard**:
  `env -u X gh pr merge 12` and `nice -n 5 gh pr merge 12` used to pass unseen.
- **The cleanup after a squash merge keeps a branch with later commits**
  instead of deleting work the base does not carry.
- **T3 Code's `expectedHeadSha` may be a short commit**, at least seven
  characters, of the head.

## 5.1.4

### Fixed

- **A merge the human granted goes through without an approval prompt.** The
  guard used to read a `merge: auto` grant only for `gh pr merge <branch>`. A
  merge by number, by URL, from the current branch, or through a runtime's
  merge tool always asked, and T3 Code tells agents to use its
  `pull_request_merge` tool, so every `merge: auto` effort under T3 stopped on
  an approve button. The guard now asks the forge's CLI which pull request the
  merge acts on, however it is named, and reads the grant at that pull
  request's head commit against its base commit. It still asks for a merge
  with no grant, `--admin`, an auto-merge, a stack merge, a pull request in
  another repository or from a fork, a merge chained after other commands,
  another repository named with `-R` or set through the environment, and a raw
  API merge, and whenever the forge cannot answer. Run the merge as a command
  of its own.
- **No remote is assumed to be called `origin`.** `aep open`, the cleanup
  after a merge, and the guard discover the remote from the repository. They
  take the only remote; otherwise the one the default branch or the current
  branch tracks, `remote.pushDefault` or `checkout.defaultRemote`, `gh`'s
  chosen base repository, or the only remote with a `HEAD`. In a clone whose
  remote has another name, the default branch now comes from that remote. The
  check in `aep open` for a branch someone else already claimed now runs
  there; before, it was silently skipped. An effort's branch no longer takes
  the default branch as its upstream, so a plain `git push` cannot land on it.
  The suite fails if a hard-coded `origin` comes back.
- **A `gh` or `glab` alias for a merge or a release is asked about.** An
  alias such as `gh alias set m 'pr merge'` used to pass the guard unseen. It
  is now read as what it expands to.
- **An AEP upgrade is an effort.** An upgrade from 5.x is opened, landed and,
  where the human asked, merged like any other effort, so its merge has a grant
  to read.
- **`<aep>` names one folder everywhere.** It is the `src/` folder of AEP's
  repository, for the plugin's checkout and for a clone alike. Outside Claude
  Code, the skills pointed at a clone's root, where there is no
  `scripts/install.mjs`. The suite now checks every `<aep>/…` path the skills
  name.

## 5.1.3

### Fixed

- **A vision under T3 Code is woken when an effort finishes.** Each launch
  links back to the vision thread with its environment and thread ids, which
  the page now says how to read. Each effort also sends its report to that
  thread as its last action, whatever the outcome, so a queued message starts
  the vision's next turn. When a wait times out without `next`, the vision ends
  its turn instead of polling. If a thread dies before it reports,
  `/aep:vision <slug>` picks the vision up.
- **Launch prompts fit Claude Code's `/goal`.** `/goal` takes the whole message
  as its condition and refuses more than 4,000 characters, so a long launch
  prompt failed at once. Launch prompts now stay short, with the brief in the
  draft spec and the vision file, and the suite holds them to it.
- **An effort no longer tries to set its own `/goal`.** Only the message that
  starts a session can set one.

## 5.1.2

### Fixed

- **The settings notes no longer say a solo owner must merge through the
  bypass.** A pull request with no approvals required merged by the normal
  route in practice; the bypass is for a merge the rules would hold.

## 5.1.1

### Fixed

- **Merged work is tidied in every clone.** Where the local default branch
  tracks nothing, or the remote is not named `origin`, the cleanup after a
  merge now reads the remote's copy of the default branch, so it sees the merge
  and deletes the branch instead of stopping.

## 5.1.0

An effort now starts in the right place, before any work.

### Added

- **`/aep:effort <request>` finds the issue first.** Where the tracker is on,
  it searches open issues and, on a clear match, asks once to work the request
  as that issue: numbered for it, and its pull request closes it. A related
  issue is named with `Refs #<n>`.
- **Too big for one effort is caught up front.** A request bigger than one pull
  request is sent to `/aep:vision` before any work. `/aep:effort #<n>` on a
  vision's parent issue, or on an issue too big for one pull request, points
  to `/aep:vision #<n>`.
- **`/aep:vision #<n>` starts from any issue.** An ordinary issue becomes the
  interview's brief and then the vision's parent issue, with the efforts as its
  sub-issues. No second issue is opened.
- **The `start` page** of `/aep:effort` holds these rules, so every way in
  settles the same questions. An issue with sub-issues and no vision is
  adopted, its sub-issues becoming the first efforts; a vision's launched
  efforts now assign their sub-issues, so nobody claims one twice.
- **Clearer text for you.** Reports, questions, pull requests, issues and
  commits take the core of Simplified Technical English (ASD-STE100): one topic
  per sentence, the actor named, plain words. Structure is drawn as a sketch or
  a table, and every choice comes explained, illustrated and recommended.

- **Merged work is tidied.** Once an effort merges, the agent runs
  `aep close <effort>` again: it removes any worktree left on the branch,
  deletes the local branch, and fast-forwards the local default branch. A
  worktree with uncommitted changes is kept and named.

### Changed

- **AEP stays out of what people read.** Pull request and issue bodies carry
  their metadata in a hidden HTML comment instead of a visible `AEP` block, and
  agents never name AEP or its commands outside `.aep/`, `AGENTS.md`, and
  code comments. Bodies written by 5.0 are still read.
- **New repository defaults.** The ruleset dismisses stale approvals, lets
  maintainers as well as admins bypass in pull requests, requires a branch up
  to date with the default branch before it merges, and no longer requires
  resolved threads. Actions may use any action, wait for first-time
  contributors, and get a read and write token that can open pull requests.
  Pull requests come from collaborators only, and merge as a squash titled by
  the pull request.
- **Renovate is the default for dependency updates.** Dependabot is set up
  only where you ask for it or already run it.
- **The README is rewritten** for how work starts, runs and lands, with sketches
  of each, and the project's principles are stated as its own.

### Upgrading

Run `/aep:manage` and ask it to upgrade. Nothing in a repository's own files
changes.

## 5.0.0

AEP stands beside the agent instead of scripting it. You give the vision once;
one agent owns each change, including its design, and works to evidence-backed
done. Measured on real 4.x runs, most tokens went to sub-agents re-orienting and
to design split across tickets; 5.0 removes both.

### Changed

- **Six rules, each with its reason, replace the policies.** The repository
  wins; the human owns merge, push, publish and scope; writes stay in the
  project and `~/.aep/`; one effort is one branch, worktree, thread and pull
  request; done is evidence; stop only for scope, a public contract or data at
  rest, or an irreversible act. `policies/` is gone.
- **Decision rights.** The human decides vision, users, scope, taste and
  merging; the agent decides architecture, design and UI, structure, tests, and
  whether to use helpers, and records significant choices.
- **Eleven skills replace sixteen**: `vision`, `effort`, `review`, `learn`,
  `handoff`, `write`, `install`, `manage`, `labels`, `ci`, `repo`. TDD,
  debugging, prototyping, UI, domain, helpers, conflicts and the tracker are
  pages inside `effort`.
- **`/aep:vision`** interviews the human once, writes `visions/<slug>.md`,
  maps the work into efforts, and runs each in its own T3 Code thread or
  headless Claude Code session, starting it with a `/goal` completion condition
  where supported. It asks once before launching; `/aep:vision #<parent issue>`
  starts or resumes it later, in any session.
- **`/aep:effort #<n>`** works one sub-issue of a vision alone, so several
  people can share one vision: running it assigns the sub-issue, and the
  vision never launches a claimed one.
- **Ready means mergeable.** Before review an effort merges its base in and runs
  its checks again; `aep close` refuses a branch that is behind. Branches are
  brought up to date by merging, never rebased once pushed.
- **Auto-merge, when you grant it.** `merge: auto` in a spec, asked when an
  effort starts or with the vision's launch question, lets the effort merge
  itself once the repository's required checks pass. The guard stands aside for
  that branch's merge only, and a vision then runs until every effort has
  merged. Every entry point (`/aep:vision`, `/aep:vision #<parent>`,
  `/aep:effort #<sub-issue>`) honours blocked-by links and says what waits.
- **`/aep:install` runs once; `/aep:manage` does the rest**: upgrades, help,
  pruning, measuring, and folding runtime memory into `~/.aep/`.
- **A vision shows in the tracker as one parent issue with a sub-issue per
  effort**, where the tracker is on and the human allows it. Each pull request
  closes its own sub-issue; dependencies use the forge's native relations;
  milestones and project boards are used only where the repository already
  plans that way. The files stay the plan.
- **`/aep:labels`** gives a tracker the known label set, now 37 labels in five
  families with emoji: it renames near-matches so issues keep them, creates
  what is missing, and deletes unused extras on one yes. `~/.aep/labels.json`,
  where present, is the set instead.
- **`/aep:install` sets a repository up, new or existing.** It can create the
  GitHub repository, installs AEP, then offers every piece in one list, each
  opt-in and each also its own command: `/aep:labels`; `/aep:repo` for the pull
  request template, issue forms, CODEOWNERS, licence, SECURITY, CONTRIBUTING, a
  README skeleton and a starting shape; `/aep:ci` for one light `integration`
  check, the conventional-commit title lint, the label job and labeler,
  changesets releases, Renovate or Dependabot, `@claude`, and the default-branch
  ruleset and workflow permissions. The files are in the new `kit/`, built from
  the developer's own repositories and brought to current practice: least
  privilege, no `pull_request_target`, one writer per label family.
- **The label job sets the labels that are facts.** On GitHub it moves
  `status:` with the pull request (draft, ready, closed) on the pull request and
  the issues it closes, and sets `size:`, `flag: dependencies` and
  `flag: release` from the diff on every push, and `type:` and
  `flag: breaking changes` from the conventional title and a `BREAKING CHANGE:`
  footer. Agents set only the labels that take judgment: `type:` on issues,
  `priority:` from the human, and the remaining flags. The labeler writes only
  `area:`, and no longer receives the label job.
  The tracker page states who sets each label, and brings back 4.x's priority
  question at opening, the fact behind each flag, native blocked-by
  dependencies, and ready only once every Important finding is fixed.
- **`/aep:effort`** replaces specify, plan, tasks and implement. No lanes, no
  ticket files, no plan file, no run log: one `spec.md` with Outcome, Checks,
  Decisions and Needs you.
- **Helpers are the exception**: a scout, one reviewer, or a builder for an
  independent slice, at most three, never to double-check. Three agents
  (`reviewer`, `scout`, `builder`) replace four.
- **One review**: one fresh reviewer, correctness then standards, severity on
  every finding, owner validates; a second round only after a non-trivial fix.
- **UI is an outcome**: the agent designs, commits to a direction, proves it in
  the running app, and never pins layout numbers in tests.
- **Version-pinned references**, written when something was learned, with
  `version:` and `source:`; `aep check` flags drift from the lockfile. No
  references are seeded.
- **User-scope home** `~/.aep/` (or `$AEP_HOME`): `profile.md` for the human's
  standing preferences, and `references/` shared by every project.
- **Command line**: `status`, `open`, `close`, `check`, and the new `usage`
  (weighted tokens, active time and sub-agents from Claude Code transcripts).
  `start`, `dispatch`, `land`, `release`, `yield`, `raise` and `record` are gone,
  with leases, markers and `position/`. Worktrees sit at
  `.aep/worktrees/<effort>`.
- **`close` removes worktrees on Windows paths of any length.**
- **Hooks**: a PreToolUse guard asks the human before merging, publishing,
  releasing, force-pushing, pushing the base branch or tags, and before writes
  outside the project; the session hook shows open efforts and the profile.
- **`specs.md`** is rewritten at a tenth of its size, and the suite asserts
  behaviour rather than wording.

### Upgrading

Run `/aep:manage` and ask it to upgrade, or
`node <aep>/scripts/install.mjs --into <repo> --update`. The installer removes
4.x's payload and `position/`, deletes references byte-identical to a 4.x seed
(they were never filled in), keeps every file the repository owns, and reports
links into retired paths with their successors. Then:

- rewrite the reported links in `rules/`, `contexts/` and `references/`;
- drop rules that only restated 4.x process (lanes, ticket shapes, two review
  rounds), or keep them deliberately as this repository's standard;
- finish a 4.x effort that is mid-run by turning its open criteria into
  `# Checks` and running `/aep:effort` on it;
- add `version:` and `source:` to the references you keep;
- optionally fold runtime memory files into `~/.aep/` with `/aep:manage`.


## 4.15.0

A pull request no longer needs an issue.

### Changed

- **An effort always has a pull request, and an issue only where one is
  wanted**: when the human names one, or when it is a roadmap item.
  `templates/issue.template.md` says when. Without an issue, the effort is
  numbered for its pull request.
- **`aep open` takes `--issue`.** Pass it with `--number`, where an issue
  carries the number; alone it stops. Without it, the tracker steps open only
  the draft pull request. With it, the pull request opens first, so the issue's
  one edit can name it.
- **A review round that names an Important finding on any axis is never
  clear**, even where another axis says "Nothing to fix".
- **`reconcile.mjs` ties a pull request to its effort by the `effort:` line in
  its `AEP` block.** The closing keyword is the fallback, for a pull request
  with no block. A pull request with neither is reported against no effort. A
  pull request linked by its block brings only the issue it closes, so a GitLab
  issue that shares the merge request's number is never taken for the effort's.
- **The forge references create an issue from the issue template**, and only
  where there is one, never from `spec.md`.

### Upgrading

`.aep/references/github.md` is yours, so the upgrade leaves it as it is. Add
`,body` to the `--json` fields of its `gh pr list` commands, so
`reconcile.mjs` can read the `AEP` block. If it still creates the issue from
`spec.md`, change that to a file filled from `.aep/templates/issue.template.md`.

## 4.14.0

A pull request says how to undo it.

### Changed

- **The risk section has a revert line.** It says how to undo the change, such
  as "revert the merge commit", or that it cannot be undone and why. The line
  is never left out.

### Upgrading

Nothing to do.

## 4.13.0

Pull request and issue bodies read plainly for a person, with agent detail in
one folded block at the bottom.

### Added

- **`templates/pull-request.template.md` and `templates/issue.template.md`.**
  They are the only place either body shape is stated. Each body has a human
  part on top, in plain words, and one collapsed `AEP` block at the bottom,
  holding `key: value` lines such as `effort:` and `log:`.

### Changed

- **A run writes the human part only when the effort opens and at the close.**
  Between them it edits only the `AEP` block.
- **Criteria are ticked in the pull request only.** The issue lists them as
  plain bullets.
- **The issue is written once.** It is no longer a copy of `spec.md`, and it is
  never rewritten as the spec changes.
- **The pull request links `log.md` and never copies it**, so a land or a
  record no longer rewrites the whole body.

### Upgrading

Your `.aep/rules/version-control.md` is yours, so an upgrade does not change
it. If its "Pull request descriptions" section lists sections of its own, point
it at the two templates instead, or keep only what your repository adds to
them.

## 4.12.0

A review with no spec reads what the pull request says it does.

### Changed

- **The pull request and linked issue bodies are the intent when there is no
  spec.** `/review` reads them after `spec.md` and the commit messages, and
  before asking. It reads the bodies only, never comment or review threads,
  which cost more than they add.

### Upgrading

Nothing to do.

## 4.11.0

A repository can tell its reviewers what failure looks like there.

### Added

- **An optional `.aep/rules/review.md`.** `/review` loads it first, where it
  exists. It names what failure looks like in each area, and the paths a
  reviewer skips, such as generated files. `templates/review.template.md`
  gives the shape, and asks for under 30 lines, since every review reads it.

### Upgrading

Nothing to do. Write `.aep/rules/review.md` from the template if your
reviewers spend time on generated files, or miss what failure means in an area.

## 4.10.0

A second review round costs a fraction of the first.

### Changed

- **A review round records the commit it judged.** `aep record --review` ends
  the line with `(reviewed <commit>)`, from `--at <commit>` or else the commit
  the surface stands on.
- **Round 2 and later read only what changed**: the diff from that commit plus
  the findings still open. They never raise again a finding already fixed or
  accepted.
- **A round with no Important finding is clear.** "0 Important" and "Nothing
  to fix" end review, the same as "no findings".

### Upgrading

Nothing to do. A round recorded before 4.10 has no commit, and the next round
reviews the whole effort branch as before.

## 4.9.0

A clean review says so plainly.

### Changed

- **The report leads with the count per tag.** An axis with no findings says
  "Nothing to fix" and adds nothing more, so a clean review is not padded with
  observations an agent author would act on.

### Upgrading

Nothing to do.

## 4.8.0

A finding now points at code the reviewer actually read.

### Changed

- **Every finding cites `path:line`, opened before it is reported.** A finding
  without a citation is dropped, and the reviewer says how many it dropped.
  This removes findings guessed from a name, without adding a reviewer.

### Upgrading

Nothing to do.

## 4.7.0

Small findings no longer keep a review open.

### Changed

- **At most 3 Nits per axis.** A Nit never starts a review round. It is fixed
  only in a commit the run is already making, and otherwise reported and left.

### Upgrading

Nothing to do.

## 4.6.0

A review now says which findings this change caused, so an agent author stops
fixing old code inside the change.

### Changed

- **Every finding carries a tag: Important, Nit, or Pre-existing.** Only
  Important blocks the handover. A Pre-existing finding is a defect in code the
  diff did not change. It is recorded with `aep record --note` and never fixed
  in the effort that found it, so the next round does not review new scope.

### Upgrading

Nothing to do.

## 4.5.1

Under T3 Code, an effort's tickets run inside the effort's thread again, so
T3's sidebar shows one thread per effort.

### Changed

- **Tickets run as sub-agents of the effort's thread.** The T3 Code playbook in
  4.5.0 launched a thread per ticket, and each one took a row in T3's sidebar.
  T3 already shows a provider's own sub-agents under the thread that started
  them, with their transcripts, so tickets now run that way, the same as in
  Claude Code. `t3_thread_launch` is used only to continue an effort in T3.
- The playbook says to run the effort's thread at `full-access`. At a narrower
  mode, a sub-agent's writes to its ticket worktree are prompted or refused.

### Upgrading

Nothing to do: 4.5.0 and 4.5.1 ship together, and the 4.5.0 notice already
covers the T3 Code reference.

## 4.5.0

AEP now uses each runtime's own tools for parallel work, review, and
handoffs, rather than only the subset every runtime shares.

### Added

- **Runtime playbooks.** `.aep/references/t3code.md` and a new
  `.aep/references/claude-code.md` each say how to build tickets, review,
  research, and continue an effort in that runtime.
  - Under T3 Code, each ticket runs as its own thread on the ticket's worktree,
    so it shows in the sidebar, and the orchestrator waits on it with
    `t3_thread_wait`. Review and research go through `delegate_task`, and a
    review can run on a second provider.
  - Under Claude Code, each ticket runs as a background implementer sub-agent,
    and continuing an effort enters its worktree with `EnterWorktree`.
- **`aep start` names the runtime.** Its JSON carries `runtime.name` and
  `runtime.reference`, detected from the environment. A session under T3 Code
  counts as T3 Code even though Claude Code is running inside it.

### Changed

- Both runtime references are installed in every repository, not only one
  with a `t3.json`, because the runtime is each developer's choice.
- Briefs name the ticket worktree by its absolute path, since a sub-agent
  starts in its parent's directory.

### Upgrading

`aep:update` writes whichever runtime reference is missing. An existing
`t3code.md` is yours and stays as it was; the upgrade notice says what to take
from the new one.

## 4.4.0

Moving an effort between runtimes no longer takes the developer. The agent
finds where the effort lives and moves there itself, and a lease keeps two
sessions from working in the same place.

### Added

- **`aep start` works from anywhere.** It returns the surface that holds the
  effort, whether that is `_run` or another runtime's worktree, with
  `move: true` when that isn't the current directory. The agent moves there. It
  stops only when the main checkout has the effort's branch checked out, or when
  another session is working in the surface.
- **Leases.** `.aep/scratch/lease.json` in a surface records which session works
  there, in which runtime, and when it last acted. `start` takes the lease once
  the session stands in the surface, and every command that acts on the effort
  renews it. `release` and `close` refuse a surface another session holds. A
  lease left unrenewed for an hour goes stale, and the next session takes it
  over. The session id comes from the runtime, or from `--session`.
- **`aep yield`** gives up this session's lease, so the next session can take
  the effort straight away.
- **Claude Code session hooks.**
  - At the start of a session, the hook tells the agent which effort it is
    standing in and the next step, or which efforts are open and where.
  - After every turn, the hook renews the lease.
  - At the end of the session, the hook gives the lease up.
- **`aep status`** shows each surface's lease and the effort's next step.

### Changed

- `start` used to stop with `continue_in` when another runtime's worktree held
  the branch. It now returns that worktree. `release` still refuses to remove
  a runtime's worktree.
- The implement and handoff skills leave every move to the agent.

### Upgrading

Nothing to do. The hooks come with the Claude Code plugin, and other runtimes
pick up the same behaviour from the skills.

## 4.3.0

An effort can now say which other efforts it needs. Before, tickets could wait
on each other inside one effort, but nothing ordered efforts. Running separate
issues in parallel threads was safe only if someone had checked by hand that
none of them needed another.

### Added

- **`builds-on:`** in a spec's frontmatter names the efforts it needs, by
  directory or by number. Under a tracker, the number is the issue number.
- **`aep open` respects it.** Once every named effort has merged, it opens as
  before. If one is still open and the repository stacks (`stack: true`), the
  new branch starts from that effort's branch. In a runtime thread made from
  that branch, `open` keeps the thread's branch; in one made from the default
  branch, even a newer one, `open` moves it onto the effort first. Naming a
  whole chain of open efforts stacks on its tip. If the repository doesn't
  stack, or two unrelated named efforts are open, `open` waits. It says what it
  waits on and keeps the draft.
- **`aep status`** shows each effort's `builds-on:` and whether each one has
  merged.
- **Under a tracker,** each edge becomes a real issue dependency
  (`--add-blocked-by`), and the pull request body opens with
  `Builds on #<issue>`.

### Upgrading

Nothing to do. Efforts without `builds-on:` behave exactly as before.

## 4.2.0

AEP already ran under T3 Code, because T3 Code drives the same provider CLIs AEP
installs into. But a few things went wrong at the seams. `aep open` in a T3
thread switched off the branch T3 had made, so T3's branch and pull request
views pointed at a branch nobody worked on. The other commands could not find an
effort on a branch called `t3/<slug>`. Setup ran twice. A child started through
T3's own delegation thought it was an orchestrator. And the seeded T3 Code
reference described worktree paths T3 no longer uses.

4.2 fixes those without tying AEP to T3 Code, which describes itself as very
early. Nothing in the policies, skills, or scripts names it, apart from the
reference and one line of data. The same changes let one effort move between
runtimes: begin it in a T3 thread, finish it in the Claude Code CLI, or the
other way round.

### Added

- **`aep release <effort>`.** It frees an effort's branch from AEP's own
  `_run` worktree so another runtime can take it in a worktree of its own. It
  refuses uncommitted work, removes `_run`, carries the session's handoff to
  the main checkout's `.aep/scratch/`, and leaves the effort open.
- **`continue_in`.** When another runtime's worktree holds an effort's branch,
  `aep start` stops and names that directory, so the next session can start
  there.
- **`runtime-setup:`** in `rules/version-control.md`: `auto` (the default),
  `aep`, or `runtime`. It says who sets up a worktree the runtime created.
  `auto` skips AEP's `setup:` where a known runtime file declares its own
  worktree setup, which today means a `t3.json` script with
  `runOnWorktreeCreate`. A lockfile change afterwards still runs `setup:`.

### Changed

- **`aep open` in a runtime's worktree commits on the runtime's branch.** It
  creates a branch only where the worktree is detached or stands on the
  default branch, and stops where the branch already holds an effort: one
  thread is one effort.
- **Every command finds an effort by what a branch's commits add.** A branch
  holds the efforts whose `spec.md` it adds, whatever it is called, and branch
  names may contain `/`. A ticket branch is never taken as its effort's branch.
  Where two branches hold one effort, the one holding fewer efforts is its own,
  since a branch stacked on it holds one more; a tie stops the command with both
  named.
- **Every command acts where the effort's branch is held.** `dispatch` works
  from a runtime's worktree and still puts each child under the main
  checkout's `.aep/worktrees/`. `record` and `raise` run from the main checkout
  no longer write into it.
- **Where a child runs.** An implementer runs only in a surface `aep dispatch`
  created, as a sub-agent or as a runtime thread opened there, and stops if
  its surface reports any other role. A runtime's own delegation, such as T3
  Code's `delegate_task`, carries read-only work only.
- **The protocol's write zones** name the runtime's worktree you stand in.
- **The T3 Code reference** is rewritten from T3 Code's source, pinned to the
  commit it was read from, with a way to re-check each fact. It covers where
  thread worktrees live, how branches are named and renamed, setup, the three
  ways to run a child, continuing in another runtime, and the sandbox setting
  `aep dispatch` needs under Claude Code.

### Upgrading

`/aep:update` brings the new command line, policies, and skills. Nothing you
own changes shape. If you run AEP through T3 Code, the update asks you to
compare your `.aep/references/t3code.md` with the shipped one, since an upgrade
never edits a reference you own, and to set `runtime-setup:` if the default
guess about T3's setup action is wrong for you. Efforts already open keep
working: a branch named for its effort resolves exactly as before.

## 4.1.0

Until now AEP had one way of writing for everything a human reads. `prose`
taught the craft of a written document: a voice, varied rhythm, *I* where it
fits. That suits a README, which a stranger reads once and cold. It does not
suit a turn report that a developer scans mid-task, often in a second language.
And text written for another agent had no rules at all. A brief was exempt,
which in practice meant each agent wrote briefs its own way, and a brief is the
only thing a child builds from.

4.1 chooses the register by who reads the text.

### Added

- **A controlled register for session text and agent text.** Session output,
  the turn report, commit messages, pull request titles and bodies, briefs,
  returns, relayed questions, and new effort artifacts are now written in a
  register based on ASD-STE100 Simplified Technical English, at 80% adherence.
  The core principles come first: one topic per sentence, active voice with the
  actor named, short sentences, one meaning per word. Then the vocabulary: try
  the approved word first, and keep an outside word where it carries the meaning
  better. Domain and AEP terms are kept exactly. The rules live in
  `policies/reporting`, in AEP's own words; no part of the standard ships.
- **`/aep:plain`, the eighteenth skill.** It holds the worked examples:
  word swaps, a word kept because no approved word fits, text sketches, the
  option-set template, a brief, a return, and turn report slots. It governs
  nothing.
- **Text sketches.** When a session explains a flow, a hierarchy, a change of
  state, or a comparison, it draws one in characters inside a fenced block,
  Excalidraw style. A sketch needs no tool and looks the same on every runtime.
- **Option sets.** Every choice put to the developer explains each option,
  illustrates it where the options differ in structure, and recommends one with
  its reason. It goes through the runtime's interactive picker where there is
  one, and as lettered text with the same content where there is not. `refine`,
  `plan`, `design-it-twice`, `specify`, `install`, `update`, `prune`, the UI
  prototype's pick, the tracker ask, and the protocol's architecture rule all
  link to that one rule. The old "reply yes or b" line is gone.

### Changed

- **`prose` is for public text only**: a README, a docs page, an API
  reference, user-interface text, a changelog, a code comment, or a docstring.
  Its catalogue is unchanged. A pull request body moves to the controlled
  register, since it is read in review as part of the work.
- **The reporting policy sorts text into three registers**, public, controlled,
  and exempt, in one table. Shipped protocol text stays exempt.
- **The standard-lane `/implement` load budget is 4,200 words**, up from 4,000,
  to carry the controlled register's core. Today's load is 4,129.
- **`specs.md` §15.2** states the three registers. §35.12 records why the 4.0
  decision to exempt a brief was reversed.

### Upgrading

`/aep:update` brings the new skill, the new reporting policy, and the updated
skills and agents. A runtime adapter you installed gains a wrapper for `plain`
when the update regenerates it. Effort artifacts written before the update are
not rewritten: the controlled register applies to what is written after it.
Nothing you own changes shape. The update asks you to check one thing: a rule
of yours that says how commit messages, pull request bodies, or briefs read, or
that uses the retired words "governed" and "exempt", now meets the three
registers, and a rule may tighten the policy but never soften it.

## 4.0.0

AEP 3 made every change pay for the largest one. A typo fix loaded about 15,100
words of process before it touched a file, opened an issue and a draft pull
request, cut a ticket, ran two review agents, and asked the human about the
lane, the priority, the spec's acceptance, and every finding. One run invented a
path at a drive root because a skill told it to write "outside the repository"
and never said where.

4.0 sizes the ceremony to the change, moves the git and worktree choreography
out of prose and into one tested script, makes the tracker opt-in, and keeps
every write inside the project.

### Added

- **Lanes.** `spec.md` declares `lane: quick`, `standard`, or `full`, and the
  lane sets the ceremony. Quick is one commit with no tickets, tracker, review
  agents, or questions. Standard builds tickets in order, with one converge round
  and one review round run by a single reviewer covering both axes. Full adds
  parallel waves of children and two of each. `/specify` picks the lane and
  reports it; the human may override it. Lanes only go up: a quick change that
  reaches a public contract, data at rest, or a second area is raised to
  standard, and nothing lowers one.
- **One command line, `node .aep/scripts/aep.mjs`.** `status` (the board, and
  what waits on you, across repositories with `--repos`), `open`, `start`,
  `dispatch`, `land`, `record`, `raise`, `close`, and `check`. Each prints JSON
  the agent acts on and quotes. The orderings 3.x had to explain in prose (commit
  before release, detach before remove) live there once, and every command is
  idempotent, so a crashed run re-runs its last step. 19 tests under
  `node --test`.
- **Warm worktrees.** `setup:` in the version-control rule runs in each new
  worktree, and `aep start` reruns it only when a lockfile changed.
- **A write boundary.** The protocol names where a run may write (the main
  checkout, the effort's worktrees, `.aep/scratch/`, where a project tool writes,
  and the OS temp directory through the temp API) and makes anything else a
  stop. Every turn report carries `Outside writes`. `aep check` rejects wording
  that sends a write elsewhere. The Claude adapter merges guardrails into
  `.claude/settings.json`: the sandbox where the platform has one, and edit-deny
  rules for places that never hold a project. No documented rule can deny
  everything outside the project, and native Windows has no sandbox, so there
  the protocol's rule is the safeguard and the settings are the backup.
- **`.aep/scratch/`**, gitignored, for handoffs, notes, and drafts. `/specify`
  drafts there and `aep open` moves the draft in.
- **A friction log.** `aep close` appends up to three lines to
  `.aep/friction.md`: what got in the way, read between projects.
- **Word budgets, enforced.** `aep check` holds each skill to 1,200 words, a
  skill's note to 600, a policy to 800, and the protocol to 1,000, and the
  standard-lane `/implement` load to 4,000. It also rejects a rationale
  sentence in an agent-facing file.
- **A scenario suite**, `tests/scenarios/`: twelve short prompts run against a
  fixture repository, judged by checks that read the repository and the run's
  report rather than its transcript.

### Changed

- **The standard-lane `/implement` load is 3,923 words, from about 15,100.**
  `policies/execution` (6,268 words) is split into `execution` (797, every lane)
  and `execution/parallel` (waves and integration, full lane only).
  `policies/authority` and `policies/engineering` are folded into the
  protocol's invariants. `reporting` is 605 words, `review` 497.
- **The tracker is opt-in.** `tracker: none`, `github`, or `gitlab` in the
  version-control rule, `none` by default. With `none` there is no issue, pull
  request, label, milestone, or forge call, and the effort's `log.md` is the
  whole run log. Everything tracker-shaped (the issue, the draft pull request,
  the label ladder, the merge-time job) lives in the new `policies/tracker` and
  loads only when the tracker is on.
- **The turn report is nine lines**, emitted once at the end of the turn:
  `Doing`, `Lane`, `Position`, `Assuming`, `Done`, `Stopped on`, `Needs you`,
  `Outside writes`, `Next`. `aep status` reads `Needs you` from the run log. The
  four prose prohibitions are one line in the protocol, and `skills/prose` loads
  only for a README, a pull request body, a changelog, or docs.
- **Fewer questions.** In the quick and standard lanes a product question
  becomes an assumption in the spec rather than an ask. `refine` runs in the full
  lane, at most five questions, one at a time, each with a recommended answer.
  The run accepts its own spec unless an architecture choice is pending. A
  review finding is fixed, ticketed, or recorded for the human to accept, and
  never stops the run to ask.
- **Trip-wire 2 reads "the work alters an existing public contract, or touches
  data at rest".** An addition the spec asks for is the standard lane's API
  addition, not a stop; renaming or removing what callers rely on still is.
- **Tickets are vertical slices**, each a thin path through every layer that can
  be checked on its own, and a wide rename goes expand, migrate in batches,
  contract. Dispatch briefs point at the spec, the ticket, and the notes instead
  of restating them.
- **An open visual question runs `prototype/ui` as a stage** once `/specify` has
  opened the effort, on a throwaway branch, and the human picks a variant.
- **A child's ticket branch is `<effort>--<ticket>`.** Git cannot create
  `<effort>/<ticket>` beside a branch named `<effort>`. Existing branches keep
  their names.
- **Rationale moved to `specs.md`**, Part VII, which no run loads. Each entry
  names the shipped rule it explains.
- **`/aep:update`** splits its 2.x branch into `update/from-2` and the 1.x
  conversion map into `update/conversion`, and a 1.x tree is converted straight
  to the current contract.
- `index.mjs` refuses an unknown option instead of writing the index on `--help`.

### Removed

- `policies/authority.md` and `policies/engineering.md`. Their law is in
  `protocol.md`; an upgrade removes the old files and repairs links to them.
- The opening and closing four-slot report, replaced by the nine lines above.

### Measured

| Target | Result |
| --- | --- |
| standard-lane `/implement` process text, at most 4,000 words | 3,923 |
| scenario suite, 12 of 12 | 12 of 12 (`tests/scenarios/results/4.0.0.md`; 3.5.0 was 6 of 12) |
| outside writes in any test run: none | one: a scenario agent wrote and deleted `/tmp/x.js` through a typed path, against the rule |
| quick lane at least 3x faster than the 3.x baseline | not yet measured: the baseline and the comparison are run on real items |
| no asks after the request in quick and standard, tracker off, except architecture | 0 in every quick and standard scenario; to be confirmed on real items |

### Upgrading

`/aep:update` prints what to do. Set `tracker:` in
`.aep/rules/version-control.md` to the forge you used under 3.x (`github` or
`gitlab`), or issues and pull requests stop being made; add `setup:` and
`stack:` where they apply. Put `lane: full` on every effort whose spec is still
`draft` or `accepted`, so it finishes under the rules it started with (a spec
with no lane is read as full already). Repository-owned files are untouched, as
before.

## 3.5.0

The status ladder ended on a row nothing executed. Every row above it projects
`spec.md`'s own `status:`, but merged turns on an event no run is still alive
for: `/implement`'s close moves both objects to `in review`, marks the pull
request ready, and stops, and the merge is deliberately the human's. So the last
agent act in an effort's life left both objects reading `in review` for ever.

It is not hypothetical. Pull request #46 merged at 15:47:25 and issue #45 still
read `status: in review` until a person removed it by hand seven minutes later.
The label was right only because somebody noticed.

The row's premise was unowned too. "Closed by the pull request" is a claim about
a closing keyword, and nothing shipped put one anywhere, so an issue closed on
its own merge only when somebody remembered. #46 carried `Closes #45` and the
issue closed itself. #52 carried `Refs #51`, which is the referencing form, and
#51 survived its own merge until a person closed it. Same protocol, different
luck.

### Added

- **A merge-time job for your forge, offered once.** It fires on the forge's own
  merge event, moves `status: done` onto the change request and the issue it
  closes, and reaches the same value for a change request closed without merging,
  so an abandoned effort leaves more than a flag behind. On GitHub it needs
  nothing provisioned and runs on the built-in token. On GitLab it needs a project
  access token with `api` scope, because no pipeline fires at merge and the job
  token cannot write to a merge request, and the offer says so before it says
  anything else.

  Offered at install and at update, written only if you accept, and never by
  default. Where you already run a workflow that assigns labels it is proposed as
  an addition to that file rather than a second one, and where that file's shape
  cannot take the addition the obstacle is named and nothing is proposed.

- **A refusal is recorded rather than re-asked.** Decline and nothing is written:
  the decision goes into your own `.aep/rules/version-control.md` as an
  decision, and it is read before the offer is made again. Delete that paragraph
  and you are asked once more, which is how you change your mind. It is not filed
  as a declared deviation, which would have `/update` report a settled answer as
  an open fork on every upgrade.

- **`.aep/scripts/reconcile.mjs`, which needs no decision and arrives either way.** It
  reads an observation you already fetched, on stdin or from a file, and prints
  which efforts have tracker labels disagreeing with their `spec.md`, including an
  issue left open after its change request merged. It makes no network call of its
  own, which is the point rather than an omission: this is the component that
  exists for a repository which declined the job, so a forge call inside it would
  make the fallback carry the cost it was built to avoid.

  With no observation it reports every effort `unobserved` and exits 0. A
  repository with no tracker runs it and learns nothing, which is the answer
  rather than a fault.

- **The ladder is a value as well as a table.** `contract.mjs` exports
  `STATUS_LADDER`, one entry per row, carrying the spec status a row projects and
  the observed change-request state that selects a terminal one. That second input
  is what `spec.md` cannot supply: it stops at `implemented`, so `status: done` is
  reachable from no file at all. The suite holds the value and the policy equal
  row for row, in both directions.

### Changed

- **The terminal row names two owners, at two latencies.** The job the forge fires
  on its own merge event, and the reconciliation the next run computes from what
  it already fetched. No row in the ladder is left without one, and the ladder now
  covers a change request closed without merging as well as one merged.

- **The runner writes the closing keyword, in the half your repository's shape
  puts it.** `/specify` owns the body half when it opens the pull request and
  `/implement` owns the commit half on the amend that finishes the work, and each
  reads which half applies from `.aep/rules/version-control.md` rather than
  shape. Where a repository stacks, the keyword names the change that merges last:
  a stack merges bottom-first, so a keyword below the top would close the issue
  with the effort still unbuilt.

- **The specification stops contradicting the ladder.** Its prohibition on
  labelling a fact the tracker already models is narrowed rather than lifted: a
  `status:` family AEP maintains keeps its terminal value, because a family with a
  hole cannot be filtered on, and the value is a projection of the effort's state
  rather than a second copy of the forge's. Outside such a family the prohibition
  stands.

- **A tracker reference cannot ship without its merge-time job.** The two are
  declared together, so a forge reference added later fails the suite rather than
  shipping half.

### Upgrading

Nothing you own changes shape and no file of yours stops validating. `/update`
makes the offer once and acts on your answer. Your forge reference is yours, so
the fetch that produces the reconciliation's observation is not added to it for
you: read it from the shipped seed and copy it across, or run the two commands
the notice names.

## 3.4.0

Shipped text made claims about the implementation and nothing tied the two
together. Three failed in one week, each caught by a person, each with a green
suite: a path with no root, an entrypoint describing a frontmatter field a
release had retired, and a skill sending its output to a file the specification
had reassigned two releases earlier.

A path with no root is the sharpest of the three, because following the
instruction literally writes a protocol artifact outside the protocol tree,
where nothing indexes it, nothing validates it, and the ownership rules reach
no opinion about it at all.

### Added

- **An artifact written outside `.aep/` fails validation.** `validate.mjs` reads
  the repository root's immediate children and reports a directory holding AEP
  artifacts, naming what it found, where it sits, and where it belongs. Until
  now such an artifact was not wrong to the check, it was absent, and absent is
  indistinguishable from never having existed.

  Recognition is by what a file is and never by the name of the directory
  holding it. Your own `templates/`, `references/`, `contexts/`, or `scripts/`
  at the root is not a finding, because a check that fires on ordinary
  repositories teaches people it is noise and after that it catches nothing. It
  reports and moves nothing: relocating your files is a write nobody asked for
  and the right destination is not always the obvious one.

- **The bootstrap states the convention for paths as well as for links.** A
  filesystem path naming an AEP artifact carries the `.aep/` root where it has
  two segments or more; a single-segment area name such as `policies/` stays
  bare. The reason for that split, rather than a uniform prefix or a leading
  slash, is recorded in the artifacts policy where an author will meet it.

- **A retired frontmatter field cannot be described as one a file carries.** The
  check reads the list a release already edits when it retires something, so the
  next retirement is covered without a new assertion. Its unit is the sentence,
  because a field is named legitimately in order to say it is gone and
  illegitimately in order to say what it holds, and only the words around it
  separate the two.

- **A skill's declared output is checked against the specification's own table.**
  A release that reassigns an output edits that table, and the table is then what
  fails the skill.

### Changed

- **Thirty files now say where their paths start from.** Sixty-five sites across
  the skills, the policies, the templates, the agents, the bootstrap, the seeds,
  and the generated adapters. The migration table's 1.x column takes `<runtime>/`
  rather than `.aep/`, because 1.x lived in whichever directory the runtime
  owned and this repository's own text names three of them.

- **Ten sites stopped describing the retired `owner:` field as current.** Five
  templates, two skills, an agent, and the version-control seed. Ownership has
  been a fact about location since 3.0.0, and each of these now names the
  directory that answers the question instead of a field nothing carries. The
  seed mattered most: it is written once into a repository and never touched
  again, so a stale claim there had no route by which it would ever be corrected.

- **A repository's own note beside a shipped skill validates.** The
  specification has said since 3.0.0 that a repository may add one, calling it
  the extension point that keeps *this is how we prototype here* out of a file
  an upgrade replaces, and the validator refused it for exactly as long. It is
  accepted now at `.aep/skills/<skill>/<note>.md`, one level deep and beside a
  skill the release ships. The skill set itself is unchanged: a top-level file
  under `skills/` that the manifest does not name is still refused, and no other
  protocol directory gains anything.

- **The skill template stops offering an extension point that does not exist.**
  The conforming skill set is fixed, and `validate.mjs` has refused a file under
  `skills/` that the release does not ship since 3.0.0, but the template's own
  trigger read "adding a capability this repository wants alongside the shipped
  skills". It now says what a repository may actually add: a note beside a
  shipped skill, with governance under `rules/`, orientation under `contexts/`,
  and tool operation under `references/`.

- **The entrypoint is checked rather than excused.** It kept one exemption, from
  the prohibitions the reporting policy fixes for prose, and had inherited from
  it a pass on every claim it made about the implementation. Every backticked
  path an entrypoint names must now exist, every command it shows must name a
  script that exists, and every flag it documents must be one that command
  accepts.

### Upgrading

A tree that validated before this release can fail after it, and what changed is
that a defect you already had became visible. The fix is to move the directory
under `.aep/` and run validate again. Nothing here moves it for you.


## 3.3.0

3.2.0 moved the work into surfaces. `/specify` creates the effort branch into a
worktree of AEP's own, `/plan` enters it, `/implement` enters it before its first
read of source. Position did not move with them, and review never moved at all.

Both are the same defect seen twice: a unit chosen before the work moved to where
it now happens.

An orchestrator and a child implementer of one effort returned byte-identical
answers from `scope.mjs` and `position.mjs`, differing only in which path printed
as self, while being bound by opposite rules that neither could derive from where
it stood. And `/implement` checked the marker in the checkout it was invoked in,
then stamped one inside the surface it entered, so it checked a file it never
stamped and quoted drift for a tree it was about to leave.

### Added

- **`scope.mjs` reports the surface a run stands in and the role it carries**, in
  both `read` and `read --json`, beside the claim and isolation it already
  printed. `.aep/worktrees/<effort>/_run` is the orchestrator of that effort, a
  sibling directory is a child on that ticket, the common checkout is `main` with
  role `none`, and a linked worktree elsewhere is one the runtime supplied.

  Both are computed from Git and the path on every read and stored nowhere, so
  the marker keeps exactly `tree`, `head` and `sessions`. `surfaceOf` reads no
  branch name at all, which is why a branch cannot mislead it.

- **A total table, and it fails open.** A path matching no shape resolves to
  `unknown`, every rule keyed on the role declines to fire, and no exit code
  moves. `role: none` in the main checkout is not a gap: it is the condition that
  already required a surface be taken before a first write, and it is now
  something a run can compute rather than infer.

- **The role refuses, in the policy and in the implementer's brief**, keyed on
  what a run computes rather than on a brief still being in context. A run over an
  effort outlives the session that started it, so a rule that lives only in a
  dispatched brief is a rule a cleared context no longer has.

- **Every surface AEP creates is anchored on the main checkout's
  `.aep/worktrees/`**, and that is normative rather than a convention. The path is
  what decides a run's role, so the derivation is sound only if the paths it reads
  are the ones AEP said it would create. A child surface created relative to the
  orchestrator's own surface nests inside it and reads `unknown`; one created
  outside `.aep/worktrees/` reads as a runtime surface, whose occupant is an
  orchestrator, and that child would compute the permissions its brief exists to
  refuse it.

- **A leading underscore is reserved, and it carries the discriminator.** `_run`
  is the orchestrator's surface, any other underscored name is a surface AEP made
  for something that is not a ticket, and every sibling without one is a ticket
  surface. Prototypes moved under `_prototype-<slug>` accordingly, so a prototype
  stops computing `implementer` and stops being refused a dispatch by a rule
  written for children.

### Changed

- **Review's unit is the effort, not the ticket.** The two reviewer agents are
  dispatched once, at the close, against the effort branch, which is the diff a
  human is asked to merge and the only unit the single pull request carries.
  Every defect living between tickets was structurally invisible to a per-ticket
  review, and converge was previously described as the only stage with the whole
  diff in view and nobody reviewing it. That hole is closed.

- **A marker belongs to the surface it sits in**, and a conforming implementation
  may not check one surface's marker while stamping another's. `/implement`'s
  check moved to after the surface is entered, so its check and its stamp address
  one file. `/specify` reads position by script rather than by prose. `/prune` and
  `/survey` check on entry and stamp at close, because the marker records the tree
  a run read rather than the tree it committed, so reading is what earns a stamp.

- **The ticking rule is narrowed, not dropped.** The orchestrator ticks what it
  verified, carrying inline what verified it, and a dispatched child still never
  ticks its own. The case given up is a wave of one, which the runner builds
  inline, and what pays for it is that the effort review is now guaranteed to run
  over that work.

- **An open finding blocks the handover**, replacing the rule that parked a ticket
  after two rejections. A finding against the effort names no single ticket, so
  what carried forward is the bound rather than the parking: a validated finding
  becomes a ticket the run schedules, and two rounds is the limit. Correcting one
  costs nothing extra, because the effort branch is held in the orchestrator's own
  surface and its pull request is a draft, so nothing has left the run's reach.

- **The commit rule is restated against the handover.** An agent must not hand
  work to a human while a review finding against it is open. As written before, it
  forbade committing work that had failed review, which nothing can satisfy once
  review runs after every commit, and a requirement nothing can satisfy is one
  every implementation quietly ignores.

## 3.2.0

AEP has isolated every sub-agent since worktrees arrived, and never isolated the
run itself. The orchestrator created its effort branch in whatever checkout it
was invoked from, and every wave landed there.

On 2026-08-24 two sessions ran in one clone and corrupted each other's refs. One
cherry-picked a ticket onto the other effort's branch, then read a clean status
and reset to undo it, which moved its own effort's branch onto the other's
commit. Branch scoping answered correctly on every call throughout, because
identity is not exclusion and 3.1.0 shipped identity.

### Added

- **A run claims the working surface it writes through, not only the branch it is
  on.** Where `scope.mjs` reports the isolation as `checkout`, the run takes a
  worktree of AEP's own at `.aep/worktrees/<effort>/_run` and creates its effort
  branch into it in one act, so the branch is never unheld. Where it reports
  `worktree`, the runtime already supplied a surface and no second one is taken.

  Git supplies the whole exclusion from there. It refuses a second worktree on a
  held branch, refuses another checkout switching to it, and refuses
  `branch -f` against it. Nothing arbitrates, nothing leases, nothing checks
  liveness.

- **The decision keys on the isolation's kind, never on its enforcement.**
  Enforcement describes the clone rather than this checkout, so it reads
  `enforced` on a shared checkout whenever other worktrees exist anywhere in the
  clone, which is the one case that most needs a surface of its own.

- **`position.mjs stamp --session <id>`**, recording the identifier the runtime
  supplied in the marker's `sessions` field. That field has been specified since
  section 20 was written and populated by nothing until now. Entries are
  deduplicated by id, because a run stamps once per ticket and an appending list
  would report one agent as a dozen.

### Changed

- **Releasing a claim and removing a surface are separate acts.** The close
  detaches the run's worktree, which frees the effort branch at once for whoever
  reviews it, and removes the directory afterwards. Detaching succeeds where
  removal fails, and a run cannot remove the directory it is standing in. The
  surface is removed on a clean close and kept on a stop.

- **The runner re-enters an existing surface rather than creating a second.** A
  run that died left one still holding its branch, and re-entry is what stops
  that locking an effort against its own resumption. Where that tree is dirty,
  the turn ends naming the uncommitted paths.

- **The position marker is described as per working tree throughout.** It never
  was per-clone: gitignored state is per working tree, so two linked worktrees
  hold two markers and two agents sharing one checkout hold one between them. The
  old wording sat in five shipped places.

### Fixed

- **`position.mjs` carried a raw NUL byte** as its fingerprint separator, so grep
  treated the file as binary and refused to read it. Every guard sweeping the
  shipped tree was passing on this file by not looking at it. Written `'\u0000'`
  instead, and the hashed byte is unchanged.

- **Argument parsing took a flag's value as the command**, so
  `--session abc stamp` ran `abc`.

### Compatibility

`--session` is optional and a stamp without one leaves `sessions` untouched, so
no installed marker needs migrating and every existing caller works unchanged.

**`sessions` is a diagnostic, and nothing may read it to decide whether to
proceed.** An identifier carries no liveness: it cannot be told apart from one
left by a process that was killed, so a run gating on it would block on the
leavings of every abnormal exit.

**The guarantee is git's, and it stops at two places** that the specification
names rather than glosses. `git update-ref` writes a held ref without complaint,
and nothing refuses anything between two clones.

Taking a worktree is a new requirement of every conforming runner, which is the
part worth reading before upgrading.

## 3.1.0

AEP has said the branch is the claim since 2.x, in three places, and nothing
ever read it. A run learned which effort it was inside from the human, in the
conversation, on every invocation. That holds while one session runs at a time
and stops holding the moment a runtime opens a thread per branch, because
threads share no conversation and the branch is the only thing telling them
apart.

### Added

- **`scripts/scope.mjs`, which answers where a run is from git alone.** `read`
  prints the efforts the branch claims, the efforts the tree is touching now,
  the isolation in force, and the base it measured against. `check` compares the
  second against the first and lists what falls outside. Exit 1 is the notable
  condition rather than an error, matching `position.mjs` and `frontier.mjs`:
  for `read` it means unscoped, for `check` it means something is outside the
  claim, and exit 2 means git could not be read.

- **The claim, and the working set.** The claim is the set of efforts the
  branch's own commits touch, measured against the default branch. The working
  set is what the tree is touching now. Confinement is the second measured
  against the first, and the order matters: a scope computed from the working
  tree can never fire a guard, because the first illegal write enlarges the
  scope that was supposed to catch it.

- **Resolution reads content first and the branch name second.** What a branch
  is called belongs to the repository, and under a runtime that generates one
  per thread it belongs to the runtime. A rule that recognised an effort by
  branch name would resolve `t3code/a1b2c3d4` to nothing, which is safe and
  worth nothing on the runtime this was built for. The name survives as the
  fallback for a branch with no commits of its own, which is the only signal
  such a branch carries.

- **Isolation is detected and reported, never required.** A linked worktree is
  distinguished from a main checkout by `git rev-parse --git-dir` differing from
  `--git-common-dir`, and the sibling worktrees with the branch each holds come
  from `git worktree list --porcelain`. Inside one clone git refuses a second
  worktree on a branch already checked out and names the holder, so the claim is
  enforced. Across clones nothing refuses anything, so it is advisory and the
  run says so. AEP creates, names, and removes nothing the runtime owns, and a
  runtime that offers no worktrees changes nothing but the strength of the claim
  reported.

### Changed

- **A run establishes its claim before it acts.** `specify`, `plan`, `tasks`,
  `implement`, `refine`, `review`, `prune`, and `survey` each read the scope on
  entry, quote it, and put the claim and the isolation in `Position` beside
  whatever that skill already verifies. `implement` keeps its position marker
  read: two questions, two answers, printed together and never merged.

- **A scoped run writes nothing belonging to an effort outside its claim**, and
  takes no ticket of one. Reading is unrestricted, and source outside the
  efforts is untouched by the rule, since changing it is what an effort exists
  to do. There are no exemptions, including for a skill whose subject is the
  whole tree: a `prune` or `survey` run that would reach another effort's
  artifact stops and names it, and belongs on an unscoped checkout. An exemption
  list would be a second mechanism deciding how strong the first one is.

- **An empty claim is unscoped and takes any effort**, which is the default
  branch and the state an effort is opened in. A claim of more than one is not
  an error, and stops only a run that must act on a single effort and was given
  none. A named effort outside the claim switches on a clean tree and stops on a
  dirty one, naming the claim, the effort it was given, and the uncommitted
  paths.

- **A ticket branch name must be unique across efforts**, ticket ids being
  per effort. The seeded version-control rule now names one
  `<effort>/<ticket-id>-<slug>`, and says why: two efforts each holding a ticket
  `03` otherwise want one branch name for two claims, which git refuses outright
  where threads have worktrees and which the second run quietly takes where they
  do not. How uniqueness is reached stays the repository's; that it holds is the
  protocol's.

- **A new effort's branch base is read from the repository's rule.** Where a
  repository stacks, a new effort stacks on the current branch; where it does
  not, the base is the default branch's tip, whatever `HEAD` happens to be.
  `specify` used to branch from wherever it was standing, so an effort opened
  from another effort's branch inherited that effort's unmerged commits and its
  pull request asked for a review of work nobody in it wrote.

- **Position is per working tree, not per clone.** The specification said
  per-clone, and gitignored state is not: two linked worktrees of one clone hold
  two markers, and two agents sharing one checkout hold one between them, which
  is the opposite of a claim in both directions. The marker therefore does not
  carry which effort a run is inside, and the correction is the sentence that
  used to make it look like it could.

### Fixed

- **`/plan` said it extended `spec.md` with the technical approach**, while the
  specification and the plan template both put that approach in `plan.md` beside
  the spec. The skill contradicted the specification it implements, so an agent
  reading both had to pick one. It writes `plan.md` now, and `status` stays the
  spec's, an effort having one state.

- **The seeded t3 Code reference now says the worktree path must be gitignored.**
  A thread runs in `.t3-worktrees/<thread-id>/`, and AEP fingerprints the tree
  with `git ls-files --others`, so an unignored worktree directory makes every
  thread read as drifted the moment a sibling exists.

### Upgrading

Nothing to do. `scope.mjs` arrives with the upgrade, an existing effort branch
resolves by what its commits touched with no rename and no marker, and an
unscoped run behaves exactly as it did before.

**One thing to read rather than to run.** An upgrade never edits `rules/`, so a
repository seeded before this release keeps a version-control rule naming a
ticket branch `<task-id>-<slug>`, which is not unique across efforts. `/aep:update`
reconciles rules against law that changed under them and will report the
divergence; the decision is yours. The convention is forward-only either way:
existing branches keep the names they have, still resolve by what their commits
touched, and renaming a live one takes away a claim somebody may be holding.

## 3.0.0

Ownership stops being something an artifact claims about itself, frontmatter
shrinks to what decides whether to load a file, and `modes/` folds into the
skills that entered it.

### Changed

- **Ownership is a lookup, not a declaration.** `scripts/contract.mjs` carries
  the directory table and a generated manifest of the exact paths a release
  ships. The installer consults it to decide what it may write and what it must
  preserve, and the validator uses it to name a file standing in a protocol
  directory that this release does not ship. Nothing reads `owner:` any more,
  and the case the field could never catch, a file that simply omits it, is now
  the same case as any other.

- **Frontmatter is `use-when`, and `paths` where applicability follows the
  repository.** Seven fields are gone: `aep`, `date`, `kind`, `mode`, `report`,
  `owner`, and `part-of`. `kind` restated the directory, `date` was a freshness
  claim nothing checked, `report` chose between two shapes the reporting policy
  now fixes at one, `part-of` restated the effort directory a ticket is filed
  under, and the release is named once, in the bootstrap's `version:`, instead of
  on every shipped file.

  A tree you own is not edited by the upgrade, so your own rules and contexts
  keep whatever they carry. Validation rejects a retired field only on a path
  the protocol ships.

- **`use-when` is checked rather than trusted.** Four mechanical checks, since
  discovery now rests on this one field: it states an occasion rather than a
  topic, it is not a restatement of the heading, it is not the file or directory
  name, and it stays inside a word bound measured from the shipped corpus.

- **`modes/` is gone.** A mode stated a posture, its mindset and what that
  mindset gives up, and every one of those now sits inside the skill that used
  to enter it, read at the moment it applies rather than fetched. Delete
  `.aep/modes/`: the validator fails a tree that still has it. If you wrote a
  mode of your own, its content belongs in your own skill or rule.

### Added

- **`scripts/frontier.mjs`**, shipped and installed. It reads an effort's
  tickets and prints what is ready, what is blocked and on what, and what is
  parked. Exit 0 while work remains, 1 when nothing is unresolved, 2 when the
  graph cannot be read, so an unreadable effort never looks like a finished one.

- **`scripts/manifest.mjs`**, build-only. It regenerates the shipped-path
  manifest from the payload, and the suite fails when the committed one is
  stale. A stale manifest fails open: a new file would be treated as the
  repository's and never installed.

- **Two skills are gone, and one note moved.** `/commit` is no longer a command:
  landing a task is part of finishing it, so the mechanics run inline at the end
  of `/implement`, and the two judgements `/commit` made about a whole effort,
  whether the effort is implemented and whether the change falsified a context or
  a reference, are made once the effort has no unresolved task left.
  `skills/tasks/labels.md` is gone with its ladder and its approval gate; what
  replaces it asks which of your labels describe an effort rather than which
  label carries a grouping fact. `skills/commit/conflicts.md` is now
  `skills/implement/conflicts.md`, beside the skill that reads it.

- **One invocation runs the effort, not the wave.** `/implement` reads the
  frontier, builds every task on it, and reads it again, until nothing is
  unresolved. It stops on exactly three conditions and there is no fourth: a task
  that cannot be built as specified, a criterion the plan cannot satisfy, and a
  change that would widen the effort's scope. Everything else it decides and
  records.

- **An effort is one issue and one pull request.** The tracker carries the effort,
  not the tasks: tasks are files under `efforts/<effort>/tickets/` in the
  repository, and the pull request body is the run's durable memory, rewritten as
  the run proceeds so that a session that dies is resumed from it.

- **`plan.md` is back.** `spec.md` holds what is changing and why, `plan.md` holds
  how. 2.0 folded them into one file, and the fold made every reader of a change
  pay for its design. An effort whose approach is obvious still needs no plan.

- **A status is not written without the evidence it claims.** Two gates, one per
  level. The run that closes an effort stamps `spec.md` to `status: implemented`
  before it readies the pull request, which is the answer it just gave recorded
  in the file that asked for it; `/tasks`, `/prune`, and the validator all read
  that value and until now nothing set it. And a task cannot be `resolved` while
  one of its acceptance criteria is unticked, because the status is the claim
  that the work is done and the ticks are the evidence for it. Validation fails
  both by name.

  A criterion that cannot be met parks the task unresolved or marks it
  `obsolete`; ticking it is not one of the ways out. Efforts you have already
  landed are exempt from both checks: a merged effort is the record of what was
  reviewed, and this release does not rewrite it.

- **Having no tracker is a posture with a procedure, not the absence of one.**
  Every step that closes an effort was written against a pull request, so a
  repository without one was not losing a projection, it was losing the run's
  memory. It now has a stated shape: the effort is a branch, `/specify` makes no
  tracker call and a local counter supplies the number, the run's record is the
  commits and the ticked criteria in the ticket files, and the close stamps
  `spec.md` and stops there. **The human merges.** The runner never does, with a
  tracker or without.

  The other half is that **where a tracker exists, the issue and the pull request
  are required**, and each links to the effort in both directions: the effort
  directory is named for the issue number, both bodies name the effort's path.
  A run that finds one missing opens it and says so. Until now nothing said the
  two objects were required, which made the smaller shape reachable by not
  asking.

  Nothing shipped now reaches for a tracker before establishing there is one:
  `/install` skips the label offer and says it skipped it, the 2.x reshape runs
  its tree half and says the tracker half did not apply, and the correctness
  reviewer ticks a box that is in the pull request or in the ticket file
  depending on which posture the repository is in.

- **An upgrade reconciles your rules against the law that changed under them.**
  A rule may tighten a policy and may never contradict one, and that judgement
  was made against the release the rule was written under. `/update` now reads
  every rule citing a policy the crossed releases changed and classifies it:
  a restatement of changed law is rewritten to cite the policy, a contradiction
  is rewritten to the new law or recorded as a declared deviation, and a rule
  tightening a policy the release did not touch is left byte-identical.

  The candidates are computed from the rule's own citations rather than judged,
  so the same tree raises the same list. **Every edit is shown as exact
  before-and-after strings, as one set, before the first is made, and a refusal
  writes nothing**, the gate a tracker write passes, because it is the same act.
  A rule is never deleted. This release is its own instance: 3.0 gives the runner
  permission to push the effort branch, and a repository whose `version-control`
  rule still reads "never push" carries a rule the protocol now contradicts.

### Upgrading

- **Two mechanisms classify a tree, and the older one has a stated end.** `/update`
  reads the layout before the version, because a version field is a claim and the
  files are a fact. A tree carrying `owner:` on its artifacts was written under
  the contract where that field decided ownership, and is classified by it; a tree
  without one is classified by the manifest this release ships. The `owner:`
  branch goes when no repository the maintainer knows of still carries that
  layout, which is written in `skills/update.md` rather than left to judgement.

- **The upgrade names what it will not convert, and converts nothing on its own.**
  An artifact still carrying a retired field, and an effort still in flight whose
  `spec.md` holds a `# Architecture` section, are both reported and left. Dropping
  a field decides its content is really answered elsewhere, and splitting a spec
  decides what is WHAT and what is HOW: those are judgements, and a script that
  made them silently would have edited a file you own to do it. `/update` makes
  them with you.

- **An effort that has already landed is left alone.** Its spec is not split, and
  its issues and pull request are not reshaped. They are the record of what was
  built and reviewed, and rewriting them to match a layout the work was never done
  under loses the record and gains nothing.

## 2.7.0

What an agent writes for a human becomes governance, and an orchestrator owes one
account of the work its children did in parallel.

### Added

- **`policies/reporting` governs everything a human reads**, not only the turn
  report. Which texts it covers is decided by a test rather than a list: a human
  reads it, it is governed; a protocol agent reads it, it is exempt, and exempt
  means written for that reader instead, never written carelessly.

  Governed: session output, commit messages, pull request titles and bodies,
  comments and docstrings in source, what a script prints to a person, and a
  repository's own documentation. Exempt: prose inside `.aep/` artifacts, a brief
  written for a sub-agent, data a script writes for another agent to read, and
  normative protocol text wherever it lives, including a repository root.

  Four prohibitions sit in the policy rather than the catalogue, because a script
  can check them: no em dashes, no curly quotes, no decorative emoji, no
  title-case headings. The first of them rules out its own substitutes, since
  parentheses and an en dash trade one tell for another.

  *Why a test and not only a list: a list settles the cases somebody thought of,
  and every case it missed gets decided by whoever hits it first, differently each
  time.*

- **`skills/prose`, the eighteenth skill**, carries the craft the policy does not:
  the patterns that mark writing as machine-made, how to spot each one, and what
  to do about it. It is a sub-skill, reached from whichever skill is about to emit
  text a human will read.

  The split is deliberate. A skill carrying the prohibitions would be governance
  under another name, which the protocol forbids, and a policy carrying the whole
  catalogue would be thirty rules where four are checkable.

- **`policies/execution` states what the orchestrator owns once its last child
  returns.** Reconciling a claim against a diff is an honesty check and not the
  same as making the result coherent. Three things a child structurally could not
  do are the orchestrator's: the seams where children's diffs meet, every decision
  a child recorded and stopped on, and one account of the work written as though
  one agent had done it in sequence rather than each child's summary concatenated.

  **The seam pass is bounded at the surfaces the diffs share.** Anything else the
  orchestrator notices inside one child's work is raised, not taken, and returns
  to the frontier as a task. A bound read off `spec.md` cannot tell reconciling a
  seam from rebuilding a task a child already delivered, and the orchestrator is
  the one agent with no reviewer above it.

  The account describes the work rather than the workers, and sub-agent structure
  surfaces where it changed the outcome: a child that failed, a child that stopped
  on a decision the human must make, a task that returned to the frontier. That is
  not permission to suppress a failure. A fan-out that lost a task changed the
  outcome by definition.

  **A child writes its question plainly and the orchestrator presents it.** Wording
  may be reshaped and substance never is: what is being asked, and which options
  are offered, survive unchanged, and attribution names the source rather than the
  author of the words. This runs the opposite way to the answer, which still
  travels verbatim, because an answer carries the human's authority and a question
  does not.

- **Guards for all of it.** Thirty-four assertions, each broken once and watched
  to fail by name: every clause of the widened policy, each of the three
  obligations separately, both halves of the account clause, the substance clause
  without which the presentation clause licenses a rewritten question, and a scan
  for the prohibited character over every shipped script and this repository's own
  documentation.

### Changed

- **This repository's own governed text lost its em dashes.** All 177 across the
  ten shipped scripts, 16 in `README.md`, and 67 in `CHANGELOG.md`. Comments and
  the strings a person reads were rewritten rather than deleted: where a dash was
  carrying a clause, the sentence ends or takes a comma.

  `specs.md` and `AGENTS.md` keep theirs, and the suite asserts they are not in
  the swept list and that they still carry the character. Their reader is the
  agent building the protocol, which is exactly what the test exempts, and it is
  where the vocabulary is defined that a catalogue of tells would otherwise flag.

  The places that still have to produce or match the character write it as a
  Unicode escape, so the guard is a flat scan with no whitelist. `index.mjs`'s
  empty-cell placeholder became one named constant, and the index it renders is
  byte-identical.

- **`specs.md` 16.2 is now *What the human reads*.** It opens with the reader
  test, the worked lists, and the exemption, then keeps everything it already
  fixed about slots, forms, and stage names. The skill set is eighteen and the
  sub-skills are three, in 16, 16.1, 29, and the conformance list.

- **The bootstrap says who a text is written for.** The `Every turn reports`
  invariant carries one clause pointing at the policy, and the governance table's
  trigger widens to agree with it. `skills/implement`'s close-out routes to the
  reconciliation section, so the obligation is reachable from the skill that
  dispatches rather than only from the policy that states it.

### Fixed

- **`skills/help` did not know about the eighteenth skill.** A skill could ship,
  be wrapped by every adapter, be named in the specification, and still be missing
  from the one artifact whose job is answering what to reach for.

  Nothing in the suite asserted anything about `help.md` at all. Something does
  now, derived from the shipped skill set rather than from a second hand-written
  list, which would be the same failure one level up with nothing catching it
  either.

## 2.6.0

AEP reaches OpenCode, and a repository driven through T3 Code knows why it
behaves the way it does.

### Added

- **An OpenCode adapter.** `--adapters opencode` writes `.opencode/skills/` and
  `.opencode/agents/`. OpenCode already found AEP's skills through its
  Claude-compatibility scan, but only while that flag was left on, and **skills
  only**. Its agents load from a config directory or from nowhere, so the four
  AEP agents reached it by no path that existed.

  Names carry an `aep-` prefix. OpenCode registers `init` and `review` as
  built-in commands before skills, and a skill whose name is already taken never
  becomes a command, so an unprefixed `review` would have been silently
  unreachable, which reads exactly like a skill nobody invoked.

- **A runtime-neutral `.agents` adapter.** `--adapters agents` writes
  `.agents/skills/`, the one location read by more than one runtime: OpenCode
  scans it, and T3 Code's picker scans it for whichever provider it is driving.

  **It is an alternative to `opencode`, not a companion.** OpenCode reads both
  locations, so asking for both loads every skill twice under one name and the
  loader keeps whichever finished first. The installer warns and writes both,
  because a repository driven through a harness with another provider can
  genuinely want it; the install skill offers one.

- **Seeds for OpenCode and T3 Code**, detected by `opencode.json` /
  `opencode.jsonc` and by `t3.json`, never by `.opencode/`, which AEP's own
  adapter creates and which would make an installation the evidence that the
  repository uses OpenCode.

  The T3 Code reference records what T3 Code is: a control surface over provider
  CLIs, defining no format of its own, so what a session gets is whatever the
  provider loads.

### Changed

- **`--adapters` takes a list.** It compared its whole value against the string
  `claude`, so every other name was silently a no-op. A user asking for a
  runtime saw a successful install and got nothing. Names now resolve before the
  first write, so a typo in the third cannot leave a half-installed tree, and
  each adapter is named in the report with its wrapper count instead of
  disappearing into a total.

- **A runtime is a row in a table rather than a function of its own.** One
  renderer walks the payload for every target. The alternative, a render
  function per runtime, would have stated the pointer contract once per
  runtime, and a stale adapter is mechanically detectable while three wordings
  of one rule drifting apart is not.

  §29.1 of the specification defines targets and shapes, including that a
  rendered tree is committed exactly where that directory is itself what a user
  registers, and that a distribution shape's reach is derived from where the
  wrapper sits rather than written out.

### Fixed

- **Every agent wrapper sent its sub-agent to a file that does not exist.** They
  said *"Then read `.aep/rules/sub-agents.md`, which binds you"*. That artifact
  moved into `policies/execution` in 2.2.0, and the installer has declared the move
  ever since. The wrappers went on naming the old path for four releases,
  so every dispatched agent was told to read nothing.

  A role definition already states what binds it, so the wrapper now names the
  role definition and nothing else.

  *Why it survived four releases: nothing compared wrapper text against an
  installed tree. The guard that now does is the point of the fix: every
  `.aep/` path a wrapper names, in prose and in frontmatter alike, must exist in
  an install.*

### Upgrading

Nothing to do. No artifact moves, no installed tree changes shape, and a
repository that never asks for a new adapter is untouched.

To pick one up: `/aep:update`, and ask for the adapter your runtime reads.
Regenerate a Claude adapter you already have, because the agent wrappers changed.

## 2.5.1

### Fixed

- **`policies/artifacts` said the opposite of what a release does.** It claimed
  every release stamps every protocol-owned artifact, and that an upgrade
  compares that field to decide whether a file came from the release. Both were
  wrong: `release.mjs` stamps only what changed, nothing anywhere reads an
  individual artifact's `aep:` for provenance, and `/update` detects a locally
  edited file by comparing content against the release it declares.

  The policy now says what is true. `aep:` is the release an artifact's content
  last changed in, `protocol.md` alone is stamped every release because the
  tree's version is read from it, and provenance is established by comparing
  content. §7 of the specification carried the same error and is corrected with
  it; §6 and §8 already said this.

  *Why it mattered: acting on the policy meant sweeping every artifact to the
  current release, which destroys the only thing the field says per artifact and
  makes the suite's stale-stamp guard true by construction.*

- **A section of the verification suite was aborting silently.** A helper was
  declared below a section that used it, so `policies` threw before its
  assertions ran, and an aborted section skips everything after the throw. It
  was hiding **14** checks. The helper moved up with the others, and the comment
  there now says why that position is not a style preference.

## 2.5.0

A monorepo can namespace its contexts by project.

### Added

- **`contexts/<project>/<area>.md`, beside `contexts/<area>.md`.** A monorepo has
  the same area in more than one project, auth in the web app and auth in the API,
  and a flat directory gave them one namespace to share. The project directory is
  where that name goes.

  *Why it needed saying rather than building: nesting already validated, already
  indexed, and already resolved as a wiki link. Nothing said so, so the capability
  was accidental. The template told authors to write `contexts/<area>.md`, the
  specification never mentioned placement, and contexts were walked rather than
  flat-listed only because nobody had passed a flag.*

- **The directory names; `paths:` scopes.** `web/auth` and `api/auth` can both be
  called `auth`, and a nested context still declares `paths:`, and nothing derives
  applicability from a directory name. A guard now proves it behaviourally: a
  nested context with no `paths:` must acquire none.

- **One project directory deep, and no more.** `validate.mjs` rejects anything
  deeper, naming the file and both legal forms. It ships in the validator rather
  than the build suite because contexts are authored in the consuming repository,
  where the build suite never runs.

### Changed

- **The bound applies to contexts alone**, deliberately. `rules/` and
  `references/` are repository-wide. A reference is picked up by whoever needs
  the tool, and a rule scopes with `paths:`, so neither has a namespace two
  projects can collide in. A limit keyed by directory would advertise a nesting
  nothing wants.

### Upgrading

Nothing to do unless you have a context nested two or more levels deep, which
nothing ever told you was legal. If you do, move it up to
`contexts/<project>/<area>.md` or flatten it. The upgrade will not touch it,
because `contexts/` is yours.

## 2.4.0

What a turn tells the human stops being invented once per skill.

### Added

- **`policies/reporting`, one shape for every turn.** Four opening slots in a
  fixed order (standing, request, assumptions, stages) and three closing ones
  (state, next, unsettled-with-how-to-settle-it). The unit is **the turn**, not
  the skill entry: one thing the human asked for produces one opening report and
  one closing block, emitted by the outermost skill, so a skill reached from
  inside another is a stage of that run rather than a second preamble.

  *Why this was worth governing: `/implement` mandated a position report,
  `/specify` a stated understanding, `/review` two fixed headings, and eleven
  skills said nothing. Every shape was invented locally, so nothing could be
  found by position, and a routing decision taken on the human's behalf was
  usually invisible.*

- **A slot with nothing in it says so**, rather than being dropped. Silence is
  indistinguishable from a check that never ran, and an omissible slot destroys
  reading by position, which was the whole benefit.

- **The closing block is a lantern, not a map.** The near next step and what is
  unsettled, with how to settle it. A turn that **stops early** carries it too:
  an empty frontier or a surfaced conflict is where it is worth the most.

- **`report: full | short` on every skill**, assigned once when the skill is
  authored by one test: does it write to the repository, dispatch a sub-agent,
  or decide on the human's behalf? Never selected during a run, so the shape is
  known before the turn starts. The two forms differ in the **stage markers**:
  the preamble is paid once per turn and a marker is paid per stage, so that is
  where the only saving worth a second form lives.

### Changed

- **Stage names are read out of each skill's own procedure**, never declared a
  second time. Seventeen numbered steps that carried no bolded lead gained one;
  `handoff`, which had no numbered steps, now carries the two it always had in
  prose, and `tdd`'s stage list is its loop rather than its loop plus its bug
  path. Exempting the two that fitted no shape was rejected. A guard that skips
  what it cannot handle passes by not looking.

- **`/implement`'s position report, `/specify`'s stated understanding and sizing
  floor** now fill slots instead of rendering shapes of their own. Nothing they
  did changed: the position script still runs on every invocation, and *nothing
  to report is still reported* survives verbatim. `/review`'s two headings and
  `/tasks`' graph are untouched, since they are output rather than a preamble.

- **The standing slot is filled with whatever a skill already verifies**, never
  with a new check. Thirteen skills read no position and none of them started.

### Upgrading

A skill you wrote yourself needs one new field: `report: full`, or
`report: short` if it neither writes, dispatches, nor decides. `validate.mjs`
fails a skill without one, and an upgrade never edits a file you own, so the
release declares a notice rather than changing it for you.

## 2.3.0

An effort's work is findable in the tracker that holds it, and AEP stops
inventing vocabulary a tracker already has.

### Added

- **An external task is attributable to its effort by a query the tracker
  answers natively.** Where tasks live in GitHub, GitLab, Jira, or anything
  else, exactly one fact has to be carried, which effort the task belongs to,
  and it has to be carried where the tracker can answer it, not in prose an agent
  reads issue by issue.

  *Why this was a hole: `policies/execution` computes the frontier from declared
  edges and forbids inferring independence from a guess. A repository whose work
  lives in a tracker had no way to ask which issues belong to an effort, so the
  rule stood with nothing behind it, and the cheapest way to satisfy it was to
  work serially and say nothing.*

- **`skills/tasks/labels`**, the procedure, reached from `/tasks` when the
  answer to *where do tasks live* is a tracker. It resolves one fact against one
  tracker, once, and records the answer so later sessions read it instead of
  working it out again.

- **Declared notices: what a release asks of the reader.** A release can now
  declare what must be *checked* when crossing it, and an upgrade reports exactly
  the notices for the releases actually being crossed. A tree already at the
  release is shown nothing; a dry run previews them; `/update` acts on each or
  reports it as outstanding.

  *Why: `MOVES` covers everything a release does to a tree, and nothing a release
  requires of the reader. That gap is not hypothetical. This very release has
  one. The reference section below is repository-owned, so an upgrade correctly
  refuses to write it, and without a notice every existing installation would get
  the new behaviour and never the section it writes into.*

  Gated by the same predicate as declared moves, so a notice and a move from one
  release cannot disagree about whether that release is being crossed. Relevance
  is two release numbers compared, never judged at runtime.

  **Not the changelog.** `CHANGELOG.md` is not payload, so a repository running
  an upgrade has never received one; shipping the whole history into every
  installation to deliver two lines is a poor trade for a filter that already
  existed. A notice is the narrow, actionable subset, and a release with nothing
  to ask of the reader declares none.

### Changed

- **`aep:` now means the release an artifact's content last changed in**, one
  meaning for both owners, and computed rather than typed. `date:` answers the
  same question by the same mechanism.

  It previously meant two things at once. Protocol-owned artifacts were swept to
  the new release every time, changed or not; repository-owned ones were left
  alone and so already recorded when they last changed. The specification
  described only the first, and nothing declared the split.

  *Why it was worth changing rather than automating: under a sweep the field said
  the same thing on every artifact, so it distinguished nothing, and an artifact
  edited without being restamped was undetectable, because a stale stamp and a
  current one were the same value. Only `protocol.md` is exempt, and it is exempt
  for a reason: it is the tree's release marker, read by the installer to decide
  which moves and notices apply.*

- **`node src/scripts/release.mjs <version>` cuts a release.** Version of record,
  stamps for what actually moved, the baseline in `src/stamps.json`, plugin
  manifest, and adapter, one command, so the steps cannot be performed in part.
  Running it twice changes nothing the second time.

  The baseline is a committed hash per shipped artifact rather than git tags:
  `verify.mjs` is the only thing that catches a broken build here, and making it
  depend on tags being present in whatever checkout runs it puts the suite at the
  mercy of how the repository was cloned.

  `verify.mjs` now compares every shipped artifact against that baseline, so
  **an edit that never got released fails by name**, the defect the old scheme
  could not see at all.

- **Native mechanism before label.** The resolution is a ladder: a first-class
  feature of the tracker, then an existing label that already serves the fact,
  then, only then, a new label, named in the style the tracker's own labels are
  named in. **A label is never created for a fact the tracker already models.**

  On a tracker that models milestones, dependencies and issue state itself, every
  fact lands on the first rung and **no label is created at all.** That is the
  intended outcome, not a degenerate one.

- **`status` and dependency edges are excluded, deliberately.** An issue's own
  state already carries open and resolved, and a second copy disagrees with the
  first as soon as somebody closes an issue from the tracker's interface. An edge
  is not set membership: a `blocked-by-42` marker has to be withdrawn when 42
  closes, and nothing in the tracker knows to do it, so it is wrong exactly when
  it matters.

- **The GitHub and GitLab references, rewritten against primary sources.** Both
  now say what the tracker models natively, which commands reach it, and where
  the gaps are.

  GitHub carries every fact itself. An effort is an issue and its tasks are that
  issue's sub-issues, gates are issue dependencies, state carries a close reason,
  and types are native, so the frontier is *computed*: one query returns the
  effort's open issues with `blockedBy` attached.

  Two gaps are stated rather than smoothed over. There is no `gh milestone`
  command, which is what makes the hierarchy the default and the milestone the
  alternative: creating a parent issue is `gh issue create`, creating a milestone
  is a drop to the REST API. And there is no `--parent` filter on `gh issue
  list`: `parent` comes back in `--json` and is narrowed client-side with `--jq`,
  *after* `gh` has truncated the page. The reference says plainly what that costs:
  a truncated page filters to a short list that reads as a complete answer.

  GitLab has neither. `glab` has no subcommand for issue links at all, and
  `blocks` / `is blocked by` are Premium and Ultimate, so the edge is carried in
  the issue description, named in the reference as a **hand-maintained
  convention rather than state**, because that is what it is. GitLab also has no
  close reason, which makes `obsolete` the one fact on either tracker with no
  native carrier, and the single place a derived label is genuinely the answer.

- **What body text does, and does not do** is now written down on the GitHub
  side. Only the closing keywords in a pull request body drive anything;
  `Blocked by #123` in a body does **nothing at all**, and `- [ ] #123` is a
  checklist item rather than a relationship.

  *Why it earned a table: it fails silently. The sentence reads correctly to
  every human who sees it, the tracker holds nothing, and the frontier query
  returns that task as ready to start.*

### Fixed

- The GitLab reference had been shipping `--description-file`, which is not among
  `glab issue create`'s flags. A seeded command the repository does not have is
  worse than no reference at all, because it will be trusted.

## 2.2.0

Governance splits into two named primitives, and the nine shipped rules become
four policies.

### Added

- **Policies, at `.aep/policies/`.** AEP's own governance, protocol-owned,
  installed verbatim, and never edited in a repository. Four ship: `authority`
  (which source wins, and which repository is yours to act on), `engineering`
  (how a claim is made, and what to do on finding you cannot make one),
  `execution` (an effort from accepted spec to landed change, sub-agents
  included), and `artifacts` (whose a file is, where it goes, what shape it
  takes).

  *Why a second directory when `owner:` already said this: `rules/` already held
  two layers, the shipped nine and whatever the repository added, separated
  only by a field inside each file. An agent listing the directory could not tell
  AEP's law from local convention without opening every file. The hierarchy in
  §10 has not changed; it was already `protocol rules → repository rules`. What
  changed is that you can now see it.*

- **Declared moves.** A release states which protocol-owned artifacts it
  relocated, and an upgrade applies them: it removes the old file, repairs links
  that pointed at it inside repository-owned artifacts, and reports every
  removal, repair, and collision. A move is not a retirement. The content still
  exists, and leaving the old file would govern a repository with two copies of
  one text, both of which resolve.

  This is the **only** circumstance in which an upgrade writes into a file the
  repository owns. It is confined to the declared targets, only where the source
  path is now vacant, and only the link target changes.

### Changed

- **Rules are now repository-owned, exclusively.** `rules/` ships nothing and
  arrives holding only the version-control seed. `policies/` admits only
  `owner: protocol` and `rules/` only `owner: repository`, the one place a
  directory constrains ownership, and it does not weaken the rule that ownership
  is read off the declared field: an installer still reads the field before
  overwriting anything, so a misplaced file is **preserved and then reported**,
  never silently corrected.

- **A repository cannot author a policy.** However non-negotiable a local
  constraint is, it is a rule. The moment the directory admits either owner,
  reading it tells an agent nothing.

- **Rigidity is authority, not loading.** A policy outranks every rule and cannot
  be edited, but it is selected by its `use-when` exactly like any other
  conditional artifact. Nothing became always-on.

- **Nine rules became four policies**, grouped by the moment they fire rather
  than by subject. Two of the merges were already visible in the old text:
  `evidence` opened by conceding that *how a claim is made at all* belonged to
  `engineering`, and `ownership` closed by handing the reader to `artifacts`. A
  rule that must point at another rule to be complete is one file split in two.

  The cost, recorded because it was priced rather than missed: merging drops
  `mode:` from all four, since each union covered six or seven of the eight. It
  is honest for `engineering`, whose trigger already fired in modes its `mode:`
  did not list, and least honest for `execution`, whose sub-agent half is
  genuinely narrow.

### Migration

Existing 2.1.x trees upgrade in place. The nine rule files are removed, links
are repaired, and anything the repository owns is untouched. Read the report.

**`policy` means the opposite of what it meant in 1.x.** A 1.x policy was the
repository's, derived per repository; an AEP policy is protocol law, identical
everywhere. So a 1.x `policies/<concern>.md` converts to a **rule**, never to a
policy, because converting one the other way would hand the repository's own decisions
to the protocol, and the next upgrade would overwrite them. 1.x detection stays
scoped to the runtime's own directory, so `.aep/policies/` never reads as 1.x.

## 2.1.1

A link that only resolved on the machine that wrote it, and one field that now
answers one question.

### Changed

- **`aep:` is the release an artifact ships in, and every release stamps every
  protocol-owned artifact**, reversing the 2.1.0 decision below, which made the
  field the release that *last changed* the artifact. Both readings cannot hold
  at once, so this supersedes it rather than sitting beside it.

  The comparison an upgrade actually makes is *did this artifact come from the
  release the tree declares*, one question, answered by equality. Per-artifact
  provenance answered a different question and made the first one unanswerable,
  since a legitimately old stamp and a file the installation never received were
  the same value. Provenance is what this changelog and the git history are for.

  `verify.mjs` enforces it as equality rather than a range: a stamp behind the
  release now fails exactly as a stamp ahead of it always did. Confirmed to fire
  before landing.

### Fixed

- **The prototype skill and mode no longer link to `worktrees/`.** It was the one
  link in the distribution pointing at a gitignored, per-clone directory, so it
  resolved wherever an install had created the empty directory and resolved to
  nothing in every fresh clone, passing locally and failing in CI. The path is
  stated as text; there was nothing to link to, and creating something to satisfy
  a link is what a dangling link must never cause.

## 2.1.0

A repository is met by a reference for every tool it actually runs.

### Added

- **A wide reference catalogue.** Fifty-three tools join the ten 2.0.0 shipped,
  each gated on that tool's own evidence: the JavaScript and TypeScript
  toolchain, test runners, bundlers, monorepo orchestration, application
  frameworks, desktop and mobile shells, the Rust, Go, Python, Ruby, PHP, JVM,
  .NET and Nix toolchains, database and schema tooling, containers,
  infrastructure and deployment targets, release automation, task runners, and
  git hooks.

  Ten references left most repositories with a nearly empty `references/`, which
  is where an agent starts guessing invocations, the failure references exist to
  prevent. Breadth is safe because the detector decides: a repository receives a
  starting point only for what it demonstrably runs, and each still opens by
  saying it is a draft.

  Each leads with the hazard that tool actually presents rather than its feature
  list: a cached task that ran nothing, a `--remote` flag one word from real
  data, a generated migration that drops a column, a `--fix` that rewrites files
  nobody reviewed.

### Changed

- **The seed manifest takes a `reference` helper**, so a seed is one line and
  the catalogue reads as a catalogue.
- **`aep:` is enforced as the release that last changed an artifact**, rather
  than as the current one. Every payload artifact and seed must declare a real
  release no newer than the one being built; only what a release touches is
  restamped. A blanket stamp would make every artifact look changed on every
  release, which destroys the comparison an upgrade makes.
- **`protocol.md` is the exception, and is now specified as one.** Every release
  stamps it, because it is what an installed tree declares its release *as*. The
  index reads the version from there and `/update` compares it. The suite
  asserts both halves.
- **`/update`'s field mapping no longer names a literal release.** A migration
  stamps converted artifacts with the release it just installed, read from the
  `protocol.md` it wrote.

### Fixed

- **Three gaps in the verification suite**, each confirmed to fire before
  landing: a seed file the manifest declares nowhere, shipped and installed
  nowhere, and invisible because the tree looks complete; a detector whose
  `paths` are empty, which reads as gated and behaves as retired; and any
  reference installing into a repository that shows no evidence of its tool. The
  last replaces a hand-written check naming two references, which would not have
  scaled past them.

## 2.0.0

A rewrite of the framework. AEP 1.x was a Claude Code skill framework rooted in
`.claude/`; 2.0 is an agent-agnostic filesystem protocol rooted in `.aep/`. The
framework is replaced; a repository's own knowledge is converted across.

**No 1.x file upgrades in place, and this is deliberate.** The two architectures
disagree about where state lives, what governs, and how knowledge is selected, so
converting 1.x's framework files would have carried its shape into a design that
exists because that shape was wrong.

What does move is everything 2.0 has a representation for. `/update` recognises a
1.x layout by content, installs 2.0 fresh, and **converts**: contexts, tool
guides, specs, tickets and their states, evidence, repository-authored rules,
and the repository content 1.x kept *inside* framework-owned files, which is the
part a migration loses most easily. A file is dropped only where this release
ships the thing it was, never for having declared `owner: framework`.

Every derivable field is derived, including `date` from the file's own history;
`use-when` is proposed and flagged, because it is the one field nothing can
compute. Nothing is deleted, every collision stops, and the result passes
`validate.mjs` with no exemption. `skills/update/migration.md` has the mapping.

### Added

- **`.aep/` as the single canonical location.** Every runtime, whether Claude Code,
  Codex, Cursor, or another, reaches the same files through an adapter. A
  repository never carries one AEP state per agent.
- **Applicability metadata on every artifact.** `use-when`, `paths`, and `mode`
  decide what loads, so knowledge is selected by relevance rather than by stage.
- **A declared ownership boundary.** `owner: protocol` installs verbatim and is
  replaced by upgrades; `owner: repository` is preserved. Ownership is read off
  the declared field, never inferred from a path.
- **Seeds**, repository-owned starting points installed once, only where their
  evidence is detected: a version-control rule, a repository context, an
  entrypoint, and references for git, GitHub, GitLab, Graphite, pnpm, npm, yarn,
  Bun, Docker, and Make.
- **Templates** for every artifact kind, so a new rule, reference, context,
  spec, ticket, or role starts from the shape it must hold.
- **Skill notes**, depth at `skills/<skill>/<note>.md`, reached by link from the
  skill that owns it and paid for only by the run that takes that branch. The
  skill file stays what is true on every invocation; UI and logic prototyping,
  test and mocking judgement, the fallback smell vocabulary, module depth and
  designing twice, bug diagnosis, brief writing, conflict resolution, declining a
  request, the survey report, and the 1.x migration all live there.
- **A derived index**, regenerable byte-identically, gaining a tickets section
  exactly when local tickets exist.
- **A verification suite** asserting the shipped surfaces against `specs.md`,
  including a fixture install that proves the produced tree validates, and a
  seeded failure proving the harness can still fail.

### Changed

- **One governance layer.** Policies are gone; rules are the only one, each
  loading on its own trigger. What holds on every turn lives in the bootstrap
  instead, so no norm has two homes.
- **One spec file per effort.** `spec.md` evolves from WHAT/WHY to WHAT/WHY/HOW.
- **Scripts are JavaScript**, dependency-free ESM named `.mjs` so a consuming
  repository's `package.json` cannot change how they parse. `verify.ps1` is
  retired, and verification now covers the shipped surfaces only.
- **Everything that ships lives under `src/`.**

### Removed

- `.claude/` as canonical state, demoted to an adapter.
- Policies, the decisions database, `tools/`, the stage→dependency table, the
  boot-tier budget, discussions as an artifact kind, mandatory local tickets, and
  `plan.md`. `specs.md` §33 lists each with what replaced it.
- **Sub-agent fan-out.** A task is never split across children; independence is
  read off declared edges, never inferred. A task too large for one child is too
  large, and returns to `/tasks`.
- The third-party `NOTICE`. 2.0 vendors no upstream text, so no licence
  condition attaches to it. See `specs.md` §34, which also states what happens
  the moment that stops being true.
