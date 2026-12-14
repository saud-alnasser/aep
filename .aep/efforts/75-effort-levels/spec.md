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
  - ~~`aep board`, or a documented hook for a project's own board;~~ moved
    out of this effort by the human on 2026-12-14 (see # Decisions);
  - restart and usage-limit recovery in the vision loop.
- [ ] Released as the next minor version: changelog with upgrade notes,
  versions, manifest, adapters and index regenerated.
- [ ] `node src/scripts/verify.mjs` passes, with tests for the field, the cap,
  its notice and the check, and `node .aep/scripts/aep.mjs check` reports no
  failures.

# Decisions

- The cap is `effort-cap:` in the frontmatter of `~/.aep/profile.md`, the same key a vision uses: the profile reaches every tool, where `CLAUDE.md` reaches only Claude, and one key name means one thing to learn.
- Two scales: a spec says `low`, `medium` or `high` (how hard the work is); a cap may also be `xhigh` or `max`, so the human can open a tool's costlier settings without any spec asking for them by default.
- A cap value that is not a level is ignored and reported, never read as a raise, so a typo cannot lift the ceiling.
- Claude Code: the plugin's reviewer and scout carry `effort:` in their definitions as a fallback, and the builder carries none, because the docs say a sub-agent given no level inherits the spawning agent's, which is the effort's own. The levels page is the explicit instruction the Agent tool's `effort` parameter waits for. Verified against code.claude.com/docs (sub-agents, model-config, skills).
- OpenCode's agent wrappers carry no level: OpenCode routes an unknown agent key silently into provider options, and no option name was verified, so the levels page's "none" row applies there.
- T3 Code sets a thread's level with `modelSelection.options.effort`, verified with `orchestrator_capabilities` (Claude models offer low to max); Codex with `model_reasoning_effort` from its config reference, `-c` override inferred from the generic flag.
- `aep board` and the board hook left this effort mid-build: the human moved them, through the vision thread on 2026-12-14, to an AEP effort of their own after this one merges. The command, the `board:` setting, its tests and its text were taken out; nothing here refers to a board.
- "Restarts its heartbeat" became one long fallback wake, at least 30 minutes apart and only to reconcile, replacing 5.2's "no heartbeat"; polling stays forbidden. A restart or a usage limit loses wakes, and without one the vision waits on the human.
- Review keeps two rounds: the second runs whenever the first changed anything, not only after a non-trivial fix, as the human asked; a fix can break what the first reviewer passed.
- `product: vision` is a vision field the guard does not read: it grants decisions, not an irreversible act. Calls are recorded in the effort's `# Decisions`, as worldline did.
- Sharpening is an effort page loaded at spec drafting, so it runs on every effort at the cost of four questions; reframe is its own opt-in skill, offered once per new vision. Both are adapted, not copied, and credit pstack (MIT, Lauren Tan); the suite pins the credit.
- New pages (`effort/levels`, `effort/sharpen`, `vision/running`) instead of growing `effort.md` and `vision.md`, which sat at their 900-word budget; both were trimmed to fit (897 and 899).
- Fixed this spec's `merge: ask` to `merge: human`: `aep check` failed on it, since `ask` is not a merge mode, and the human merging is what it meant.
- Fixed the same shape in the 5.0 upgrade notice, which counted "eleven skills": it now lists them without a count.
- Review round 1 (2 Important, 9 Nit): a raise of the cap goes only to the profile, since a vision can only lower it; the cap rule is stated in the protocol (rule 6's stop list and the decision table), not only in a skill page; the session hook says the cap in its own section ahead of the efforts; `status --repos` reports a bad cap from any repository; Codex's in-session form, unverified, was dropped. Declined: "a sub-agent given no level inherits its spawner's" is in Claude Code's sub-agent docs (Choose an effort level), so it stays.
- A profile saved with a byte-order mark lost its frontmatter silently; the same shape sat in every frontmatter reader (the contract's, the board's, the guard's, the hooks', the index's), and all now tolerate one.
- The profile lines this release absorbs are not removed in this effort: removing them before the merge and plugin update would leave every session without the rule.

# Needs you

- Merge: this changes AEP for every repository, so the merge is yours (`merge:
  human`). Ship it after merging with `claude plugin marketplace update
  aep-marketplace`, `claude plugin update aep@aep-marketplace`, and a restart.
- After the plugin update, remove the two 2026-12-14 lines from
  `~/.aep/profile.md` that AEP now carries (thread effort levels; each costly
  step once with two reviews), so each rule has one home. The vision thread can
  do it for you.
- The cap stays at high unless you add `effort-cap:` to the profile's
  frontmatter.
