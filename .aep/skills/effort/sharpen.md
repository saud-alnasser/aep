---
use-when: "drafting an effort's spec, from a request, an issue or a vision's map, or a choice in it will not settle on paper: a technical question, or a novel design"
---

# Sharpen: a deeper task, not a bigger one

A spec written straight from the request asks for what the requester already
pictured. Before you write the outcome and the checks, make the task deeper,
keeping its scope. Answer four questions, a line or two each:

1. **What would a top professional in this field do here** that the request
   does not ask for? The care they would take, the case they would not skip.
2. **What is the least processed source** to begin from, rather than someone's
   digest of it: the source over its summary, the data over the
   dashboard, the failing run over the report of it, the standard over a blog
   post about it.
3. **Which methods and tools** would they use, by name?
4. **What, other than you or the human, would show the result is right?** A
   reference implementation, a measurement against a baseline, a property that
   must hold for every input, a real user's task timed.

Then write the spec to ask for exactly that. The fourth answer shapes the
`# Checks`: a check another person or a script can run, against something that
does not share your assumptions, beats one that restates the build.

## What you were given

- **A picture stays a picture.** Save a sketch, a photo or a screenshot under
  `notes/`, name it in the spec, and hand on the file itself, to a helper
  too: a description drops what its writer did not notice.
- **Several sources** (an issue, a mock-up, the code): list where they do not
  match up before you build, with what you go by, under `# Decisions`, or
  `# Needs you` where it is the human's to say.
- **A change to something that exists**: what the request does not mark stays
  as it was, and the spec says so.

## The words

The first question names the field: ask for the work in the words a top
professional would use for it. A term worth the human's while may go in your
report's one `New word:` line (`[[skills/write]]`); the spec carries no words
section.

## Settle choices by experiment

Where a choice in the task can be settled by trying it, the spec says to try
it: build the smallest version of each option outside the product's code
paths, measure or look, and choose from what you saw. Keep the answer, with
what decided it, under `# Decisions`; delete the trial. What the human has to try: `[[skills/prototype]]`.

A choice no experiment settles (taste, product direction) is not yours. Put it under `# Needs you` with your recommendation,
or, under a vision that granted its product calls, send it to the vision
thread.

## The time to aim for

Every spec sets one, to finish within: `aep time <effort> 2h --why "<what it counts
on>"`, before the first commit, which waits for it. `aep time` says what finished
efforts took here and what made some longer: yours is that, moved for what is
different. Be honest: your own working time, not a person's, with nothing added to be
safe. One the human gave is used as given.

A hook tells you at three quarters and once it is used (in Antigravity and Grok
Build, ask `aep time`). Do first what the open checks need. A wrong estimate is no
fault: once it is used, set a new one with what happened, `--why "<what took
longer>"`, which the next commit waits for, and carry on. The spec keeps the first
beside it; where the human gave it, your report says it passed. No check is dropped,
weakened or skipped to fit it.

## The design arena

A novel UI or architecture, one the repository has no pattern for, at high
effort or above: do not settle on the first design. Build two or three
prototypes that take different directions, not variations of one, each the least
that shows its idea. Compare them side by side, with screenshots or numbers and
what each costs, and pick one. Where the pick is the human's, put the
comparison under `# Needs you`.

## Deeper, not bigger

Scope is the human's, and sharpening never widens it. The spec may propose one
extra, built so it can be dropped, and shown in a demo.
