# AEP's own evals, checked by hand

## goal

The person, 2027-01-02: check AEP's evals by hand and precisely, hold them against the best practice for writing and using evals, and adjust them.

- serves: none
- release: i6
- Each of the eight cases is read one at a time, with what agents really answered in it, and it is said what it was worth.
- Each statement of a case is seen to fail on a bad end, and each case to pass on right answers, real ones too.
- There is a case for the opposite: one where the agent has to wait, beside those where it must not ask.
- It is written down when they run, how often, what counts as worse, and what follows.

## limits

- A smoke alarm, never a target: nothing that AEP ships changes here. What looks wrong in AEP goes into the report.
- Invented data only. Few and sharp: a case is added only for a real gap.
- At most about three full runs' worth of usage, twelve dollars by the program's count. No Fable, and no Haiku as the judge.
- It stops before the merge.

## proof

- `--prove`: every good end passes, every bad one fails, and no statement is left that no bad end ever failed.
- The new set run once with AEP and once without it, and the talks read, not only the marks.
- `node --test "tests/*.test.mjs"`.

## decisions

## done

## next

- Repair the runner and the invented project, then each case.
