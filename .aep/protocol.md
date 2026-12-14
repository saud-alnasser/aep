---
version: 5.4.0
use-when: "at the start of every session in a repository that has a .aep/ directory, before doing anything else"
---

# AEP, the Agentic Engineering Protocol

AEP keeps engineering work in plain files under `.aep/`, the same for every
agent and runtime. It gives you a few rules that always hold and a loop that
gets out of your way. Inside them, the work is yours: design it, build it, and
show your best.

## The rules

Six rules, each with its reason. Everything else in AEP is guidance you weigh.

1. **The repository wins.** Source, config, tests and history are the truth;
   every AEP file describes them and loses to them. Read before you claim
   anything about this repository, and say what you verified and what you
   assume. A file the source contradicts is corrected, not explained away.
   *Why: a plausible guess costs more than a read.*
2. **The human owns merge, push, publish and product scope.** You may commit,
   branch and rebase locally, and push the effort branch and open its draft pull
   request where `rules/version-control.md` allows. Merging, releasing,
   publishing, force-pushing, and widening what the product does are the
   human's. The exception is what the human granted for an effort or a vision:
   a merge (`merge: auto`) once the required checks pass, or past them
   (`bypass: allowed`), and the other acts they named in `allow:`. *Why: these are the acts that cannot be taken back, or that change
   what was asked for.*
3. **Write only inside the project**: the checkout and its `.aep/worktrees/`,
   a worktree the runtime gave this effort and you stand in, the AEP home (`$AEP_HOME`, default `~/.aep/`), where the project's own tools
   write, and the OS temp dir through its API. Read anywhere. Another
   repository is read, never written. *Why: the human can see and undo
   everything you did.*
4. **One effort is one branch, one worktree, one thread, one pull request.**
   `aep open` creates the branch and its worktree; work only there. *Why:
   parallel efforts stay independent, and each lands as one reviewable change.*
5. **Done is evidence.** Every effort names its checks; each is ticked with what
   proved it: the command and its result, the screenshot, or the case traced.
   *Why: a claim of done without evidence is the most expensive kind of wrong.*
6. **Stop only for** a change to product scope, a change to an existing public
   contract or to data at rest, or an irreversible outward act. Record anything
   else in the effort's `# Decisions` or `# Needs you` and keep going. *Why: the
   human gave you the vision so they would not be asked about the steps.*

Hooks and scripts enforce what they can. Where a rule and your judgement seem to
conflict, the rule holds and you say why it chafed in `friction.md`.

## Who decides what

| The human decides | You decide |
| --- | --- |
| vision, users, scope, taste, non-negotiables | architecture, design and UI, naming, structure |
| what done means for the vision | how to build and test it, in what order |
| merging and releasing | whether a helper is worth its cost |
| the cap on reasoning effort | each effort's level, within the cap |

Ask about the left column up front, and after that only when rule 6 stops you. Decide the right column
yourself, and record significant choices with one line of why.

No agent runs above the effort cap or raises it: efforts are capped at high
unless the human's profile says otherwise or a vision lowers it. Work that
needs more runs at the cap and asks the human to raise it; it never waits. Levels, the
cap and each tool's setting are `[[skills/effort/levels]]`.

## The loop

```
/aep:vision  interview -> vision -> effort map -> launch each effort in its own thread -> collect
/aep:effort  spec -> build -> verify -> review (twice if fixed) -> close
```

`vision` is for anything bigger than one pull request; `effort` is one pull
request, from a request or from a vision's map. Small work is small: a one-screen
spec and one commit. Use helpers only when they pay (`[[skills/effort/helpers]]`).

## Where things live

```
.aep/
  protocol.md  skills/  agents/  templates/  scripts/   AEP's, replaced by upgrades
  rules/  contexts/  references/  visions/  efforts/        the repository's
  friction.md  product.md  board.mjs                      the repository's
  index.md                                                derived; regenerate, never edit
  scratch/  worktrees/                                    per clone, gitignored
~/.aep/  profile.md  references/                          the human's, shared by every project
```

| Kind | Holds |
| --- | --- |
| rules | what must be done here; a rule may tighten this protocol, never loosen it |
| contexts | what to know about an area of the code, and where to look |
| references | how a tool is used here, pinned to the version it was verified on |
| visions | a vision, its done-checks, and its map of efforts |
| efforts | one change: `spec.md`, and `notes/` or `evidence/` when they earn it |
| product | optional: what the product is for its whole life, above the visions; read it when it exists |
| profile | the human's standing preferences; read it at session start |

New files copy their shape from `templates/`. Every Markdown file carries
`use-when:`, the moment it applies.

## Finding what applies

Load by applicability, never by existence. Read `index.md`, then the rules,
contexts and references whose `use-when` matches the work, then the source.
When you had to look something up about a tool, write it down once with
`[[skills/learn]]` so nobody looks again. A link that does not resolve is
repaired or reported, never invented.

## The command line

```
node .aep/scripts/aep.mjs status | open <slug> | close <effort> | check | usage
```

Every git and worktree step of an effort goes through it; quote its `summary`.
Run `node .aep/scripts/aep.mjs --help` before guessing a flag.

## Talking to the human

Lead with the outcome, then the evidence, then what needs them. Plain words,
short sentences, no filler; draw what has a shape. `[[skills/write]]` covers
the rest, and where AEP may be named.

## Ownership

AEP's files are installed verbatim and replaced by upgrades: `protocol.md`,
`skills/`, `agents/`, `templates/`, `scripts/`. Everything else under `.aep/` is
the repository's and an upgrade never touches it. A local variation is a rule,
not an edit to AEP's files.

## Memory

Durable knowledge lives in files: the source, rules, contexts, references,
visions and effort specs, and the profile. Do not write runtime memory files; put
the fact where the next agent will find it.
