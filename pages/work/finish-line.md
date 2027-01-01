---
when: a product or work of several jobs begins, or has `.aep/finish.md`: a wish, another order, something to leave out, closing an iteration, "how far is it?"
---
# The finish line

**How sure:** the parts are what teams that ship with agents report; the whole is ours, tried on invented projects only.

This page says what is true at the end, never how you work or in how many jobs. These pages hold it, each
fact in one of them, in the form of `<AEP>/forms/finish.md` and `<AEP>/forms/features.md`:

- `.aep/finish.md`, the iteration now: its goal, its lines, its limits, and what comes later.
- `.aep/features/<area>/<short-name>.md`, a page for each feature it has now, from iterations that were accepted. Look at the folders first and
  open only what you touch. Nobody keeps a list: `node "<AEP>/lib/finish.mjs" <folder> --features [area]` writes one.
- `.aep/iterations.md`, a line for each accepted iteration and the version it went out as.

Agents work from these, the notes and the rules, and write no other spec for themselves. A README, a guide or the description of an
interface is for people: set right in the same change. What lays down from outside what must be built, such as a contract, stays as it is and is
read when an iteration is planned. A small fix or a try-out touches none of it: its job names the iteration it goes out with, and the Board shows several small ones as one card.

## From an idea to an iteration they agreed to

1. **Ask little.** Three questions at a time at most, about who it is for, what they do with it, how it feels
   and what is out. Only where two answers make clearly different products and you can't find it out,
   each with what you would do. Technique is yours. The rest you say: "I assumed …".
2. **Something to try, early:** the riskiest part, real from start to end. They learn from it what they want,
   and it sets the pattern for the rest. It isn't the size of the product.
3. **Find what they didn't name.** Go through it as each kind of user, from the first day to the last; look at
   comparable products and at what this kind always needs.
   - *You add it yourself* when a user would expect it, it fits goal and limits, it is small, and it brings no new
     cost, permission, data about people or outside service. Each stands under "I added", with its reason.
   - *You ask* when it is a gimmick, nice to have, outside the goal or large, or brings one of those four.
4. **They see the lines and agree to them before they are built:** all of this iteration, yours under "I added", and
   what you leave out, short, in one message that ends with the question whether that is it. Their answers to your questions aren't
   that yes yet; only the piece of point 2 may come before it. After it `finish.md` is written, committed before anything else is built. This iteration exact, the next one rough, someday a list.
   Small enough to try soon: the least that is whole for its users.
   "Go on" to a part whose lines they have seen is the yes to it, even seen as the rough next one: say what you add, take the likely answer to
   what is open, and build. Only what 1 and 3 have you ask holds it.

**An iteration becomes a version of the product,** the one that really goes out. `becomes:` names it as the product itself
counts: look at its tags, its releases and where it keeps its number, and go on in that way. It has none yet: `major.minor.patch`. From
1.0 on a break of what people rely on, or a wholly new stage, moves the first number, something new the middle one, a repair the last. Below 1.0 a
break or a large step moves the middle one, all else the last. You propose that number, and it is fixed when it is out; the
iteration's own, 1, 2, 3, never changes. It is to reach another stage: `becomes: 1.3.0, beta`, and `stage:` in `.aep/project.md` moves when it is out. A repair in between has no iteration of its own. What carries no number, such as a report,
leaves the line out. The person may well say "version" for both.

What they can't say yet is no stop: take the likely answer, say so, and let the first piece show it.

## While it is built

No new feature comes in by your own hand any more. A forgotten small part of an agreed line you make, and say
so. A new idea of yours goes under `next` or `someday`, and is recommended at the next look.
What came in without a word `second-reader` names as `unsaid:`. Before the merge you write it down without a question, a line with
`Added: <why>` and its proof, so that they see it and can have it taken out.

| They say, or you find | You do |
| --- | --- |
| a new wish | under `next`, said in a line, no question. Nobody could do the main task without it, or it isn't safe: recommend it for now |
| "now" | a line in this iteration; say the old and the new count |
| "do all the rest" | what they asked for themselves under `next` too, not only what is open here |
| "do this first" | to the top, as a line of this iteration if it is none. Nearly done work is finished first; else commit it on its branch with its next step, and come back to it after |
| it is broken | `broken` at its line, repaired before anything new; the count stays |
| it should be different | change the line, was / is, and take its tick off. New words: also in `serves:` of its jobs, done ones too |
| leave it out, or close now | to `next` or `someday` with the reason; say what will be missing |
| "how far are we?" | `node "<AEP>/lib/finish.mjs" <folder>`, then what is in repair, what comes next and what waits for them. Never from memory |
| "show me the board" | `node "<AEP>/board.mjs" <folder> --open`, for the project this chat works in, and give them the address it prints. `--open` opens it in their browser: only for this row, never to try something. It follows the files by itself: never write to it, refresh it or look at it for them. In Claude, or on the phone: `work/private-page.md` |

- A wish is in the file in the turn it was said. The change goes in at once by itself, or, where main is
  protected, with the next pull request; drop no branch that holds one.
- **Jobs:** each can go into main alone and somebody can see it work, so cut by what people get, never by
  layers. The riskiest first, then what others wait for; side by side where they don't touch the same
  files. Only the next few have a page; it says which line it `serves`, and `needs you` while
  something waits for them, such as a thing to try.
- A line is ticked in the change that brings it into main, with what showed it. Two changes met there:
  take the newest main and keep both.
- **After each part they can try,** show it, and propose at most a few changes: in, out or swapped, with the
  reason. More was added than finished since the last look: say so, and recommend to close, swap or go on.

## Done is done, and is changed on purpose

What was accepted is a promise; its code isn't. Its tests hold it. Whoever changes a feature reads its page again, checks it again, and writes
its proof anew: what came out, and the day.

- You touch it and it behaves the same: free, its old tests as they were.
- A new line has to change it: the line says `Changes: <feature>, was …, is …`, and they agree to it with
  the iteration. The same change rewrites its page, and its old test.
- A feature goes: a line says `Changes: <feature>, taken out, because …`, and the same change deletes its page. A reason worth keeping is a note.
- Found only while building: small, needed for an agreed line, and nobody loses anything: do it, and say was /
  is. It takes something away, touches saved data or money, or could sensibly go two ways: ask once.
- An old test fails and no line names it: the new change is wrong, not the test.
- Somebody uses it: they are told. Others build on it: a new number, and a warning before the old way goes.

## Closing an iteration

1. Nothing new comes in. Fresh agents use it as its people would, from the first day on, and try again each
   accepted feature that was touched. What has a test isn't tried by hand.
2. Hold the product against the features, as `<AEP>/forms/features.md` says.
3. Repair. Lost data, a leak, wrong money or a wrong answer without a word always holds it up. Every other fault is
   repaired or put under `next`; none stays undecided.
4. **They try it and accept it.** "Close it" starts all this and accepts nothing: they first hear what was found, and what
   they can try. Then each ticked line becomes a page in `features/`, but for one that says `Changes:`, whose page is right already, with
   a line for the iteration in `iterations.md`, and `next` is a draft until they say that it starts.
5. **It goes out,** under its number, which stands where the product keeps it; then its line in `iterations.md` says
   `out as`, with the stage it came out in, `out as 1.3.0, alpha`, and `Opens:` where this very version can still be opened later, if it can. Putting it out needs a yes of its own where nothing lets it go by itself: ask for both at once. Accepted and not out yet: say so.

Between two iterations a single wish is done as a job, and gets its page right away,
with the version it came in.
