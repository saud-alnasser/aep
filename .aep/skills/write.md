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
- em dashes, curly quotes, and decorative emoji (a body's section markers are not
  decoration). A script checks these in
  shipped text; use commas, colons, parentheses or a new sentence.

Removing patterns is half the job. Give it a voice: vary the rhythm, say the
awkward part plainly, use *I* or *we* where it fits.

## Text the human reads mid-task

Reports, questions, pull request and issue bodies, and commit messages are read
in the middle of other work, often in a second language. Keep them short and
straight to the point: the answer first, then only what the reader needs to act;
no preamble, no restating the question, no padding. Short is not cryptic:
keep every point the reader needs, in whole sentences. They take the core of
Simplified Technical English (ASD-STE100), without its word list:

- one topic per sentence, about 20 words at most;
- active voice, with the actor named: *the check failed*, *I merged it*;
- the plain word first (*before*, not *prior to*; *start*, not *commence*), and
  the same word for the same thing every time;
- an exact name (a file, a command, a setting, a term to notice) kept exactly
  and marked in backticks: `product.md`, `aep board`, `effort: high`.

Format a report as Markdown, so it scans beside its visual: a short heading
for each part, the key words in bold, a bullet list for items, a table for a
comparison, and a fenced code block for a command, path or code to copy. Call
out what most needs the human's eye (`> [!NOTE]`, `> [!WARNING]`,
`> [!IMPORTANT]`), and fold long or sensitive detail into
`<details><summary>`; where a runtime renders neither, use plain bold. A
secret is never shown, folded or not: name it (*the Gemini key in the
keychain*), never its value. A commit message stays plain text.

Read it once as the human would. A sentence they would read twice is rewritten.

## A new word

Learning words is the human's, on the side, never in the work's way. Where a
term truly helps, a report may carry one `New word: <term>, <plain meaning>
(<a source>)` line, never required, appended with `node .aep/scripts/aep.mjs
word "<term>" "<meaning>" --source <link>` to `~/.aep/words.md`, which
nothing reads.

## Show what has shape

Draw what is easier seen than read: a flow, a hierarchy, states over time, a
before-and-after. Put a sketch in a fenced block, boxes and arrows in plain
characters, under the sentence it explains, and keep it within a screen. Use a
table for a comparison. Where the runtime renders HTML or charts, use that for
anything larger.

A report of status, a plan, a comparison or a catch-up leads with one small
visual in the chat itself where the runtime can render one, its key points
still said in words beside it: `[[skills/write/visuals]]`.

```
request --> queue --> worker --> done
                        |
                        +--(fails 3x)--> dead letter
```

## Choices put to the human

Explain each option in a line, illustrate the options where they differ in
shape, and recommend one, first, with its reason. Use the runtime's question
tool where it has one.

## Where AEP shows

Text people read outside `.aep/` (pull requests, issues, commit messages, the
README, the changelog, UI copy) never names AEP, its commands (`/aep:*`,
`aep.mjs`) or its paths. Its words (*effort*, *vision*) appear only where they
read as plain English. Say what changed, in the reader's terms. What agents
and scripts need goes last, in the closed `AEP` fold the templates carry. AEP
is named only there, under `.aep/`, in `AGENTS.md`, in code or configuration
comments, and in a repository whose subject is AEP.

## By kind

| Text | Remember |
| --- | --- |
| report to the human | the shape of its kind (`[[skills/write/reports]]`); no process narration; mid-task rules |
| pull request | `[[templates/pull-request.template]]`'s order, each section headed by its emoji; a skeleton: drop or add in the same style; never a file-by-file account; mid-task rules |
| issue | the same, in `[[templates/issue.template]]`'s order |
| commit message | the repository's convention; what capability changed and why; mid-task rules |
| changelog | what a user of the release notices, and what they must do to upgrade |
| code comment | why, not what; a comment that explains what the code does marks code to simplify |
| UI copy | the user's words, the action's result, no blame in errors |
| README | what it is, why someone would want it, how to start, in the first screen |

Text between agents (briefs, returns) has no style rules beyond being clear and
short.
