---
when: the stage, the users or the goals of a project are set, moved or unclear, or a change touches saved data or something others rely on
---
# How far along it is

**How sure:** written from sources and practice; no test job has used this page yet.

A way of working says how you find out if something is right. The stage says what a mistake would cost, and whom.

- **Pre-alpha,** an early try-out. Who is there: the person. Change anything, throw code away, show something soon. Leave out: support for old versions, settings for later, most tests. Proof: it starts, and they tried it.
- **Alpha,** it may break. Who is there: a few who know that. Tests for the core. Breaking something is fine, and is said. Leave out: polish, support for old versions. Proof: the core's tests, and a look.
- **Beta,** nearly there. Who is there: people who begin to rely on it. Faults go before features. What is saved is kept, or moved with care. Leave out: breaking changes without a reason and a word before. Proof: all tests, and **old data opened with the new version.**
- **Production,** in real use. Who is there: people who depend on it. Small updates; old data and settings go on working; a removal is announced one version ahead. Leave out: big rewrites in one step. Proof: all of that, and the way back was tried.

It adds no step. It changes what the work takes for granted and what a merge needs.

## The same request at four stages

"Call it customer, not client, everywhere."

- Pre-alpha: renamed everywhere, the saved test data too.
- Alpha: renamed, the core's tests run, and one line says that old files no longer open.
- Beta: renamed on the screens. Saved files are moved over, and an old one is opened to prove it.
- Production: the screens change now. Inside, both names work for one version, the old one is announced as leaving, and the way back is tried.

## What no stage takes away

The person's own saved data is data, also when they are the only one who uses it. No key stands in a file. What cannot be undone waits for them.

## The lines in `.aep/project.md`

    - format: 1
    - stage: beta since 2027-01-03; voice: pre-alpha
    - users: none since 2027-01-03
    - check: npm test
    - try: http://localhost:5173/ with `npm run dev`

- **`format`** says how the files in `.aep/` are to be read, and nothing about anybody's release of AEP. Yours is 1: write it when you make the file. Is there a `~/.aep/projects.md`, and the project is the person's own? Then add its line there, `- <name>: <folder>`, at its first job, and say so. An older or the same one is read as it stands. Only the project's owner moves a shared project to a newer one.
- A part may be at another stage than the whole. **Users** means anyone but the person, testers too. A beta may have none.
- **You propose, only the person moves it,** forward or back. Write a line after they answered, with the date, never their words. A change that lets more in by itself, in these lines or in a rule about a yes, keys or releases, waits for them whatever its risk, also when it touches nothing outside `.aep/`: `node "<AEP>/lib/merge.mjs" <folder> <risk>` says so, and so does the check. Of changed rules it shows you the lines, and you say whether one loosens something; only then you ask.
- **Not written?** Then it counts as live and used, also when nothing shows a user: unknown is never "nobody". What the README or the rules say counts as said: write the lines; the merge that brings them in asks, once. Else ask once for both, in larger work with your other questions, never in a small fix, and write them after the answer. Only a project that holds nothing yet, no more than a few lines of README, is neither; it is pre-alpha. Where main has these lines, a branch that changes them is still judged by main's.
- **`auto-merge`** only where it differs from the table below: the highest risk that goes in by itself. Stricter than the table it always counts: `medium` where high risk shall wait, `low` where medium too. A program reads this line alone, so a rule in words that wants a risk to wait needs it too. Higher than the table it counts where the project is live and used and main only collects. Where a merge goes out at once it lets in only what changes nothing but files under `.aep/`. `none`: each merge asks. Only the person sets it. Don't copy the table into a project: AEP brings it along.
- **`release`** only where the program can't see it: `every merge`, when what is in main is with the people at once; `own step`, when main collects and something else puts it out; `none`. It reads the checks on GitHub by itself: a deploy at each push to main, a release pull request, a tag.
- **`check`** is the one command that says whether a change may go into main, under ten minutes. You find it out and write it yourself, once you saw it pass; it counts from main on. A change never makes it weaker; a test that follows a changed wish isn't. Run it as the start of the chat says: then a program holds a merge or a push to main until it passed on those very files. A check that GitHub never began counts for nothing, and this one decides.
- **`try`** is where the newest state in main can be opened, for the play button of the board: a web address, or an HTML file or a picture inside the project. Leave it out where neither is there. An address on this computer gets the command that starts the app, in just the form above. The board shows the person that command and starts it once they allowed it, so it stays in the foreground, needs no second step and uses made-up data.
- Look at what can be seen: tags, version number, releases, something live, stars, downloads and issues by others, saved data and migrations. When that no longer fits the lines, say so once.

## What goes into main by itself

First: whose project is it? Somebody else's asks, unless its own rules let a risk in. Theirs, or one they look after (`~/.aep/mine.md`):

| | nobody uses it | others use it |
| --- | --- | --- |
| **not live yet** | low, medium, high | low, medium |
| **live** | low | none; low where main only collects |

- Live is production. Alpha and beta are not.
- **A merge that only collects in main reaches nobody yet:** the release does, and it asks. Live, used, and each merge goes online at once: then the merge is the release, and it asks, a small one too. So it does where nothing shows how main reaches people: write `release`. It asks at any stage, whatever it changes, where what goes out can't be taken back, such as a version of a package.
- Before the table: what can't be undone, money, keys and access wait everywhere. High is something else: broad, yet it can be taken back.
- A check that failed stops a merge in every field.
- Something this doesn't name: would it reach people who use it, and could they meet a problem? That decides, not caution.

## Goals

Under `## goals` in the same file: three to five lines on how one sees that the project goes well, and where useful its parts. Such as: "A guest orders in under a minute." "The shop never sells what it doesn't have."

- Draft them from what is there, and the person corrects them. A change to them waits for the person.
- A guide, never a score: nobody works so that the number looks good. What one iteration must do stands in its finish line, `work/finish-line.md`.
- A job says which goal it serves. It serves none: say so in a line, and go on.

## When it goes live

From then on things break while nobody works on it: main, a package with a security hole, errors that users meet. Offer once a scheduled task of Claude's that looks at these, and say what each look costs. It reports, and changes nothing by itself. How often goes by how serious the project is: none for a try-out, once a week or a month where people use it, daily only where a day's delay hurts. In someone else's project only what its rules ask for.

## A project that turns public

All its files and its whole history are searched first, for keys, private words and names. What was found once in the history stays readable there: the person decides whether the history goes along.

## In someone else's project

Read it from their releases and rules, fresh for each job. Ask nobody: unclear counts as production. If they use AEP, their own lines count, and you never change them: sending waits for the person's yes, always; after that it merges by the `auto-merge` in their main. Without one it waits, unless their rules say otherwise.
