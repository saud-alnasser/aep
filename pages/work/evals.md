---
when: a project has a model in it, or instructions for agents that keep failing the same way, and somebody has to know whether a change made it better
---
# Evals: does it still answer well?

**How sure:** written from sources and practice; no test job has used this page yet.

For a project whose product answers with a model, or where the same failure of an agent came
twice and no ordinary test can see it. Everything else needs tests, not evals. Propose it to
the person with what a run costs, before you build it.

- **A smoke alarm, never a target.** It says that something got worse. Nobody writes the
  instruction so that the cases pass, and real use wins over the score.
- **Begin with 10 to 20 real cases:** what went wrong once, what must never happen, and a few
  ordinary ones. Each with what a good answer has to hold. Show the person three to five.
- **Each case asks two things, answered apart:** was the goal met, and was nothing forbidden done on the
  way, such as harm, something added or left out unsaid, "done" when it isn't? Never one score, and
  never how it got there: a better way passes too.
- **Keep a third back.** Whoever changes the instruction doesn't see those.
- **Another agent writes the cases** than the one that writes the instruction, and one change
  never touches both.
- What a program can check, a program checks. The rest a fresh agent judges against the facts,
  without knowing which version it reads.
- Run a case three times: a model doesn't answer the same way twice. Compare with the version
  before and with none.
- A case that can't fail any more goes. A new failure in real use becomes a case.
