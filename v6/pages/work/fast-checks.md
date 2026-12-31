---
when: something is slow or to be made faster, the product itself, its tests, a build or the checks on GitHub, or a check on GitHub didn't start or gives no clear answer
---
# Fast checks

**How sure:** written from sources and practice; no test job has used this page yet.

**Aim for four times faster, with the same tests and no extra cost.** It is an aim: say how
far you came, and stop where the next step costs more than it saves. Fewer tests, skipped
ones, weaker ones or a paid plan are no gain.

1. **Measure:** the time, the number of tests, and which tests and steps are the slowest.
2. **Go down this list until the aim is reached:**
   - Nothing twice: a build that each step repeats, an install before each job, one check
     started by two events.
   - Keep what didn't change, with a key that holds everything the result depends on.
   - Side by side, where tests share no file, port, database or clock. Give each its own.
   - Split the slowest. Often one test, or one start of a browser or a database, takes most
     of it. A wait of a fixed length becomes a wait for the thing itself.
   - While editing, only what the change touches. All of it runs before main.
3. **Prove that it still catches:** plant three faults that the slow version caught, one at a
   time, and take them out again.
4. **Run it five times.** A test that now fails once in a while shares something with another.
5. Write both times and both numbers of tests into the change. It is a change of its own.

## When the product itself is slow

Measure what the person waits for, on the real thing with as much data as they have. Find the
one place where most of the time goes, change only that, measure again. Keep what helped and
take back what didn't. Say both times. A small test keeps it from getting slow again.

## What a check on GitHub says

- **Passed:** go on. **Failed:** it stops the merge; repair the cause.
- **Not started because of money,** when GitHub's own note speaks of payments or the spending
  limit and no step ran: run the same checks on this computer and go on. Say so in the change, with
  what this computer can't check, such as another system. The next change needn't wait for GitHub.
- **Unclear,** such as cancelled, out of time or no answer: start it once more. Still unclear:
  it counts as failed, and you say what you saw.
