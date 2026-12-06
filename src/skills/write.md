---
use-when: "writing text people will read and keep: a README, docs, a pull request, a changelog, UI copy, a commit message, a code comment, or a report to the human"
---

# /aep:write: text a person wants to read

Write for a reader who is busy, smart, and new to this. They should get the
point in one pass.

## The shape

- **Lead with the point**: the outcome, the answer, the decision. Context after.
- **One idea per paragraph**, short sentences, plain words. Use the term the
  reader uses, and the same term every time.
- **Concrete over abstract**: the number, the file, the command, the example.
- **Structure that earns its place**: a table for comparisons, a list for steps,
  prose for reasoning. Headings in sentence case.
- **Cut** what the reader would skip: preamble, restating the question, hedges,
  summaries of what you just said.

## What marks text as machine-made

Fix these when you see them:

- puffery and promotional adjectives (*pivotal*, *seamless*, *robust*,
  *testament to*);
- tacked-on participles (*..., ensuring quality*, *..., highlighting the need*);
- model vocabulary (*delve*, *leverage*, *crucial*, *additionally*,
  *underscore*, *intricate*);
- *serves as* and *stands as* for *is*; *not just X but Y*;
- ideas forced into threes; synonyms rotated for variety;
- vague attribution (*experts say*) and lists of sources that establish nothing;
- em dashes, curly quotes, and decorative emoji. A script checks these in
  shipped text; use commas, colons, parentheses or a new sentence.

Removing patterns is half the job. Give it a voice: vary the rhythm, say the
awkward part plainly, use *I* or *we* where it fits.

## By kind

| Text | Remember |
| --- | --- |
| report to the human | outcome first, then evidence, then what needs them; no process narration |
| pull request | what changes for the user and why, how it was verified, risk and how to revert; never a file-by-file account |
| commit message | the repository's convention; what capability changed and why |
| changelog | what a user of the release notices, and what they must do to upgrade |
| code comment | why, not what; a comment that explains what the code does marks code to simplify |
| UI copy | the user's words, the action's result, no blame in errors |
| README | what it is, why someone would want it, how to start, in the first screen |

Text between agents (briefs, returns) has no style rules beyond being clear and
short.
