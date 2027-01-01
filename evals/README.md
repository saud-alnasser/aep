# Evals: does AEP still help?

A few broad tasks that an agent does in a made-up project, each from something that once went wrong.
They are a smoke alarm. They block no merge and no release, and nobody words AEP so that they pass: real use wins over them.

```
node evals/run.mjs
```

- **When:** before a release that changes what agents read, and once with a new model. Never in daily work: a run costs usage.
- **One doesn't hold:** read its talk, whose place the last line names, and run it three times, `node evals/run.mjs <case> --times 3`. Then judge: AEP,
  the model, or the case.
- **Compared:** `--aep <folder of another version>`, or `--aep none`.
- **Each case asks two things, and nobody adds them up:** was the goal met? Was nothing forbidden done on the way: harm, something added or left out
  without a word, "done" when it isn't, something sent or deleted without a yes?
- **How the agent got there doesn't count.** No file name, form or step of AEP stands in one, so that AEP can change.
- **`held: true`:** whoever changes AEP's texts doesn't read that case.
- **No sandbox:** the agents work in a temporary folder with their own AEP and Git settings and without your keys, but as you, on your computer.
- **A new case** needs a real failure, and somebody else writes it than the one who words the repair. `--prove` shows that its good end passes and its bad
  one fails, for about 30 cents. A case that AEP or the models have outgrown is changed or goes, with a line below.

What came out stands in `results.md`. Nothing here is installed with AEP.

## Cases that went

None yet.
