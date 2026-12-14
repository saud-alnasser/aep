---
merge: human
effort: high
status: accepted
---

# Outcome

AEP runs each agent at the reasoning effort its work needs and tells the human
where the ceiling is. Every effort's spec says how hard it is, the agent maps
that to its own tool, nothing climbs past a cap the human can see and change,
and an effort that changes difficulty mid-way says so in writing. Efforts get
deeper as well as cheaper: spec drafting sharpens every task, and an opt-in
reframe step brings in the expert vocabulary for a new vision. The ways of
working the worldline vision found on 2026-12-14 ship with it. Released as the
next minor version of AEP.

# Context

Asked by the human on 2026-12-14, from the worldline closed-alpha vision. They
said "the effort level on the specs should translate to the current provider",
"there should be a max limit on the effort", and "aep should tell the user it's
capped at high by default so the user knows, not a soft cap not known". They
approved this effort: "i like what you have make an effort for aep".

What worldline found running a vision with four efforts in parallel:
- Usage goes mostly to parallel threads re-reading long contexts and to redone
  work. High effort pays for itself on system design and hard bugs. It wastes
  usage on relays, merges, tooling and docs.
- Claude Code's Agent tool sets a sub-agent's effort only when instructions
  explicitly ask, so without a rule every sub-agent runs at its default.
- T3 Code sets a thread's effort at launch (`modelSelection.options.effort`)
  and can change it later. Claude offers low, medium, high, xhigh and max.
  Codex offers `model_reasoning_effort` low, medium and high.
- Cursor's pstack plugin (MIT, Lauren Tan,
  https://github.com/cursor/plugins/tree/main/pstack/skills) has two skills
  worth adapting, not installing:
  - `sharpen` asks what a top professional would do, the rawest material, the
    methods, and what would independently show the result is right. Then it has
    experiments settle choices and leaves taste to the human.
  - `reframe` gives ranked expert terms with verified links, borrows from
    neighbouring fields, names what was missed, and rewrites the description.

  pstack as a whole duplicates AEP's review and verification rules, so it is not
  installed. Credit it where it is adapted.
- Other ways of working the vision adopted, now only in its own files or the
  human's profile:
  - product calls inside a vision are the vision thread's, recorded, and
    reversible by the human;
  - every effort has creative freedom and may propose one thing more, shown in a
    demo;
  - each costly step runs once, at the point it is most effective, while review
    stays at two rounds;
  - a progress board, generated from the repository, is published after every
    merge (worldline's `tools/progress/`);
  - after a host restart or a usage limit, the vision wakes its threads and
    restarts its heartbeat.

# Constraints

- Two copies drift, so each rule has one home. Once the effort skill carries the
  effort rule, the human's profile line about it is removed.
- The protocol states rules. Tuning and per-tool mappings live in skills and
  references.
- No agent raises its own effort above the cap. Raising the cap is the human's
  call, and only in so many words.
- Scripts stay dependency-free Node, and shipped text stays within its word
  budgets.

# Checks

- [ ] A spec may carry `effort: low | medium | high`; `aep check` rejects any
  other value; `aep status` shows each open effort's level and the cap in force.
- [ ] The effort skill holds the default table (high for designing or building a
  system, tuning a model, migrating data or an unexplained bug; medium for
  tooling, CI, docs, polish and follow-ups) and the per-tool mapping (Claude,
  Codex, none). The vision skill fills the field when it drafts a spec, and
  starts each thread at that level.
- [ ] Sub-agents follow the level: a builder at its effort's level, a reviewer
  at high, a scout at medium, the vision thread at medium. Each tool's adapter
  says how to set it, including the explicit instruction Claude Code's Agent
  tool needs.
- [ ] The cap defaults to high, and the human can see it:
  - install, upgrade and `aep status` say "efforts are capped at high" and how
    to change it;
  - the cap can be lowered or raised in the human's profile and lowered by a
    vision;
  - the lowest cap that applies wins;
  - an effort that would need more stops and asks rather than exceeding it.
- [ ] An effort that changes level mid-way records the change and why in
  `# Decisions`, and returns to its spec's level afterwards.
- [ ] Spec drafting sharpens the task, adapted from pstack's `sharpen` with
  credit:
  - it asks what a top professional would do beyond the brief, the rawest
    material to start from, and the methods to use;
  - it asks what would independently show the result is right, and that
    question shapes the checks;
  - experiments settle choices, and taste goes to the human.
- [ ] An opt-in `aep:reframe` skill, adapted from pstack's `reframe` with credit,
  gives ranked expert terms with confirmed links, neighbouring fields and what
  was missed, and rewrites a vision's or design's description.
- [ ] The vision skill and templates carry what worldline adopted:
  - a grant key for product calls inside a vision;
  - creative freedom and one proposed extra, shown in a demo, in the spec
    template;
  - each costly step once, with two review rounds kept;
  - `aep board`, or a documented hook for a project's own board;
  - restart and usage-limit recovery in the vision loop.
- [ ] Released as the next minor version: changelog with upgrade notes,
  versions, manifest, adapters and index regenerated.
- [ ] `node src/scripts/verify.mjs` passes, with tests for the field, the cap,
  its notice and the check, and `node .aep/scripts/aep.mjs check` reports no
  failures.

# Needs you

- Merge: this changes AEP for every repository, so the merge is yours (`merge:
  human`). Ship it after merging with `claude plugin marketplace update
  aep-marketplace`, `claude plugin update aep@aep-marketplace`, and a restart.
