# Our own files in AEP's form

## goal

Who opens `.aep/` finds what AEP does, what it did before and what comes next, as if it had been built with a finish line from the start.

- Each thing a person gets has one page, with its proof or the word that it has none.
- The specification is gone, and nothing that still holds went with it.

- serves: A project that was half built is moved without loss
- release: 6.3.2

## limits

- AEP itself isn't changed. The finished efforts stay as they are. `product.md` is the person's: only proposed.

## decisions

- 2027-01-01, the person: every project comes to this as if built with it from the beginning, with every feature, iteration and job it had.
- 2027-01-01: versions 1 to 5 are one iteration. Their releases stand in the changelog from 2.0.0, before that in Git, and none of their features is in the product.
- 2027-01-01: iteration 6 is a draft. Its lines come from what was left open in 6.3 and from issues 106 and 83.

## done

Where what held in `specs.md` is now:

| Part | Now |
| --- | --- |
| what each part does | its page in `.aep/features/` |
| how sure each part is, what was tried | `.aep/notes/trials.md` |
| why it is so | `.aep/notes/decisions.md` |
| how it behaves in detail | the tests, which are named after it |
| who is told what, and when to release | was in `.aep/rules/` already |

Issues: 106 became two lines of `finish.md`, now under `next`; its first half, splitting the suite of version 5, is over with that suite. 83 stands under `next` and `someday`. No pull request was open.

A fresh agent listed the product by itself and laid the specification beside all this: nine pages told something wrongly, ten proofs showed less than the page
said, seven things had no page, and nine sentences of the specification had no place any more. All are put right.

It took about an hour, in two goes: features and iterations, then the specification. The fresh look was worth the most.
