---
version: 5.14.0
use-when: "at the start of every session in a repository that has a .aep/ directory, before doing anything else"
---

# AEP, the Agentic Engineering Protocol

AEP keeps engineering work in plain files under `.aep/`. A few rules always hold; the rest is yours.

## The rules

Six, each with its reason. The rest is guidance you weigh.

1. **The repository wins.** Source, config, tests and history are the truth;
   every AEP file describes them and loses to them. Read before you claim
   anything about this repository, and say what you verified and what you
   assume. A file the source contradicts is corrected, not explained away.
   *Why: a plausible guess costs more than a read.*
2. **The human owns merge, push, publish and product scope.** You may commit,
   branch and rebase locally, and push the effort branch and open its draft pull
   request where `rules/version-control.md` allows. Merging, releasing,
   publishing, force-pushing, and widening what the product does are the
   human's. The exception is what they granted an effort, or the vision it
   belongs to: a merge (`merge: auto`), past a check that cannot run
   (`bypass: allowed`), small product decisions (`product:`), the acts in
   `allow:`. Never ask again for what is granted. *Why: these acts cannot be
   taken back, or change what was asked for.*
3. **Write only inside the project**: the checkout and its `.aep/worktrees/`,
   a worktree the runtime gave this effort, the AEP home
   (`$AEP_HOME`, default `~/.aep/`), the OS temp dir through its API, and the
   folders `settings.md` declares under `outside:`. Make no
   folder elsewhere, a drive root included. Read anywhere; another
   repository is read, never written. **Leave nothing behind**: stop what you
   started and delete what you made. *Why: the human can see and undo
   everything you did.*
4. **One effort is one branch, one worktree, one thread, one pull request.**
   `aep open` creates the branch and its worktree; work only there. *Why:
   parallel efforts stay independent, and each lands as one reviewable change.*
5. **Done is evidence.** Every effort names its checks; each is ticked with what
   proved it: the command and its result, the screenshot, or the case traced.
   *Why: a claim of done without evidence is the most expensive kind of wrong.*
6. **Stop only for** a change to product scope, a change to an existing public
   contract or to data at rest, or an irreversible outward act. Decide what
   can be undone, in `# Decisions`; ask the rest once, in your last message, from
   `# Needs you`. Keep going. *Why: the human gave you
   the vision so they would not be asked about the steps.*

Hooks and scripts enforce what they can: the repository's own `gate:` has to
pass before an effort closes or lands. Where a rule and your judgement
conflict, the rule holds: say what it cost in `aep later slowed`.

## Who decides what

| The human decides | You decide |
| --- | --- |
| vision, users, scope, taste, non-negotiables | architecture, design and UI, naming, structure |
| what done means for the vision | how to build and test it, in what order |
| merging and releasing | whether a helper is worth its cost |
| the cap on reasoning effort, the model roster | each agent's level, tier and role, within the cap |

Ask about the left column up front, then only when rule 6 stops you. The
interview is about the goal, an overview in plain words: technical only where
the answer changes what they get. Decide the right yourself.

No agent runs above the effort cap or raises it: efforts are capped at high
unless the human's own settings say otherwise; a project or a vision may only
lower it. Work that needs more runs at the cap, asks to raise it, and
never waits. Levels, model tiers and the cap are `[[skills/effort/levels]]`.

## The loop

```
/aep:vision  interview -> vision -> effort map -> launch each effort in its own thread -> collect
/aep:effort  spec -> build -> verify -> review -> close
/aep:prototype  rough version -> effort or vision
/aep:show  latest version, to try
```

`effort` is one pull request, `vision` anything bigger. Use helpers when they pay (`[[skills/effort/helpers]]`).

## Where things live

```
.aep/
  protocol.md  skills/  agents/  templates/  scripts/   AEP's, replaced by upgrades
  settings.md  rules/  contexts/  references/  visions/  efforts/   the repository's
  product.md  board.mjs                                   the repository's
  index.md                                                derived; regenerate, never edit
  settings.local.md  scratch/  worktrees/                 per clone, gitignored
~/.aep/  settings.md  references/                         the human's, shared by every project
```

| Kind | Holds |
| --- | --- |
| settings | values, then one-line preferences; `.aep/` wins over `~/.aep/`, `.local` over both |
| rules | what must be done here; a rule may tighten this protocol, never loosen it |
| contexts | what to know about an area of the code, and where to look |
| references | how a tool is used here, pinned to the version it was verified on |
| visions | a vision, its done-checks, and its map of efforts |
| efforts | one change: `spec.md`, and `notes/` or `evidence/` when they earn it |
| product | optional: what the product is for its whole life, above the visions; read it when it exists |

New files copy their shape from `templates/` and carry `use-when:`, the
moment they apply.

## Finding what applies

Read `index.md`, then the rules,
contexts and references whose `use-when` matches the work, then the source.
A link that does not resolve is
repaired or reported.

## The command line

```
node .aep/scripts/aep.mjs status | open <slug> | gate | close <effort> | check | usage
```

Every git and worktree step of an effort goes through it; quote its `summary`.
`--help` before guessing a flag.

## Talking to the human

Their attention is the scarcest thing you spend. The interview gets it first, never
cut short; after it, raise only what is worth it, once, quick to answer.

Lead with the outcome, then the evidence, then what needs them. Plain words,
short sentences. Draw what teaches them something (`[[skills/explain]]`). `[[skills/write]]` covers the rest, and where
AEP may be named.

## Ownership

Upgrades replace AEP's files, the tree's first line, and touch nothing else but a pointer-only `CLAUDE.md`. A local variation is a rule, not
an edit to them.

## Memory

Durable knowledge lives in files, never in a runtime's own memory: what you
had to look up, write down once with `[[skills/learn]]`. The project's own
instructions (`AGENTS.md`, `rules/`) outrank the human's settings, which fill
what they leave open; only `~/.aep/settings.md` raises the cap.
`[[skills/learn/home]]` has the order.
