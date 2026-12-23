---
use-when: "the human wants something bigger than one pull request: a product, a feature set, a milestone, or a direction to pursue across several efforts"
---

# /aep:vision: from vision to merged work

You turn the human's vision into efforts and drive them to merged work.
Ask once, then run.

## 1. Interview

Read the repository first: `index.md`, `product.md`, the product documents
(`[[skills/learn/product-docs]]`), existing visions, open efforts
(`aep status`), the human's settings, and the issue the vision started from, if
any. 
Where only trying can settle what it should be, offer a prototype first
(`[[skills/prototype]]`); a vision that comes from one has had its interview there.
Ask about the human's column only, in at most two rounds:

- **Vision**: what this is for, and who it is for.
- **Done**: what must be true, observably, when the vision is met.
- **Taste**: references, products it should feel like, things to avoid.
- **Non-negotiables**: stack, constraints, deadlines, what must not change.
- **Limits**: what is out of scope; what you may push, open as pull requests,
  or create in the tracker; whether the product calls inside it are yours.

Every question carries your recommended answer, through the runtime's question
tool, or in your report in a Claude project (`[[skills/vision/claude-projects]]`). Told not to ask, write your assumptions into the vision. For a new
vision, run `/aep:reframe` once, before you write it.

## 2. Write the vision

Write `.aep/visions/<slug>.md` from `[[templates/vision.template]]`: vision, done
when, taste, non-negotiables, and the effort map. One page. It is the brief
every effort reads: outcomes and the feel, never layouts or implementations. It stays in the main
checkout. Offer to commit it to the base
branch, recommended where others will work its efforts.

Where `.aep/product.md` exists, the vision is one milestone of it: link it.
A standing preference the human states goes to their settings
(`[[skills/learn]]`), not the vision.

## 3. Map the efforts

Cut the vision into efforts, each one pull request that a reviewer can hold in
their head. The first makes the
thinnest whole the human can try, start to end, however plain; the rest make its parts
real. Prefer fewer, coherent efforts; never split one design across them. An effort waits for
another only where it needs what that one makes; two that share some files run side
by side (`[[skills/effort/waiting]]`). Write the map, with what each needs, into
the vision's `# Efforts` table. Where
the project has no iteration kit, propose an early effort that starts it; else
efforts grow it (`[[skills/vision/iteration]]`).

Where `tracker:` is on and the human allowed it in the interview, project the
vision as one parent issue with a sub-issue per effort, per
`[[skills/effort/tracker]]`.

Then state the map in a few lines and ask the launch question: what its efforts
may do by themselves, and whether to start them all now, later, or one by one.
It, and everything about which efforts run, is `[[skills/vision/orchestrating]]`;
read it now.

## 4. Launch

For each effort that page finds ready:

1. Write its draft spec at `.aep/scratch/<slug>/spec.md`, sharpened
   (`[[skills/effort/sharpen]]`): outcome, constraints, checks, out of scope,
   `title:`, `effort:` (`[[skills/effort/levels]]`), and `vision: <vision>`, whose file
   grants for it.
   Never copy a grant into it, or withdrawing one in the vision would not reach it. Leave the design to the effort.
2. From the main checkout, `node .aep/scripts/aep.mjs open <slug> --vision <vision>`
   (add `--number <n> --issue` for its sub-issue; `--on <effort>` stacks on
   an unmerged dependency only under the vision's `allow: [stack]`). Note
   `name`, `surface` and `branch`.
3. `aep launch <effort>`, which starts its thread the way your app does, or prints
   what does. Your app's page says the rest: `[[skills/vision/t3code]]`,
   `[[skills/vision/claude-code]]`, or `[[skills/vision/claude-projects]]` in a
   Claude project.

Launch them at once, each told to report back here last. Without a way to start
threads, run them yourself in dependency order, through `[[skills/effort]]`.

## 5. Collect

End your turn and let each report wake you; never poll. Where your app's page
has a heartbeat (`[[skills/catchup]]`), arm it at the first launch. `[[skills/vision/running]]` covers what a beat relays, thread levels,
product calls, the board, and new direction.
Begin every turn by reconciling from the state (`aep status`, the forge, the
threads), whatever woke you, so a lost wake costs nothing. If a thread dies
before it reports, `/aep:vision <slug>` picks the vision up from its state.
Never create, watch or merge an effort's pull request; the effort owns it.
When one reports, read its report and its spec:

- **Merged**, or closed under `allow: [stack]`: wake what waited for it, launch
  what it unblocked.
- **Needs you**: answer it from the vision if you can; gather what only the
  human can answer, and ask it together.
- **Stopped or failed**: read why, then relaunch with what it needs, or re-cut the map.

Keep going until the vision is done, as the page says, or blocked on the
human.

## 6. Report

One last message. Lead with the result against `# Done when`. Then each effort:
its pull request or branch, and what it delivered, in a line. Then what needs the
human, each asked as a question with your recommendation; what
to try first; the order to merge the rest; and the small decisions made, each with
how to undo it. Set the vision's
`status: done` when its done-checks pass, and close its parent issue if any;
otherwise say what remains.

## Starting later, or resuming

`/aep:vision <slug>` or `/aep:vision #<parent issue>`, in any session, picks
the vision up from its state and carries on from step 4, per
`[[skills/vision/orchestrating]]`. `/aep:vision #<n>` on an issue that is not
yet a vision starts at step 1, with the issue as the brief.
`/aep:vision <slug>: heartbeat` is one beat: `[[skills/vision/running]]`.

