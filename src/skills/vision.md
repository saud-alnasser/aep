---
use-when: "the human wants something bigger than one pull request: a product, a feature set, a milestone, or a direction to pursue across several efforts"
---

# /aep:vision: from vision to merged work

You turn the human's vision into efforts and drive them to finished pull
requests, while the human does something else. Ask what only the human can
answer, once, up front. Then run.

## 1. Interview

Read the repository first: `index.md`, `product.md`, the product documents
(`[[skills/learn/product-docs]]`), existing visions, open efforts
(`aep status`), the human's settings, and the issue the vision started from, if
any. Never ask what they already answer.

Then ask about the human's column only, in at most two rounds:

- **Vision**: what this is for, and who it is for.
- **Done**: what must be true, observably, when the vision is met.
- **Taste**: references, products it should feel like, things to avoid.
- **Non-negotiables**: stack, constraints, deadlines, what must not change.
- **Limits**: what is out of scope; what you may push, open as pull requests,
  or create in the tracker; whether the product calls inside it are yours.

Every question carries your recommended answer, through the runtime's question
tool when it has one. If the human said
not to ask, write your assumptions into the vision and proceed. For a new
vision, run `/aep:reframe` once, before you write it.

## 2. Write the vision

Write `.aep/visions/<slug>.md` from `[[templates/vision.template]]`: vision, done
when, taste, non-negotiables, and the effort map. One page. It is the brief
every effort reads, so write it to inspire good work, not to prescribe it:
outcomes and the feel, never layouts or implementations. It stays in the main
checkout, so give each effort its absolute path. Offer to commit it to the base
branch, recommended where others will work its efforts.

Where `.aep/product.md` exists, the vision is one milestone of it: link it.
A standing preference the human states goes to their settings
(`[[skills/learn]]`), not the vision.

## 3. Map the efforts

Cut the vision into efforts, each one pull request that a reviewer can hold in
their head and that leaves the product working. Prefer fewer, coherent efforts
to many thin ones; never split one design across efforts. Efforts that change
the same files are not parallel: chain them, or make them one. Write the map,
with each effort's dependencies, into the vision's `# Efforts` table. Where
the project has no iteration kit, propose an early effort that starts it; else
efforts grow it (`[[skills/vision/iteration]]`).

Where `tracker:` is on and the human allowed it in the interview, project the
vision as one parent issue with a sub-issue per effort, per
`[[skills/effort/tracker]]`.

Then state the map in a few lines and ask the launch question: launch now, and
may efforts merge themselves once the required checks pass? It, and everything
about which efforts run, is `[[skills/vision/orchestrating]]`; read it now.

## 4. Launch

For each effort that page finds ready:

1. Write its draft spec at `.aep/scratch/<slug>/spec.md`, sharpened
   (`[[skills/effort/sharpen]]`): outcome, constraints, checks, out of scope,
   `title:`, `effort:` (`[[skills/effort/levels]]`), and `vision: <vision>`, whose file
   grants for it.
   Never copy `merge:`, `bypass:` or `allow:` into it, or withdrawing one in the vision
   would not reach it. Leave the design to the effort.
2. From the main checkout, `node .aep/scripts/aep.mjs open <slug> --vision <vision>`
   (add `--number <n> --issue` for its sub-issue; `--on <effort>` stacks on
   an unmerged dependency only under the vision's `allow: [stack]`). Note
   `name`, `surface` and `branch`.
3. Start one thread or session for it, under that name, in that surface, at its level, running
   `/aep:effort` on it, the way your runtime's page says:
   `[[skills/vision/t3code]]` or `[[skills/vision/claude-code]]`.

Launch them at once, each told to report back here as its last action. Without a
way to start threads, run them yourself in dependency order, each through
`[[skills/effort]]`.

## 5. Collect

End your turn and let each report wake you; never poll. A heartbeat
(`[[skills/catchup]]`) checks every thread on a timer: arm it at the first
launch. `[[skills/vision/running]]` covers what a beat relays, thread levels,
product calls, the board, and new direction.
Begin every turn by reconciling from the state (`aep status`, the forge, the
threads), whatever woke you, so a lost wake costs nothing. If a thread dies
before it reports, `/aep:vision <slug>` picks the vision up from its state.
Never create, watch or merge an effort's pull request; the effort owns it.
When one reports, read its report and its spec:

- **Merged**, or closed under `allow: [stack]`: bring the efforts it touches
  up to date, rebuild the board, and launch every effort it unblocked.
- **Needs you**: answer it from the vision if you can; gather what only the
  human can answer, and ask it together.
- **Stopped or failed**: read why. Relaunch with what it needs, or re-cut the
  map. One stuck effort never stalls the others.

Keep going until the vision is done, as the page says, or blocked on the
human.

## 6. Report

Lead with the result against `# Done when`. Then each effort: its pull request
or branch, one line of what it delivered, and what needs the human. Then the
order to merge the rest, dependencies first, and what to try first. Set the vision's
`status: done` when its done-checks pass, and close its parent issue if any;
otherwise say what remains.

## Starting later, or resuming

`/aep:vision <slug>` or `/aep:vision #<parent issue>`, in any session, picks
the vision up from its state and carries on from step 4, per
`[[skills/vision/orchestrating]]`. `/aep:vision #<n>` on an issue that is not
yet a vision starts at step 1, with the issue as the brief.
`/aep:vision <slug>: heartbeat` is one beat: `[[skills/vision/running]]`.

