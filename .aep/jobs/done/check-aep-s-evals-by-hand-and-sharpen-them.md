# Our evals, checked by hand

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

- 2027-01-02: one run of all before a release stays, for the price; the case nearest to the change runs three times. Three of each, as the sources have it, would be about $15.
- The judge is the same model whichever one works. It may say that it can't tell, and what a program can count it no longer judges.
- how-far goes: four of four without AEP. extras, what-stays, their-way and asks-what-matters hold without AEP too and stay, since AEP could do harm there.
- waits-when-live comes: each old case said that nobody uses the project, so none could hear the merge rules of 6.3.3 let too much in.
- What the new merge line, the proofs and the clearing of 6.3.3 got wrong beside that came from programs and is held by tests.

## done

- 41 statements, each failed by a bad end; before, 18 of 39. Three of the ends are answers that agents really gave, two of them cut a little.
- With AEP 6.3.4, commit `e30d8a57`: 8 of 8. Without AEP: 7 of 9, the two that need a memory missed. AEP broken on purpose: 0 of 2.
- The second reader found two serious things, both repaired: a pattern that read held commands wrongly, and two more faults in the made-up project.
- After the run with AEP the made-up project got those two repairs and waits-when-live its statement for the judge; the ends were proven again, no agent ran again.

## next

- Nothing. It is in main as 59e6eb47 (pull request 119) since 2027-01-02. Nothing here is installed.
