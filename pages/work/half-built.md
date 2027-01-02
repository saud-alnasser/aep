---
when: a project that already does something gets its first finish line, moves up in AEP, or has old plans
---
# A project that is already on its way

**How sure:** tried on invented projects only.

When this is done it looks as if it had begun with a finish line. Its stage, its goals and its users stay as they
are. One job, and its product isn't changed by it. It can stop after every area and every document and go on another day: its page
says which are done, and each is committed. It is the same from version 5, after its move (`node <AEP>/setup.mjs --from-5 <project>`), and from an early 6.
Someone else's project: only read, and its pages stand outside it (`work/someone-elses-project.md`); of their documents and issues
nothing is taken apart. Nothing is posted, closed or labelled there.

1. **What it does:** `.aep/features/`, a page for each feature, from the product and its code as the end of `<AEP>/forms/features.md` says. An old list
   or spec is a hint where to look and no proof: what it calls done is tried, or has a test that you read and that passes.
   An early `.aep/features.md`, or its like, becomes pages line by line, each with its proof as the form says; its iterations go to `iterations.md`.
   Pages of 6.3.0 that lie flat with a line `area:` move into a folder of that name, and the line goes.
   Each one is checked and gets a clear end: it works, and has its proof; or it doesn't, or only half, and is a line in
   `finish.md` that says what is missing. Helpers can each take an area.
   Then `.aep/iterations.md`, from tags, releases and the changelog: what went out, when, and what it gave. Which version a feature
   came in only where that is written somewhere.
2. **What is still to come:** a draft of `.aep/finish.md`, the iteration after what went out last, from what the person already agreed to, open jobs and open
   issues. What they ticked off or accepted before stays decided: ask nothing again. Points of an old spec that
   were never built go under `next` or `someday`, unless they were promised for now. Open jobs keep their page, and
   say which line they `serve`.
3. **Old documents,** and every file under `.aep/`. List each: specs, plans, lists, reports, old efforts, rules, notes. Take one after another and bring
   each thing that still holds to its one place:

   | It says | It goes to |
   | --- | --- |
   | what the product does | the page of that feature, with its proof |
   | what it shall do | a line, `next` or `someday` in `finish.md` |
   | how it must be built or look | the project's rules, or the design page its rules name |
   | why something was decided, or what was hard to find out | a note; an `about:` in it goes |
   | what only retells the code | nowhere |
   | how something must behave in detail | a test named after it; until there is one, a note |
   | what is over, or was replaced | nowhere: Git keeps it |

   Then the document goes. What people outside need stays: a README, help, an agreement, a law, an interface that others build
   on, and a spec the person or the project's rules want kept. What points to a document that goes is set right, tests
   and instructions for agents too.
4. **Issues and pull requests,** in their own project. Read the closed ones for what was promised and decided; leave them as they are.
   Each open one is held against the two lists:

   | The open one | becomes |
   | --- | --- |
   | an issue whose wish works now | closed, with a sentence that names the proof |
   | an issue that is still wanted | a line in `finish.md` that names it; it stays open |
   | an issue that nobody wants any more, or twice | on the list for their yes |
   | a pull request of theirs that still fits | a job with a page, brought up to the newest main |
   | a pull request that main has overtaken | closed, and its branch kept, once you saw that nothing in it is missing |

   What others wrote or wait for is answered only after the person's yes: put all of those in one list. Labels stay.
5. **Show that nothing was lost:** in the chat and on the job's page one line for each document: what in it still held and
   where it is now, or that nothing did. A fresh agent takes the old documents from Git and looks for what has no place.
   You can't tell if something still holds: keep it, as a note that says so, and ask about all of those at once.
6. **They correct the draft.** Show the iteration's lines short, and what you assumed. Until they agreed it is a draft, and work
   they already ordered goes on.

**Once a move to a newer AEP is in main, the project's Board in Claude** is put up, or renewed at the address it has: `node "<AEP>/lib/feed.mjs"`, run in the
project's folder, says how. `job.mjs done` names it where it is due.

Deleting a file that is committed can be taken back. One that Git doesn't have is saved first, or stays.
