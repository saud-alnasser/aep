---
when: the stage, the users or the goals of a project are set or move, it goes live or public, or a change touches saved data or something others rely on
---
# How far along it is

The stage says what a mistake would cost, and whom. It adds no step; it changes what the work takes for granted.

- **Pre-alpha,** an early try-out, for the person alone. Change anything, throw code away. Leave out support for old versions, settings for later, most tests. Proof: it starts, and they tried it.
- **Alpha,** it may break, and the few who are there know it. Breaking something is fine, and is said: "files saved before no longer open". Proof: the core's tests, and a look.
- **Beta,** people begin to rely on it. Faults go before features. What is saved is kept, or moved with care; nothing breaks without a reason and a word before. Proof: all tests, and **old data opened with the new version.**
- **Production,** people depend on it. Small updates, no big rewrite in one step; old data and settings go on working; a removal is announced one version ahead, and until then both ways work. Proof: all of that, and the way back was tried.

## What no stage takes away

The person's own saved data is data, also when they are the only one who uses it. No key stands in a file.

## The lines in `.aep/project.md`

    - format: 1
    - stage: beta since 2027-01-03; voice: pre-alpha
    - users: none since 2027-01-03
    - check: npm test
    - try: http://localhost:5173/ with `npm run dev`

- **`format`** says how the files in `.aep/` are to be read, and nothing about anybody's release of AEP. Yours is 1. An older one is read as it stands.
- A part may be at another stage than the whole. **Users** means anyone but the person, testers too. A beta may have none.
- **They say how it is, or what you see does.** A README, the rules, a shop that takes orders: write the line with the date, and say so. Two things only they decide: that it goes live or public, which their order to
  launch it says as well, and your own idea to loosen a line so that more goes in without them.
- **Not written?** Look: version tags, releases, a deploy, something live, stars and issues by others, saved data. Others use it: it counts as used. Nothing shows anybody: it is as it looks, and you write that down.
  Ask nobody. Where main has these lines, a branch that changes them is still judged by main's.
- **`auto-merge`** only where it differs from the table below: the highest risk that goes in by itself, as the person wants it. Stricter than the table it always counts; higher only where the project is live and used and main only collects. `none`: each merge asks. A program reads this line alone.
- **`release`** only where the program can't see it: `every merge`, when what is in main is with the people at once; `own step`, when main collects and something else puts it out; `none`. It reads the checks on GitHub by itself: a deploy at each push to main, a release pull request, a tag.
- **`check`** is the one command that says whether a change may go into main, under ten minutes. You find it out and write it yourself, once you saw it pass; it counts from main on. A change never makes it weaker; a test that follows a changed wish isn't. Run it as the start of the chat says: then a program holds a merge or a push to main until it passed on those very files. A check that GitHub never began counts for nothing, and this one decides.
- **`try`** is where the newest state in main can be opened, for the play button of the board: a web address, or an HTML file or a picture inside the project. Leave it out where neither is there. An address on this computer gets the command that starts the app, in just the form above. The board shows the person that command and starts it once they allowed it, so it stays in the foreground, needs no second step and uses made-up data.
- What can be seen no longer fits the lines: set them right, and say so.

## What goes into main by itself

First: whose project is it? Somebody else's asks, unless its own rules let a risk in. Theirs, or one they look after (`~/.aep/mine.md`):

| | nobody uses it | others use it |
| --- | --- | --- |
| **not live yet** | low, medium, high | low, medium |
| **live** | low | none; low where main only collects |

- Live is production. Alpha and beta are not.
- **A merge that only collects in main reaches nobody yet:** the release does, and it asks. Live, used, and each merge goes online at once: then the merge is the release. So it is at any stage where what goes out can't be taken back, such as a version of a package.
- A change to nothing but files under `.aep/` reaches nobody and goes in, but for its rules and `project.md`, which count by their risk, and unless each merge asks or puts something out for good.
- "Asks" means: unless they ordered it. "Put it live" covers the merge that does it.
- A check that failed stops a merge in every field.
- Something this doesn't name: could people who use it meet a problem? That decides, not caution.

## Goals

Under `## goals` in the same file: three to five lines on how one sees that the project goes well, and where useful its parts. Such as: "A guest orders in under a minute." "The shop never sells what it doesn't have."

- Draft them from what is there, and the person corrects them.
- A guide, never a score: nobody works so that the number looks good. What one iteration must do stands in its finish line, `work/finish-line.md`.

## When it goes live

From then on things break while nobody works on it: main, a package with a security hole, errors that users meet. Offer once a scheduled task of Claude's that looks at these, and say what each look costs. It reports, and changes nothing by itself. How often goes by how serious the project is: none for a try-out, once a week or a month where people use it, daily only where a day's delay hurts. In someone else's project only what its rules ask for.

## A project that turns public

All its files and its whole history are searched first, for keys, private words and names. What was found once in the history stays readable there: the person decides whether the history goes along.

## In someone else's project

Read it from their releases and rules, fresh for each job; unclear counts as production. They use AEP: their own lines count, and you never change them.
