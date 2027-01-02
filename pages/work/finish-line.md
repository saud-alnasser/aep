---
when: a product or work of several jobs begins, or has `.aep/finish.md`: a wish, another order, something to leave out, closing an iteration, "how far is it?"
---
# The finish line

**An iteration is what you and the person agreed on:** one goal, the few things that are true when it is reached, what is not in it, and the
version it goes out as. It never says how the work is done, into which jobs it is cut, or in which order: that is yours, and may change each day.

Three pages hold it, each fact in one of them, in the form of `<AEP>/forms/finish.md` and `<AEP>/forms/features.md`. Programs and the Board read them:

- `.aep/finish.md`, the iteration now, and what comes later.
- `.aep/features/<area>/<short-name>.md`, a page for each thing the product does. Open only what you touch:
  `node "<AEP>/lib/finish.mjs" <folder> --features [area]` lists them.
- `.aep/iterations.md`, a line for each accepted iteration and the version it went out as.

Write no other spec for yourself. A README or a guide is for people, and is set right in the same change. A contract or another text from outside that says what must be built stays
as it is. A small fix touches none of these but a feature's page that it makes untrue.

## Agreeing on it

Find out who it is for, what they do with it, how it feels and what is out. Ask only where two answers make clearly different products; the rest you assume, and say so. Something real to try, the
riskiest part first, tells both of you more than questions do.

They come with the goal; you bring what they didn't name. Go through it as each kind of user, from the first day to the last, and look at comparable products. What a user would expect, and is small, you add and
say why. What is large, outside the goal or only nice, or brings a cost, a permission, data about people or an outside service, you ask about.

**They see all lines before they are built,** yours under "I added", and what is left out, in one short message that asks whether that is it. Answers to your questions aren't that yes yet. Small
enough to try soon; the next one rough, someday a list. "Go on" to a part whose lines they have seen is the yes to it.

**It becomes a version of the product,** counted as the product itself counts: `becomes:` names it, by its tags, its releases and where it keeps its number. None yet: `major.minor.patch`. You
propose it, and it is fixed when it is out; the iteration's own number, 1, 2, 3, never changes. It is to reach another stage: `becomes: 1.3.0, beta`, and `stage:` in `.aep/project.md` moves when it is out. A repair in between has no
iteration. What carries no number, such as a report, leaves the line out.

## While it is built

The goal stands; the lines move when they say so. What they say is in the file in the turn they said it.

| They say, or you find | It means |
| --- | --- |
| a new wish | under `next`, said in a line, no question. Nobody could do the main task without it: recommend it for now |
| "now", or "do this first" | a line of this iteration; say the old and the new count |
| "do all the rest" | also what they asked for themselves under `next` |
| it is broken | `broken` at its line, repaired before anything new |
| it should be different | the line changes, was / is, and its tick goes |
| leave it out, or close now | to `next` or `someday`, and you say what will be missing |
| "how far are we?" | `node "<AEP>/lib/finish.mjs" <folder>`, then what waits for them. Never from memory |
| "show me the board" | `node "<AEP>/board.mjs" <folder> --open`, and the address it prints. It follows the files by itself. In Claude, or on the phone: `work/private-page.md` |

- An idea of your own goes under `next` or `someday`. What came in without a word all the same gets its line, `Added: <why>`, so that they see it and can have it taken out.
- A line is ticked in the change that brings it into main, with what showed it.
- They can try something: show it. More was added than finished since the last look: say so, and recommend what to leave out.

## What was accepted stays

A feature is a promise; its code isn't. Its tests hold it, and its page says what is true now. Nobody lets one drift: whoever changes what somebody can do makes its page true in the same change, with the proof anew, and
`second-reader` looks at that last.

- It changes or goes because of a new line: the line says `Changes: <feature>, was …, is …` or `taken out, because …`, and they agree to it with the iteration. The page is rewritten or deleted in that change.
- An old test fails and no line names it: the new change is wrong, not the test.
- Somebody uses it: they are told. Others build on it: a new number, and a warning before the old way goes.

## Closing it

It is reached when each line is true in the product, and what was accepted before still is. Somebody fresh uses it as its people would, and lays the product beside the feature pages, as `<AEP>/forms/features.md` says.
Lost data, a leak, wrong money or a wrong answer without a word is repaired first. Every other fault is repaired or stands under `next`.

Then the person hears what was found and what they can try, and accepts it. Each line becomes a page in `features/`, and the iteration a line in `iterations.md`; its `next` is a draft until they agree to it.
It goes out under its number: their "release it" covers both. Out: the line says `out as 1.3.0, alpha`, the stage it came out in, and `Opens:` where this very version can still be opened later.

Between two iterations a single wish is a job, and its feature gets its page right away.
