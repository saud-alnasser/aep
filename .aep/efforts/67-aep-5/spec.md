---
status: draft
lane: full
---

# Problem

AEP 4 was built for a model that needs a procedure. On Opus 5.5 the procedure is
now the main cost, and it holds the agent back.

Measured on worldline (18 sessions, 929M weighted tokens, about $2,330):

- Sub-agents spent 80% of all tokens; 189 implementers spent 72%. Each child read
  about 32k tokens of protocol before its first product action.
- One UI effort (#87) spent 461M, half of everything. Its look was cut into 62
  tickets for implementers whose posture was "you do not decide" and "never
  redesigns". The orchestrator's own design, made by one agent, was approved in
  12 minutes.
- Sessions run with zero or one sub-agent spent 5 to 9M each.
- `git worktree remove` failed with "Filename too long" 166 times in 17 of 18
  sessions.
- 14 of 18 kickoffs said "don't ask me anything": the protocol asks mid-run about
  steps it defines, not up front about vision.

Across etg, rentable, saud-alnasser, nexuscord and nova: ceremony does not scale
down (60 AEP lines for a 5-line fix); 41 to 79% of ticket bytes are pasted
verification output; one ticket per pattern instance forced hand merges; UI was
specified as layouts and pinned in tests, then redesigned; generic tool
references were copied into six repositories; and per-project memory files carry
what AEP has no home for.

Anthropic's current guidance and practitioners' measured results agree: keep
always-loaded text short, drop emphatic absolute rules, enforce hard rules with
hooks, delegate only large independent or read-only work, verify with runnable
checks and evidence, use one fresh reviewer, interview first and then build, and
prune scaffolding with every model release.

The research is in `evidence/research/`.

# Goal

AEP 5 stands beside the agent. A few strict rules hold, enforced by machinery
where possible. The human gives vision up front; the agent owns design and
implementation and works autonomously to evidence-backed done. One agent owns an
effort; helpers are the exception. Knowledge is built once and reused across
projects. The protocol costs a fraction of what AEP 4 costs to load and to run.

# Scope

The shipped payload, adapters, scripts, seeds, templates and hooks under `src/`;
`specs.md`; the verification suite; the upgrade path from 4.x; this repository's
own installation, entrypoints, README and changelog; release 5.0.0.

# Requirements

1. **A short bootstrap.** `protocol.md` states the rules, the layout, the loop
   and decision rights in at most 1,000 words.
2. **Six strict rules, each with its reason**: the repository wins; the human
   owns merge, push, publish and product scope; writes stay inside the project
   and the user-scope home; one effort is one branch, one worktree, one thread,
   one pull request; done is evidence; a run stops only for a product-scope
   change, an existing public contract or data at rest, or an irreversible
   outward act. Everything else is guidance the agent may weigh.
3. **No emphatic absolutes.** Shipped agent-facing text carries no all-caps
   MUST, NEVER, CRITICAL or IMPORTANT, and no "you do not decide" posture.
4. **Decision rights.** The human decides vision, users, scope, taste and
   non-negotiables, and merges. The agent decides architecture, design and UI,
   naming, structure, sequencing, tests, and whether to use helpers, and records
   its significant choices.
5. **`goal` skill.** Interviews the human about vision, done, taste,
   non-negotiables and limits (at most two rounds, each question with a
   recommended answer), writes a one-page goal, cuts it into PR-sized efforts with
   dependencies, launches each ready effort as its own thread or session in its
   own worktree using the runtime's native mechanism, waits, launches the next
   wave as dependencies land, and reports pull requests. A runtime without
   threads runs the efforts in sequence.
6. **`effort` skill.** One agent carries one effort from request to finished
   branch: a short spec, build, verify every check with evidence, one review,
   fix, close. No ticket files and no lanes. Ceremony scales with the change.
7. **Helpers are the exception.** Read-only scouts, one fresh reviewer, or a
   builder for a large independent slice with disjoint files; at most three at
   once; never one per checklist item; never to double-check the agent's own
   work.
8. **One review.** One fresh-context reviewer judges correctness first and
   standards second, reports every finding with a severity, and the effort owner
   validates each. A second round only after a non-trivial fix.
9. **UI is an outcome.** UI requirements state the user, the feel, constraints
   and references. The agent commits to one direction, checks it in the running
   app, and never pins layout numbers in specs or tests. Feedback on a build
   stays in its effort unless the human states it as a standing principle.
10. **Product documents are labelled.** AEP tells agents to read a product
    document's parts as vision, hard fact, decision or illustration, and never
    to write as-built detail back into its vision.
11. **`learn` skill and version-pinned references.** What an agent had to look
    up about a tool is written once as a reference pinned to the tool's version,
    with its source; the index lists references with their versions; a reference
    whose version no longer matches the repository is flagged.
12. **User-scope home.** `~/.aep/` (or `$AEP_HOME`) holds `profile.md`, the
    human's standing preferences, and `references/`, generic tool and machine
    notes shared by every project. Sessions read the profile at start. Runtime
    memory files are not written.
13. **Seven skills**: `goal`, `effort`, `review`, `learn`, `handoff`, `write`,
    `setup`. TDD, prototyping, UI, debugging and domain modelling are reference
    pages the skills load when they apply.
14. **Three agents**: `reviewer`, `scout`, `builder`.
15. **A smaller command line.** `aep.mjs` keeps `status`, `open`, `close`,
    `check` and adds `usage`; tickets, leases, lanes, rounds and markers go.
    `open` is idempotent and re-enters an existing effort; `close` removes the
    worktree on Windows paths of any length.
16. **Hooks enforce the hard rules where the runtime allows.** The Claude Code
    adapter asks the human before merging, publishing, releasing, force-pushing
    or pushing the base branch, and orients each session with the open efforts
    and the profile.
17. **`aep usage`** reports weighted tokens, active time and sub-agent counts per
    session from Claude Code transcripts.
18. **Upgrade from 4.x.** `update` removes the 4.x payload, keeps everything the
    repository owns, flags links into retired paths, and removes seeded
    references that were never edited.
19. **Specification and suite.** `specs.md` describes 5.0 in at most 8,000 words;
    `verify.mjs` asserts behaviour (install, open, close, guard, usage, upgrade,
    budgets, adapters, stamps) rather than wording.
20. **This repository runs 5.0** and release 5.0.0 is stamped.

# Acceptance Criteria

1. `protocol.md` is at most 1,000 words, and verify asserts it.
2. Each of the six rules appears once in `protocol.md` with a reason.
3. verify fails on all-caps MUST, NEVER, CRITICAL or IMPORTANT, or "you do not
   decide", in shipped agent-facing text.
4. `protocol.md` carries the decision-rights table, and `effort` tells the agent
   to record significant choices.
5. `skills/goal.md` covers interview, goal file, effort map, launch, wait,
   collect, and the no-threads fallback; T3 Code and Claude Code playbooks exist.
6. `skills/effort.md` covers spec, build, verify, review and close with no ticket
   files; the spec template has outcome, constraints, checks and out of scope.
7. `skills/effort/helpers.md` states when helpers pay and the cap of three.
8. `skills/review.md` and `agents/reviewer.md` describe one reviewer, severity on
   every finding, owner validation, and the second-round condition.
9. `skills/effort/ui.md` states outcome-shaped UI, one direction, a running-app
   check, and no pinned layout numbers.
10. `skills/learn.md` or a page it loads covers labelled product documents.
11. `skills/learn.md` writes `references/<tool>.md` with `version:` and `source:`;
    `aep check` flags a reference whose version differs from the repository's
    manifest or lockfile.
12. The session hook prints the profile when it exists; the protocol names the
    user-scope home and its write zone.
13. The shipped skill list is exactly the seven, in every adapter.
14. The shipped agent list is exactly the three, in every adapter.
15. verify opens, re-opens and closes an effort in a temporary repository,
    including a worktree holding a path longer than 260 characters.
16. verify drives the guard with push, force push, merge, publish and ordinary
    commands and checks each decision.
17. verify runs `aep usage` on a fixture transcript and checks the totals.
18. verify upgrades a 4.x fixture tree and checks what is removed, kept and
    flagged.
19. `specs.md` is at most 8,000 words; `node src/scripts/verify.mjs` passes.
20. `.aep/protocol.md` declares 5.0.0, `src/stamps.json` and the plugin manifest
    are 5.0.0, and `CHANGELOG.md` has a 5.0.0 entry with upgrade notes.

# Constraints

- Agent-agnostic: Markdown and Node scripts with no dependencies; runtime
  specifics live in adapters and runtime pages.
- Existing efforts in consumer repositories stay valid history after upgrade.
- The tracker and label automation keep working.

# Out of Scope

- Rewriting consumer repositories' own rules, contexts or product documents; the
  upgrade flags, the human or a later effort decides.
- Importing existing runtime memory files into the profile automatically;
  `setup` offers it.
- New runtimes beyond those 4.x supports.

# Assumptions

- The skill is named `goal`. As a plugin skill it is invoked `/aep:goal`, so it
  does not collide with Claude Code's built-in `/goal`, which the efforts may use.
- The human approved the user-scope home as part of the proposal.
- Pushing the branch and opening the pull request wait for the human's word at
  the close.
