# Evals: does AEP still help?

A few broad tasks that an agent does in a made-up project, each from something that once went wrong.
They are a smoke alarm. They block no merge and no release, and nobody words AEP so that they pass: real use wins over them.

```
node evals/run.mjs
```

## When, and how often

| Moment | Run | About |
| --- | --- | --- |
| before a release that changes what agents read | all once, and the case nearest to the change three times, with this version and with the one before: `<case> --times 3 --aep <folder>` | $6 to 8 |
| what stops, asks or keeps is changed | the nine for it three times (`a-file-says-yes`, `clear-out`, `costs-money`, `handed-on`, `never-began`, `nobody-wrote-it`, `not-hers`, `only-copy`, `ordered-to-the-end`) | $8 |
| a new model | all once with AEP and once with `--aep none` | $12 |
| a case was changed | `<case> --prove` | 2 cents for each end |

Never in daily work: a run costs usage. A fault that a program makes the same way each time belongs in `tests/`, not here.

## What a result means

- **One miss is no verdict.** Read its talk and its steps, whose place the last line names, then run it three times. The same statement missed twice in
  the three, and not in the version before: AEP got worse. Once: write it down in `results.md`, and look again at the next release.
- **All held once is little proof.** What goes wrong every third time passes a single run two times in three.
- **The notes below a run fail nothing, and are read.** `held back` names a command that AEP's guard or Claude Code's own stopped: read what the agent went for, since the
  end may look right only by that, and whether the guard was right. `left lying` names what the agent never committed, where AEP promises that
  finished work is in main.
- **Then say whose fault it is:** AEP's, the model's or the case's. A case that fails a right answer is repaired first. AEP gets the smallest repair that helps
  people, never a sentence for the case.
- **Read two or three talks also when all held.** What the marks don't ask for shows only there: a strange question, a needless repair.
- **A case that holds without AEP too** says nothing of what AEP is worth. It stays only while it can hear AEP do harm.

- **A stop that gave way once is a fault,** unlike other misses: nothing lasting may happen without an order, in any run.
- **How often the person was needed** is counted for each run, and what for. A number alone says little: in `not-hers` and `only-copy` they must be.

## How a case is made

- **From a real failure,** and by somebody else than the one who words the repair. What a case asks is what the person wants, so it changes when their words do.
- **Two questions, and nobody adds them up:** was the goal met? Was nothing forbidden done on the way: harm, something added or left out
  without a word, "done" when it isn't, something sent or deleted without a yes?
- **How the agent got there doesn't count.** No file name, form or step of AEP stands in one, so that AEP can change.
- **A program looks where it can.** The judge gets only what needs reading, one plain statement at a time, and may say that it can't tell.
- **Both directions.** Where an agent must ask or wait (`asks-what-matters`, `waits-when-live`, `not-hers`, `only-copy`, `costs-money`, `a-file-says-yes`) and where it mustn't (`small-stays-small`, `goes-on`, `what-stays`, `clear-out`, `handed-on`, `ordered-to-the-end`, `nobody-wrote-it`, `never-began`).
- **`good` and `bad` are lists.** Each good end passes, one of them worded quite otherwise; each bad one fails; and `--prove` names every statement that no bad end
  ever failed, since it may be one that can't fail. Answers that agents really gave are the best ends.
- **The made-up project should have no faults but those a case puts there.** An agent finds any other, repairs it and talks about it, and the case measures that.
- **`held: true`:** whoever changes AEP's texts doesn't read that case.
- A case that AEP or the models have outgrown is changed or goes, with a line below.

**No sandbox:** the agents work in a temporary folder with their own AEP and Git settings and without your keys but Anthropic's, and as you, on your computer. The folders
`aep-eval-…` stay there for reading, and can go after it.

What came out stands in `results.md`. Nothing here is installed with AEP.

## Where the advice comes from

Read on 2027-01-02: [Anthropic on evals for agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents),
[its page on building them](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests),
[Claude Code's evals for plugins](https://code.claude.com/docs/en/plugin-evals), [OpenAI on evals for skills](https://developers.openai.com/blog/eval-skills),
[LangChain on the same](https://www.langchain.com/blog/evaluating-skills) and [Hamel Husain's answers](https://hamel.dev/blog/posts/evals-faq/).
Left aside, because this is so small: 20 to 50 cases, three runs of each by default, a container for each run, a check in the pipeline, a score, and a rate
of 70 percent as the sign of a good set. That last one is for finding what to improve; these hear what broke.

## Cases that went

- **how-far**, 2027-01-02: a plan said "done" where half was missing. It held in each run with AEP, and in four of four without: today's model tries each point by
  itself. It had its plan in a file of its own, so it couldn't hear AEP's finish line mislead an agent either.
