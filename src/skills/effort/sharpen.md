---
use-when: "drafting an effort's spec, from a request, an issue or a vision's map, before its outcome and checks are written"
---

# Sharpen: a deeper task, not a bigger one

A spec written straight from the request asks for what the requester already
pictured. Before you write the outcome and the checks, make the task deeper,
keeping its scope. Answer four questions, a line or two each, in your head or
in `notes/` when they take more:

1. **What would a top professional in this field do here** that the request
   does not ask for? The care they would take, the case they would not skip.
2. **What is the rawest material** they would start from, instead of what has
   already been digested: the source over its summary, the data over the
   dashboard, the failing run over the report of it, the standard over a blog
   post about it.
3. **Which methods and tools** would they use, by name?
4. **What, other than you or the human, would show the result is right?** A
   reference implementation, a measurement against a baseline, a property that
   must hold for every input, a real user's task timed.

Then write the spec to ask for exactly that. The fourth answer shapes the
`# Checks`: a check another person or a script can run, against something that
does not share your assumptions, beats one that restates the build.

## The words

The first question names the field. Write down the one to three expert terms a
top professional would use for this task, each with a source you opened and
confirmed, and ask for the work in those words. Where they outlive the effort,
they go into a context's vocabulary (`[[skills/effort/domain]]`), and your
report introduces each with a `New word:` line (`[[skills/write]]`). A fix with
no expert term in it names none.

## Settle choices by experiment

Where a choice in the task can be settled by trying it, the spec says to try
it: build the smallest version of each option, observe, and choose from what
you saw (`[[skills/effort/prototype]]`). Record the choice and what decided it
under `# Decisions`.

A choice no experiment can settle (taste, product direction, what users
should get) is not yours. Put it under `# Needs you` with your recommendation,
or, under a vision that granted its product calls, send it to the vision
thread.

## Deeper, not bigger

Sharpening never widens what the effort delivers; scope is the human's. What a
top professional would add beyond the brief is the one extra the spec may
propose, built so it can be dropped, and shown in a demo.

Adapted from the `sharpen` skill of pstack by Lauren Tan (MIT licence),
https://github.com/cursor/plugins/tree/main/pstack.
