# Every piece of work is a job, in an iteration

## goal

The person: every kind of work gets a job, so that the board accounts for it, and jobs contribute to iterations.

- serves: none
- release: 6.3.3
- A small fix has one too, written by a program in one step: a title, and the iteration or repair release it belongs to.
- Many small ones don't flood the board.
- Work that slipped past is noticed at its first commit, and the page is written then.
- An agent keeps the name of its chat true to what it does now.

## limits

- A small fix stays as quick as now. No question to the person.

## proof

- `tests/job.test.mjs`, the board's test with several small ones, and what a small fix costs before and after.

## decisions

- Where nobody said which: the agreed iteration, else the repair release that other jobs are at, else the next iteration.
- Several small ones are one card, "Small work", that lists them. A page that grew is a card of its own.

## done

- `lib/job.mjs`, the stop at the first commit, the card, the texts.
