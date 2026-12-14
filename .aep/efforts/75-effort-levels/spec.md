---
merge: human
effort: high
build: 3
stage: review 2/2 (build 3)
review: "two rounds over the frozen scope: 8 Important, 10 Nit, all fixed but one Nit, declined"
status: implemented
---

# Outcome

AEP 5.4 makes agents cheaper where the work is easy, deeper where it is hard,
and never weaker than the work needs, without the human asking for any of it.
Every agent runs at the reasoning effort its work needs, under a cap the human
can see and change. The workflow itself carries what a strong engineer does
unprompted: it sharpens each task, keeps the expert words it meets in the
human's private list on the side, never in the way, reads the product's own vision where one exists,
proposes an iteration kit and a drive-the-app page so agents see the real app,
publishes a progress board after every merge, attacks a failing premise,
explains every number, reviews adversarially in the second round, and turns
recurring lessons into scripts and checks before prose. Ideas from pstack are
adapted into AEP's own steps, credited, never installed or copied. Released as
the next minor version.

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
- Woven in, not opt-in: each idea runs as a step of the existing workflow. Where
  a rule can be a script or a check rather than prose, it is one.
- pstack (MIT, Lauren Tan) is credited where an idea is adapted; its text is
  adapted, never copied.
- Scripts stay dependency-free Node, and shipped text stays within its word
  budgets.
- Large: built in parallel slices by builders on Opus, landing as one pull
  request. The merge stays the human's.

# Checks

Effort levels and the cap
- [x] A spec may carry `effort:` from `low` to `max` (above `high` only where a
  raised cap allows); `aep check` rejects any other value; `aep status` shows each open effort's level and the cap in force: validate rejects other values; status prints each level and the cap (verify effort)
- [x] The effort skill holds the default table (high for designing or building a
  system, tuning a model, migrating data or an unexplained bug; medium for
  tooling, CI, docs, polish and follow-ups) and the per-tool mapping (Claude,
  Codex, none). The vision skill fills the field when it drafts a spec, and
  starts each thread at that level: effort/levels.md holds the table; effort/runtimes.md maps it to Claude, T3 Code, Codex and none; vision.md fills effort: and launches at the level (verify effort, woven)
- [x] Sub-agents follow the level: a builder at its effort's level, a reviewer
  at high, a scout at medium, the vision thread at medium. Each tool's adapter
  says how to set it, including the explicit instruction Claude Code's Agent
  tool needs: levels.md and learn/models.md give each role its level (builder its effort's, reviewer high, scout medium, vision medium); each runtime page says how, Claude's Agent instruction included (verify woven)
- [x] The cap defaults to high, and the human can see it: install, upgrade,
  `aep status` and the session hook say "efforts are capped at high" and how to
  change it; the profile lowers or raises it, a vision only lowers it, the
  lowest wins. The cap never stops work: `aep open` starts a spec above it at
  the cap, and work that needs more keeps going at the cap and asks the human
  to raise it under `# Needs you` and in the next report, never pausing: install, upgrade, status and the session hook print the cap notice; profile and vision caps, lowest wins; aep open starts a spec above the cap at the cap and asks; no rule stops at the cap (verify effort, hooks, install, upgrade)
- [x] Inside the cap, an effort changes level freely without asking, records
  the change and why in `# Decisions`, and returns to its spec's level
  afterwards: levels.md: within the cap, change level without asking, record it in # Decisions, return to the spec's level after (verify woven)

The board
- [x] `aep board` writes a self-contained page for any repository: each vision's
  map, its milestones, efforts in flight with their checks and levels, merges
  over time, and what waits on the human. It reads only the repository: aep board writes one self-contained page with map, milestones, flight cards, merges chart and Needs you, read-only on the repository (verify board)
- [x] A project hook, `.aep/board.mjs`, adds the project's own sections; its
  failure is reported on the page and never stops the build: board.mjs runs the hook in a child process with a timeout; a throw, timeout or oversize output shows on the page and the build goes on (verify board)
- [x] The vision loop rebuilds and republishes the board after every merge: vision.md loop: after a merge, rebuild the board and launch what became ready; vision/running.md keeps it (verify woven)
- [x] Each open effort has a stage (plan, build, prove, review, land), derived
  from its record where it can be, else from its `stage:`, with an optional
  `measure:` against its target; `aep status --json` carries both, the board
  draws a stage bar per effort in flight and the vision's merged-of-all bar,
  and a heartbeat report shows the strip only when something changed, inline
  where the runtime renders, as text (`75-technology ■■■□□ review 1`) elsewhere: effortStage derives the stage, stage: only moves it on; status --json carries stage and measure; the board draws stage bars and the merged-of-all bar; running.md and write/visuals.md give the heartbeat strip (verify effort, board)

Seeing the real app
- [x] The iteration kit is the project's, one that grows: a vision on a project
  without one proposes an early effort that starts it, and efforts that build
  a new system add the tools it needs, never a new kit per vision. Templates by
  kind of project: game (state edit, time jump and rewind, live
  tuning, inspector, AI and log viewer), web (seed data, state switcher), CLI
  (fixtures, replay): vision.md proposes an early effort to start a kit where none exists; vision/iteration.md: one kit per project that grows, templates by kind (verify woven)
- [x] A project-local drive-the-app page (`skills/effort/drive.md`, from a
  template) tells agents how to start, drive and capture evidence from the real
  app; efforts verify through it. Adapted from pstack's
  `create-verification-skill`, credited: templates/drive.template.md and effort/verify.md drive the real app; credited to pstack's create-verification-skill (verify drive, woven)
- [x] The drive page stays honest: it names the paths it covers and the commit
  it was last verified on, `aep check` warns when those paths changed since,
  and an effort that changes them updates the page. Adapted from
  `maintain-verification-skill`, credited: aep check fingerprints the covered paths and warns on drift, no paths, no match or never verified; credited (verify drive)

The product and the words
- [x] An optional product page (`.aep/product.md`, from a template) is the
  project's design document minified to its stable core, about a page, above
  the milestone visions, which link it: purpose and who it is for, design
  pillars, core rules, non-goals, and look-and-feel principles (read before
  any visual or UI work and held to in review). Detail that changes often
  stays in the design document or specs, linked from it. Changes are the
  human's: agents propose them and never edit it silently. Agents read it when
  it exists; nothing breaks or warns without it: templates/product.template.md holds the stable core, the human's to change; visions link it; effort.md, ui.md and review read it; nothing warns without it (verify woven, check)
- [x] Install, and the upgrade to 5.4, draft `.aep/product.md` from the README,
  visions and any design document (distilling its stable core and linking the
  rest, never copying it) for the human to confirm; nothing writes it
  silently: install.md distills a design document's core and links the rest; install prints the draft notice while no product.md exists; the 5.4.0 upgrade notice says the agent drafts it for the human to confirm (verify install, upgrade, payload)
- [x] Learning words stays out of AEP's structure: `aep word` appends a term to
  the human's private `~/.aep/words.md`, one line a term (date, term, plain
  meaning, project, source), deduplicated, and never fails; no spec field,
  check, gate, stage, context section, review item or fold carries words, and
  no agent loads the file: aep word appends to ~/.aep/words.md, one line a term, deduplicated, and returns 0 when the file cannot be written; no spec field, check, stage, context section, review item or fold names words, and domain.md is back to main (verify effort: aep word tests; woven: no words in domain, sharpen or reframe)
- [x] A report carries at most one `New word:` line, only where a term truly
  helps, never required; a new vision still gets the full reframe once, before
  its map, not an offer, and the terms it teaches go to the same file: write.md ## A new word and write/reports.md: at most one New word: line, never required; reframe.md runs once per new vision before its map and sends its terms through aep word (verify woven)
- [x] Spec drafting sharpens the task (what a top professional would do, the
  rawest material, the methods, what would independently show it is right,
  which shapes the checks; experiments settle choices, taste goes to the
  human), adapted from pstack's `sharpen`, credited: effort/sharpen.md asks the four questions and the last shapes the checks; credited to pstack's sharpen (verify effort, woven)

Ways of working
- [x] Catch-up: when the human returns, the vision's report says what changed in
  plain words and lists every decision waiting with what is needed to decide it
  from the reply alone. Adapted from pstack's `ketchup`, credited: vision/running.md catch-up lists what changed and every decision waiting; credited to pstack's ketchup (verify woven)
- [x] Structure over text: a lesson that recurs becomes a type, lint, test or
  script before more prose, and the learn skill climbs that ladder. Adapted
  from `correct`, `encode-lessons` and `no-prose`, credited: learn.md climbs the ladder (type, lint, test, script before prose); credited (verify woven)
- [x] Attack the premise: when two fixes fail the same check, the shared premise
  is written down and tested directly before a third fix: effort/debugging.md: after two failed fixes, write the shared premise down and test it (verify woven)
- [x] Explain the number: every measured check names what limits the number and
  rules out measuring the wrong thing: effort/verify.md: Explain the number names the limit and rules out measuring the wrong thing (verify woven)
- [x] The second review round is adversarial: it tries to break the change.
  Adapted from pstack's `interrogate`, credited: review.md and agents/reviewer.md: the second round is adversarial; credited to pstack's interrogate (verify woven)
- [x] The two review rounds are a budget, with its why in the review skill: fixes
  and other changes never reset it; only a change to the spec mid-effort does,
  raising `build:` and showing `review 1/2 (build 2)`, the cause recorded. The
  scope is frozen before review: orders that arrive during build are folded
  into the spec first, and the budget starts at the freeze: review.md: the budget and its why, reset only by a spec change raising build: (review 1/2 (build 2)), and freeze the scope before review, the budget starting at the freeze; this effort ran its two rounds once over the frozen scope (verify effort, woven)
- [x] Design arena: only for a novel UI or architecture call with no precedent,
  and only at high effort, two or three prototypes are built and compared in
  the demo before committing to one: effort/prototype.md: The design arena, novel calls only, at high effort or above (verify woven)
- [x] Build the lever: bulk or repeated work gets its script or codemod first: effort/helpers.md: Build the lever first (verify woven)
- [x] Pull request and issue bodies are written for people with the full
  Markdown set (what changed and why, how it was proven, what needs a person),
  and end with one fold, closed by default, `<details><summary>AEP</summary>`,
  in one recorded, versioned layout (a fenced `aep` block: `fold`, `effort`,
  `vision`, `stage`, `checks`, `grants`, `bypass`, `decisions`, `review`,
  `links`), documented in the pull request template. Scripts write it
  (`aep fold`, and `aep land` on the pull request) and read it (`aep fold
  read`, `reconcile.mjs`); a round trip returns what was written, and
  `aep fold read` and `aep check` fail a malformed fold. It holds only what
  the repository holds, true for any collaborator: the writer strips absolute,
  home and network paths, worktree and scratch locations, thread or session
  ids and anything from the profile, and a test fails if one leaks: contract.mjs fold layout 1 with renderFold, parseFold and withFold; the pull request template documents it; aep fold writes and reads it, aep land writes it; round trip, malformed and leak tests (verify check, reconcile, land, woven)
- [x] Five more pstack ideas, credited, in the pages where they apply: the
  first review round's blast radius, its safety fact proven by running real
  code; fixing root causes, a guard only for a legitimate state; subtracting
  before adding, without unrelated cleanup; tests of behaviour, not
  implementation; and scripts, lifecycle steps and the heartbeat that converge
  when run again: review.md, agents/reviewer.md, debugging.md, effort.md, tdd.md, helpers.md and running.md carry the five, each credited (verify woven)
- [x] Reports are short and straight to the point, and a status, plan,
  comparison or catch-up leads with one small visual in the chat itself where
  the runtime can render one, its key points still said in words beside it (no
  separate site or link), plain text elsewhere; the text is Markdown (short
  headings, bold key words, exact names in backticks, bullet lists, tables for
  comparisons, fenced code blocks for commands, paths and code, callouts for
  what most needs the human, long or sensitive detail folded, and a secret
  named, never shown); each kind of report keeps a signature heading and a
  fixed section order, filled freely, empty sections dropped; the
  runtime-specific part is outside the protocol: write.md keeps reports short; write/visuals.md leads with one small in-chat visual, words beside it, the runtime table outside the protocol; Markdown, callouts, folded detail, secrets named never shown; write/reports.md gives each kind a signature heading and order (verify woven, budgets)
- [x] The vision skill and templates carry what worldline adopted: product
  calls under `product: vision`; creative freedom and one proposed extra shown
  in a demo; each costly step once with two review rounds kept; a heartbeat, every
  30 minutes or as the vision's `heartbeat:` says, on which the vision checks
  every thread, relays what landed, and nudges any stopped by a restart or a
  usage limit, armed per runtime as its page says: vision.md and vision/running.md carry product calls, one proposed extra, each costly step once with two rounds, and the heartbeat; the T3 and Claude Code pages arm it; heartbeat: validated and shown by status (verify effort, woven)

Models, the home, and any runtime
- [x] Shared files speak only in general terms: a spec's `model:` is a tier
  (`fast | strong | frontier`) and its `role:` a role word; `aep check` rejects
  a model's or a provider's name there, and warns where a shared file names a
  model from the human's roster. A role is a blueprint with a default tier and
  level, a reviewer never below its builder; the vocabulary and the masking are
  documented in one page, `skills/learn/models`: validate rejects a model's or provider's name in a spec's model: or role:, and warns on a roster name in a shared file; ROLES blueprints with their minimum; learn/models.md documents the vocabulary and the masking (verify effort, check, woven)
- [x] The human's profile masks the terms onto their own models (`models:`, each
  with its tiers, roles, `good-for` and `use: rare`, and `floor:`). `aep route`
  resolves a launch in one order (blueprint, caps, mask, runtime), takes the
  nearest stronger model where a tier is missing and says so, runs the second
  review round with a fresh context (another model only where asked or a
  trigger fires), and logs the pick locally, never in a pull request.
  `aep status` and the session hook show the mapping and list each gap, or ask
  for a roster where there is none: modelRoster reads tiers, roles, good-for, use: rare and floor:; aep route resolves blueprint, caps, mask, runtime, takes the nearest stronger and says so, runs round 2 on the default with a fresh context, logs locally; status and the hook show the mapping and gaps or ask for a roster (verify effort, hooks)
- [x] No compromise from the model choice, with its why on the models page: a
  model choice is never a cause of failure, and cost comes second. Only `scout`
  and `mechanical` (edits a check verifies) may run on `fast`; every role that
  designs, builds, debugs, reviews or judges resolves to `strong` or above, and
  `aep check` refuses a spec's `model: fast`. `aep route --escalate` redoes
  failed, hedged or model-traced work a tier up, recorded as a routing bug. A
  routing-table test pins both: learn/models.md No compromise; only scout and mechanical have min fast; validate refuses model: fast in any spec, vision or project rule; aep route --escalate goes a tier up, logged as a routing bug, and says so where the roster tops out; the routing-table test (verify effort)
- [x] Costly models run only when necessary, at what they are best at: an
  entry's `when:` names its triggers, a `use: rare` entry runs only when
  `--when` names one, and the trigger is recorded; `levels:` sets the entry's
  level per role, within the cap; `default: true` marks the model for any role.
  The human's roster is the worked example on the roster page and a test
  fixture: modelRoster reads when:, levels: (inline and block, digit keys) and default:; routeModel fires a rare entry only on a whole trigger and records it; learn/roster.md carries the human's roster, parsed equal to the test fixture (verify effort, payload)
- [x] Reachability is found, never stored: `aep route`, `aep status` and the
  session hook know which providers this machine can launch; an unreachable
  entry stays in the roster, and its job falls back up or across, never below
  the floor or the role's minimum, a level higher where it goes across, said as
  `3d ran on <model>: <preferred> is not reachable`; each such role is named
  once a session; the roster proposal marks what is reachable now and may cite
  research for `good-for`, its sources named: providerReach from --reach, AEP_REACH or sign-ins; route falls back up or across, never below the floor or the role minimum, a level higher across, said as '3d ran on X: Y is not reachable'; status and the hook name each role once; install.md and manage.md mark reachable entries and name sources (verify effort, hooks, woven)
- [x] Install and `/aep:manage` detect the runtimes and models, propose a
  roster, floor and cap, and write them only once the human confirms; the
  upgrade to 5.4 is not finished until they do: install.md and manage.md detect runtimes and models, propose roster, floor and cap, write them only on confirmation; the 5.4.0 upgrade notice holds until then (verify install, upgrade, payload)
- [x] A project's `.aep/rules/agents.md` may lower the cap and set the default
  tier; only the profile raises the cap, and a bad or higher value is reported: projectAgents reads .aep/rules/agents.md; effortCap lowers to it, refuses a raise with a problem; validate rejects a bad cap or model there (verify effort)
- [x] The human's global instructions file is retired into AEP: the session hook
  says what to offer by layout and where knowledge goes, in every repository;
  the protocol states which instructions win; shipping AEP is in its own
  `AGENTS.md`; the upgrade names each global-file part AEP now carries: session.mjs offers by layout and states where knowledge goes, in every repository; protocol Memory states precedence; AGENTS.md ships AEP; carriedLines names the global-file parts on --update (verify hooks, effort)
- [x] Core pages name no runtime-only tool: each runtime's controls (level,
  model, visual, timer, checks wait) live on the runtime pages, each with a
  fallback, and `aep check` fails a core page that names one: check.mjs checkRuntimeNeutral fails a core page naming a runtime-only tool and allows the runtime pages; runtimes.md holds level, model, visual, timer and checks wait, each with a fallback (verify check, effort, woven)
- [x] The AEP home is documented in one place (what `~/.aep/` holds, `AEP_HOME`,
  which setting wins), and `aep status` prints where it is and every
  override in force: learn/home.md documents ~/.aep/, AEP_HOME and precedence; aep status prints the home and every override in force (verify effort)

Release
- [x] Released as 5.4.0: changelog with upgrade notes, versions, manifest,
  adapters and index regenerated, and the README current: CHANGELOG 5.4.0 with Upgrading; versions, manifest, adapters and index regenerated; README current (verify payload, stamps)
- [x] A 5.3.0 repository upgrades cleanly, its open efforts keeping their specs
  and worktrees. `aep bodies` moves open pull request and issue bodies to the
  fold: a dry run first, each item's before and after; only bodies AEP wrote,
  and only their AEP section; `--apply` for all or the numbers approved; the
  human part rewritten only when the human asks; a second run changes nothing.
  The ship steps are in AEP's own `AGENTS.md`: a 5.3.0 repository upgrades with its efforts' specs and worktrees kept; aep bodies dry run, --apply, AEP sections only, a second run changes nothing; AGENTS.md has the ship steps (verify upgrade)
- [x] `node src/scripts/verify.mjs` passes with tests for every script-backed
  claim above (the field, the cap and its notice, the board and its hook, the
  drive staleness warning, the routing table, triggers, reachability and
  escalation, `aep word`, and specs and close unchanged), and `node .aep/scripts/aep.mjs check` reports no failures: node src/scripts/verify.mjs: 2072 passed, 0 failed, 30 sections; aep check: 66 artifacts, 0 failures, 0 warnings

# Decisions

- The cap is `effort-cap:` in the frontmatter of `~/.aep/profile.md`, the same key a vision uses: the profile reaches every tool, where `CLAUDE.md` reaches only Claude, and one key name means one thing to learn.
- Two scales: a spec says `low`, `medium` or `high` (how hard the work is); a cap may also be `xhigh` or `max`, so the human can open a tool's costlier settings without any spec asking for them by default.
- A cap value that is not a level is ignored and reported, never read as a raise, so a typo cannot lift the ceiling.
- Claude Code: the plugin's reviewer and scout carry `effort:` in their definitions as a fallback, and the builder carries none, because the docs say a sub-agent given no level inherits the spawning agent's, which is the effort's own. The levels page is the explicit instruction the Agent tool's `effort` parameter waits for. Verified against code.claude.com/docs (sub-agents, model-config, skills).
- OpenCode's agent wrappers carry no level: OpenCode routes an unknown agent key silently into provider options, and no option name was verified, so the levels page's "none" row applies there.
- T3 Code sets a thread's level with `modelSelection.options.effort`, verified with `orchestrator_capabilities` (Claude models offer low to max); Codex with `model_reasoning_effort` from its config reference, `-c` override inferred from the generic flag.
- Widened on 2026-12-14, through the vision thread: the human first moved `aep board` out to an effort of its own, then reversed that and widened this effort to carry everything, the board included, with pstack's ideas woven into AEP's own workflow so they happen automatically. Their words: "make everything the aep 75 effort ... pstack not hard copy, incorporated into aep workflow, i want it to be automated; for example the reframe, i want to learn as i go the expert words." The Outcome and Checks were rewritten for it; the narrower `board:` command hook built first was replaced by a generic board with a project hook.
- Recovery is a heartbeat, as the human reframed it on 2026-12-14 through the vision thread: a mechanical timer, every 30 minutes unless the vision's `heartbeat:` says otherwise (at least `10m`, or `off`), on which the vision thread checks every thread under it, notes each one's state, relays what landed, and nudges any that stopped after a restart or usage limit; waking is one thing a beat can do, not its purpose. It replaces both 5.2's "no heartbeat" and this effort's earlier "one long fallback wake". The setting lives in the vision file, beside its other grants, and `aep check` validates it; the runtime pages say how to arm it (T3 Code's interval `schedule_task`, Claude Code's `/loop`). Polling a thread between beats stays forbidden.
- Review keeps two rounds: the second runs whenever the first changed anything, not only after a non-trivial fix, as the human asked; a fix can break what the first reviewer passed.
- `product: vision` is a vision field the guard does not read: it grants decisions, not an irreversible act. Calls are recorded in the effort's `# Decisions`, as worldline did.
- Sharpening is an effort page loaded at spec drafting, so it runs on every effort at the cost of four questions; reframe is its own skill, which the vision runs once per new vision (below). Both are adapted, not copied, and credit pstack (MIT, Lauren Tan); the suite pins the credit.
- New pages (`effort/levels`, `effort/sharpen`, `vision/running`) instead of growing `effort.md` and `vision.md`, which sat at their 900-word budget; both were trimmed to fit (897 and 899).
- Fixed this spec's `merge: ask` to `merge: human`: `aep check` failed on it, since `ask` is not a merge mode, and the human merging is what it meant.
- Fixed the same shape in the 5.0 upgrade notice, which counted "eleven skills": it now lists them without a count.
- Review round 1 (2 Important, 9 Nit): a raise of the cap goes only to the profile, since a vision can only lower it; the cap rule is stated in the protocol (rule 6's stop list and the decision table), not only in a skill page; the session hook says the cap in its own section ahead of the efforts; `status --repos` reports a bad cap from any repository; Codex's in-session form, unverified, was dropped. Declined: "a sub-agent given no level inherits its spawner's" is in Claude Code's sub-agent docs (Choose an effort level), so it stays.
- A profile saved with a byte-order mark lost its frontmatter silently; the same shape sat in every frontmatter reader (the contract's, the board's, the guard's, the hooks', the index's), and all now tolerate one.
- Narrowed on 2026-12-14, through the vision thread: no manual. Their words: "the idea of the manual ... will alter the way aep works, i don't want to do that". The product's core became an optional `.aep/product.md`, the product's own vision above the milestone visions, which link it; nothing checks for it. Expert words go where AEP already keeps the problem's words, a context's vocabulary through the domain page, and reports still teach them on `New word:` lines. The spec `# Words` section, its check, the close glossary merge and the manual's checks were built and then removed; specs, `aep close` and `aep check` behave as before, except the agreed additions (effort levels and the cap, the board, the iteration kit and drive-page warning, reports).
- Reframe runs by itself once for every new vision, inside the interview and before the map, as the human asked ("for example the reframe ... i want it to be automated"), and again only on request; it still rewrites nothing without a yes.
- pstack ideas sit at the step where each pays, not behind commands: the verify page (explain the number, attack the premise, the drive page), the second review round's brief (adversarial), the prototype page (design arena, only for a novel design at high effort or above), the helpers page (build the lever), the learn skill (the ladder), the running page (catch-up). Each adapted page credits pstack, and the README credits it under its licence.
- The drive page lives at `.aep/skills/effort/drive.md`, a repository note beside the effort skill that upgrades already keep, so no new location or ownership rule was needed. The staleness warning needs `paths:` and `verified:` and is silent when the page is absent.
- `aep board` writes to `.aep/scratch/board/` (per clone, never committed) or `--out`, and its page loads nothing from the network; "Waiting on you" comes first because it is the part that needs action. Publishing is the vision thread's, wherever the human asked, since the place differs per project.
- Fixed two pre-existing defects found while building the board: a `# Needs you` bullet wrapped over two lines lost its second line in `aep status` and the board; `board.mjs`'s copy of the base resolution was replaced by exporting `knownBase` from `aep.mjs`.
- Review round 1 over the widened branch (3 Important, 7 Nit), all fixed: the board's project hook runs in a child process with a hard timeout, so a hook that never settles, holds handles open or exits cannot hang or kill the build; `verified:` on the drive page is a fingerprint of the covered files, not a commit, since landing squash-merges and deletes the branch whose head a commit would name; a spec above the cap waits on the human and is never launched lower, while the fixed levels (reviewer, scout, vision thread) are lowered to the cap; the board's links are allow-listed, `aep board` stops cleanly on a bad flag, and its page shows `~/.aep/profile.md`, not a home path; reframe for a new vision starts from the interview and, when the human said not to ask, rides in the report; text trimmed for word budgets in `t3code.md` and `vision.md` was restored; the changelog lists every visible fix; and the tests now cover hook hangs, empty repositories, link filtering, squash merges, the no-paths drive page and `status --repos`.
- Added on 2026-12-14, through the vision thread: reports are short and lead with a small visual rendered in the chat where the runtime can, never a separate site. Their words: "i like short responses and feedback text from ai to the point straight to it." The rule is in the write skill, the runtime table (T3 Code's `html_preview` then `html_render`) beside it, and nothing runtime-specific in the protocol. Refined the same day: short is not cryptic, and a visual never replaces the text; its key points are said in words beside it. Their words: "not to short alongside visualisation needs to be text". Refined again: report text is Markdown, with short headings, bold key words, bullet lists and tables for comparisons, so it scans beside the visual; a commit message stays plain text, since git does not render Markdown. Their words: "text reported by the agent should utilize md files style things". Then: callouts (`> [!NOTE]`, `> [!WARNING]`, `> [!IMPORTANT]`) for what most needs the human's eye, long or sensitive detail folded in `<details>`, plain bold where a runtime renders neither, and a secret never shown, folded or not, only named. The human confirmed the full set: headings, bold, lists, tables, callouts, collapsed details, and fenced code blocks for commands, paths and code when needed. Last: an exact name (a file, a command, a setting, a term to notice) is marked inline in backticks, as `product.md`, `aep board`, `effort: high`.
- Review round 2, adversarial (1 Important, 6 Nit), all fixed: `aep open` refuses a spec above the cap in force, so the rule is a script rather than prose, and the session hook says an effort above its cap waits; a drive page whose `paths:` cover the page itself leaves itself out of the fingerprint, so setting `verified:` settles; the drive warning no longer claims every covered file changed, and a listing too large to read warns instead of going quiet; a board hook that prints over 64 MB is reported as that, not as a timeout, and the hook comment no longer overpromises about child processes; the chat shows a summary of the board, never the page. The round confirmed the hook's isolation, the fingerprint across CRLF, LFS, sparse checkouts and submodules, and `needsYou()` against all 272 specs in the workspace (no differences).
- Added on 2026-12-14, through the vision thread: `.aep/product.md` ships in 5.4, drafted at install and at the upgrade for the human to confirm, from the README, visions and any design document, a design document linked and never copied; never written silently. The script cannot judge what a product is, so `install.mjs` prints the reminder while there is none and the install skill and the manage skill's upgrade do the drafting.
- Added on 2026-12-14, through the vision thread: `product.md` gets `# Look and feel`, the product's one style or a link to its design system, read by the UI page before visual work and held to by the reviewer's standards; no new mechanism. The iteration kit is the project's, one that grows: a vision proposes starting it only where the project has none, and otherwise efforts add the tools their systems need; the drive page is likewise one per project.
- Added on 2026-12-14, through the vision thread: progress by stage, not by ticks, because checks often sit at 0/N until late (worldline's 75-technology showed 0/11 in review). The stage is the later of what the record shows and what `stage:` says, so a stale `stage:` never pulls an effort back; the record reads no forge, keeping `aep status` offline, so review rounds and the pull request's state come through `stage:` (`review 2`). A strip fills one segment per stage done, as in the human's example. The strip's rules live on a new `write/visuals` page, with the in-chat visual rules moved there from the write skill, which sat at its word budget.
- Sharpened on 2026-12-14, through the vision thread: `product.md` is the design document minified, its stable core in about a page: purpose and who it is for, design pillars, core rules, non-goals, and look-and-feel principles. Detail that changes often stays in the design document (worldline's `specs/specs.md`) or the specs, linked from it. Changes are rare and the human's: agents propose them and never edit it silently, and the rule is written into the page itself, which every agent reads, so no skill had to grow. The north star went into `# Product`'s purpose, since the human's list did not name it. Their words: "it is the design document but minified; it has the core things that are less subject to change, making it more stable."
- Added on 2026-12-14, through the vision thread: each kind of report has a recognizable shape, a signature heading and a fixed section order (heartbeat, catch-up, landed, needs you, blocked, plan, explainer), on a new write page, `reports`, since the write skill was at its word budget; the report row of its table now points there. The agent fills the sections freely and drops empty ones. The heading emoji are signatures, which the page says, so they do not contradict the write skill's rule against decorative emoji. The vision's running page points its heartbeat and catch-up at the patterns. Their words: "each type of report has a way structure ... but not limit the agent, so it is easy to follow and beautiful to look at."
- Decided on 2026-12-14 by the human, through the vision thread, replacing "work that needs more stops and asks": the cap never stops work. Inside the cap an agent changes level freely, without asking, and records it in `# Decisions`; above it, it keeps working at the cap and asks the human to raise it, under `# Needs you` and in the next report, never pausing. So `aep open` no longer refuses a spec above the cap (round 2's fix): it opens it at the cap with a warning that says to ask, and `aep status` and the session hook list the ask as waiting on the human. Rule 6 loses its fourth stop. This matches pstack's `principle-never-block-on-the-human`, credited on the levels page.
- Added on 2026-12-14, through the vision thread: five more pstack ideas, each where it acts and credited, no copies and no new commands. Blast radius in review round 1 and the reviewer; fix root causes on the debugging page; subtract before you add in the build step; test behaviour, not implementation, on the tdd page; make operations idempotent on the helpers page (scripts and lifecycle steps), the heartbeat, and for AEP's own scripts in `AGENTS.md` and specs. AEP's scripts already converge where it matters (`aep land` reruns on every wake, `aep close` twice reports it already closed, a second install changes nothing, each tested), so the rule is stated rather than retrofitted.
- Decided on 2026-12-14 by the human, through the vision thread: pull request and issue bodies are written for people, and everything for agents goes last in one closed fold, `<details><summary>AEP</summary>`; nothing agent-only outside it. AEP 5.0 wrote such a fold and 5.1 moved the markers to a bare HTML comment; the fold now holds the markers, inside an HTML comment so they stay out of sight when it is opened, next to the readable agent detail (checks with evidence, decisions, review findings, grants and bypasses). `reconcile.mjs` already read both forms, so old bodies still tie to their efforts. The fold's summary names AEP, the one place a body does; the write skill says so. `aep check` enforces the shape on the two body templates, since bodies themselves live on the forge; the landing step and the tracker skill rewrite the body from the template before it is marked ready. This repository's own `.github/pull_request_template.md` is rewritten from the new template.
- Decided on 2026-12-14 by the human, through the vision thread: the fold is a recorded, stable format. Layout 1 is one fenced `aep` block in the fold, keys `fold` (the layout number), `effort`, `vision`, `stage`, `checks`, `grants`, `bypass`, `decisions`, `review`, `links`, in that order, `none` where empty, recorded in the pull request template, which the tracker and landing pages load. `contract.mjs` holds the layout, writer and parser; `aep fold` writes a body's fold from the spec and reads one back (`fold read`, stopping on a malformed one); `aep land` writes it into the pull request each run, editing only when it changed; `reconcile.mjs` reads the effort from it first. The readable agent detail that the previous decision put in the fold (each check's evidence, each decision) stays in the spec, which `links` names: a fixed layout cannot carry free prose, and the spec is canonical. A new optional spec field, `review:`, records the review outcome for the fold, written by the review skill's report step. The template's example moved to a four-backtick fence, so the fold's own fence can sit inside it.
- Decided on 2026-12-14 by the human, through the vision thread: the fold holds nothing about one user's local setup. Its values already came only from the repository (the spec, the vision file, git), so the cap and the profile never reached it; the free-text values (`bypass`, `review`) could. The writer, `renderFold`, strips local data from every value to `<local>`: drive, network, home and common absolute POSIX paths, `.aep/scratch` and `.aep/worktrees` locations, UUID-shaped thread or session ids, and `effort-cap`. Stripping rather than refusing keeps `aep land` from stopping on a reason someone typed; `aep fold` reports what it left out. Checks stay a count, with their evidence reached through the repository link to the spec.
- The shouting scan flagged `> [!WARNING]` in the write skill. A word in backticks is shown, not said, the same reason the scan already skips fences, so the scan now skips inline code rather than the skill avoiding the callout names. Fixing it showed a pre-existing bug of the same shape: removing a fence's lines shifted the line number of every later hit. Fences are now blanked, line count kept, and both have tests that fail when the fix is reverted.
- The profile lines this release absorbs are not removed in this effort: removing them before the merge and plugin update would leave every session without the rule.
- Added on 2026-12-14 by the human, through the vision thread: model routing, the global `CLAUDE.md` retired into AEP, a provider- and app-neutral check, and the AEP home in one place. Choices: the tier map lives as two flat keys, `model-strong:` and `model-fast:`, each a list of `provider/model`, because the frontmatter parser is flat and one list per tier reads at a glance; Claude's defaults are opus and sonnet. A spec may write `openai/strong` to ask for a provider, still naming a tier. Default tiers follow the levels table: strong for design, hard bugs, tooling and docs; fast only for mechanical work and scouts. The project setting is a rule, `.aep/rules/agents.md`, since a rule already tightens and never loosens, which is the cap's shape; it is read where the cap is computed, so open, status, install and the hook all see it. The dispatch log is per clone under `.aep/scratch/`, already ignored by git and stripped from the fold.
- The global file's sections each have a home: the layout table and the memory rule in the session hook, which now speaks outside AEP repositories too (shown the profile and references there as well, so nothing is lost when the file goes); "a project's instructions outrank this file" in the protocol's Memory section; "sub-agents on Opus" in the profile's tier map; shipping AEP in this repository's `AGENTS.md`. The hook is Claude Code's; runtimes without a session hook already get the layout offers from each skill wrapper's fallback lines. The upgrade detects the carried parts by wording, per `##` section and per line before the first, and never names a part it does not recognise.
- The neutrality check lives in `aep check`, a structural rung rather than prose: three runtime pages may name runtime-only tools (`effort/runtimes`, new, and the vision's `t3code` and `claude-code`). The levels page's tool table, the visuals table and the landing page's checks wait moved to `effort/runtimes`, which freed the levels page for tiers. The tool list is the known runtime-only names (T3 Code's MCP tools, Claude Code's harness tools, `mcp__` names, the Agent tool); naming a runtime itself stays allowed.
- `aep status` lists only overrides that change something (a cap from the profile, the roster, `AEP_HOME`, the disk environment variables), and names values, never the profile's prose; a repository's own `rules/agents.md` is shown with that repository. The protocol, at its 1000-word budget, made room by folding the learn pointer into its Memory section and shortening Ownership.
- Redesigned on 2026-12-14 by the human, through the vision thread, replacing the tier map above (`model-strong:`, `model-fast:`, `openai/strong`, the `agents.md` log): the repository speaks only in general terms (a level, a tier, a role), and each person's profile masks them onto their own models with a roster. Their direction: shared files name no model or provider, so a repository reads the same to every collaborator; a role is a blueprint; the parent sets a sub-agent's role, and a builder's tier and level, within the caps and never below the role's floor; the roster is proposed and confirmed, never written silently. Choices: `frontier` is a third tier, for what strong failed twice, so the costliest models are asked for by need, not by name. Roster entries are maps under `models:` (the frontmatter parser learned list items that are maps); `tier`/`roles` take one value or a list; an entry without roles serves every base role, so a short roster works. Routing picks the cheapest entry, by tier then roster order, a named role before a general entry; `use: rare` needs a reason unless frontier was asked. The floor names a model: nothing that serves only the floor's tier or below runs, other than the floor itself, so a cheaper model the human keeps listed cannot slip under it. The log is `.aep/scratch/<effort>/log.md`, written only by `aep route --log`.
- The review rounds are a budget, as the human clarified through the vision thread: two rounds keep an effort from looping between build and review; fixes and other changes never reset them; only a change to the spec mid-effort resets them to a fresh pair, raising `build:`, recorded with its cause. This effort's own checks changed for the roster after round 1 over e4106d9, so `build:` is 2 and it gets a fresh pair.
- Review round 1 over e4106d9 (5 Important, 11 Nit), all fixed or overtaken by the redesign: a `<details>` or `<summary>` tag in a fold value is escaped so it cannot end the fold early; the writer also strips `file:` URLs, `~user` paths and every absolute POSIX path, keeping URLs and repository paths; this repository's `.github/pull_request_template.md` is the shipped one; the board names a project rule by its repository path; `aep land` that rewrote a body waits a pass before merging, so a fresh check run triggered by the edit is not raced; `reconcile` finds a fold that is not last; the carried-lines patterns no longer name a human's own `## Testing` or `## Git`; the session hook does not mistake a home-directory `.aep/` (the AEP home) for a broken install; the product reminder prints only on a fresh install or an upgrade from below 5.4; `--repos` shows each repository's own rule and the mapping only for one repository; the fold usage names `--bypass`.
- Added on 2026-12-14 by the human, through the vision thread, with worldline halted until 5.4 ships: the upgrade path. A 5.3.0 fixture with open efforts upgrades with their specs, branches and worktrees intact (a worktree keeps the old `.aep/` until the upgrade is merged into its branch, as `aep land` does, which the manage skill now says). `aep bodies` migrates open bodies, corrected by the human: by default only the AEP section changes and every other byte stays; only bodies AEP wrote, known by AEP's own marker, since the label job labels people's pull requests too; a rewrite of the human part is opt-in, shown per item first; idempotent, with tests. Built by a builder on Opus in its own worktree and cherry-picked.
- Fixed the same shape the bodies builder found: `aep land` and `aep fold --body` added a fold beside a 5.3 comment that was not last in the body; both now take out every AEP marker block outside code, as `aep bodies` does.
- `merge: ask` is a merge mode again, meaning the same as `human`, since the vision thread and the human write it; it replaces this spec's earlier fix of `ask` to `human`, which the spec keeps. A spec's `effort:` now takes the whole cap scale (`xhigh`, `max`), replacing "a spec says low, medium or high": the cap, not the field, keeps a spec from running there, and `aep open` and `aep status` already say when it is above the cap.
- Review round 1 of build 2 (5 Important, 8 Nit), all fixed but one part declined. Routing never runs a weaker or barred model unsaid: past the asked tier and above, a rare model that serves comes next, then the strongest model there is, with the gap named. The floor shuts out only what is listed before it at its own tier, so same-tier models after it run (a second round can avoid the floor). A 5.3 comment counts as AEP's only in the shape AEP wrote it (an effort's path, or a vision the repository has), and a layout-1 fold a person quotes in a fence of their own ties nothing, so reconcile, `aep bodies`, `land` and `fold --body` keep a person's look-alike comments byte for byte. `role:` rejects model and provider words. `aep route` refuses a bad `--level` and says when a fixed role ignores one; a floor that lifts a tier is named as the cause; the roster takes block lists; the session hook shows the mapping; a third review round or another budget is no stage, the budget now a check; the specs' floor wording matches the code. Declined: `aep check` warning on `effort: max` under a lower cap, since the cap is each person's and `check` judges what the repository holds; `aep open` and `aep status` say it to the person whose cap it is.
- Decided on 2026-12-14 by the human, through the vision thread: build everything, then review once, and the rule behind it, freeze the scope before review. Orders that arrive during build are folded into the spec before review starts, and the two-round budget starts at the freeze, so a late order no longer throws away review work; a spec change after the freeze still resets the pair. This effort's rounds so far (round 1 over e4106d9, and rounds 1 and 2 of build 2, whose fixes stay in 2e8976f and 0c76d88) are superseded by this spec change: `build:` is 3, and the two rounds run once, on the frozen scope.
- Decided on 2026-12-14 by the human, through the vision thread: no compromise on quality from the model choice. A model choice must never be a cause of failure; cost comes second. `fast` serves only the two roles plainly within its reach, `scout` (read-only) and a new base role, `mechanical` (edits a check verifies); every other role has a minimum of `strong`, so a builder, reviewer, vision thread or specialist never resolves to a fast entry, and the last resort never drops below it either: with nothing at strong or above, the runtime's own model runs, said. A spec's `model: fast` fails `aep check` and a project's is ignored with a problem, since a builder builds logic. `aep route --escalate <why>` redoes work one tier up and records the reason in the local log, a failure traced to a model being a routing bug to fix in the roster or the blueprint.
- Added on 2026-12-14 by the human, through the vision thread: costly models only when necessary and only at what they are best at. An entry's `when:` lists its triggers; a `use: rare` entry runs only when `--when` names one of them (frontier asked for, or `--escalate`, is the trigger it states), and the route records it; a rare entry with no `when:` takes any stated reason, as before, `--reason` being the flag's other name. `levels:` is the entry's level per role, `any` for the rest; the order is the parent's `--level`, then the spec's `effort:` for the roles that take the effort's level, then the entry's, then the blueprint's, all under the cap, since the spec judges the work and the profile the model. An entry serves its `roles:` and its `levels:` keys; `default: true` serves any role, after the entries that name it. The frontmatter parser learned the inline map (`{ a: b }`) the human's roster uses, and an inline list splits only at top-level commas, so a trigger may hold a parenthesis with commas. The second review round runs on the default model with a fresh context, as the human set; `--avoid` stays for asking another model, and a `when:` trigger (adversarial review of 3d or art work) brings the specialist.
- Added on 2026-12-14 by the human, through the vision thread: models the human cannot reach yet. Reachability is found at each launch, never stored: `--reach` or `AEP_REACH` name the providers the runtime can launch; otherwise a provider is reachable when its sign-in is on this machine (Claude: its config directory or key; OpenAI: Codex's `auth.json` or its key; Google: Gemini's settings or its key), and a provider AEP does not know is taken as reachable, its launch being the test. When nothing in the roster is reachable, the finding is distrusted and set aside, said, so a machine with no sign-ins (CI) routes as before. An unreachable pick falls back up or across, never below the floor or the role's minimum, one level higher where it goes across (within the cap), said as `<role> ran on <model>: <preferred> is not reachable`; a lower tier runs only when nothing at the asked tier or above is reachable, named as a gap. `aep status` and the session hook name each role whose preferred model is unreachable.
- Decided on 2026-12-14 by the human, through the vision thread: learning words is not part of AEP's structure and never gets in the way, replacing expert words in contexts and one to three words a spec. `aep word` appends a term to the private `~/.aep/words.md` (date, term, plain meaning, project, source), one line a term, and never fails; nothing reads the file. Removed: the domain page's `The field's words`, sharpening's terms into contexts, the learn table's vocabulary row and reports' required `New word:` lines; a report carries at most one. Reframe stays, and its terms go to the same file. The context template's `## Vocabulary`, older than this effort, stays: it holds the area's domain words, not the human's learning.

- Review round 1 of build 3, the first over the frozen scope (4 Important, 7 Nit), all fixed but one Nit. A trigger fires only whole, alone or inside a longer account, never by a part of it, so `adversarial review` no longer brings the 3d model to an ordinary second round. A quote opens only at the start of a value or an item, so `the human's call` in an inline list no longer glues items together; `stripComment` had the same shape and is fixed with it. A spec's `model: fast` is refused for every role, as the check says, since mechanical work takes fast from its role's blueprint. An unreachable role is named once. Escalating at frontier says there is no tier above; a default model picked above the asked tier is a gap, not a note; the docs say when a lower tier runs; `levels:` also reads as a block map; the route summary says a model is unreachable once. The check naming the worked example's page was corrected to the roster page, where it lives: a correction of where, not of what, so the budget stands. Declined: `aep word` writing `·` in a term as `-`, since the dot separates the file's fields and a term holding one is all but unheard of. The parser change was proven against 1904 frontmatter files in the workspace: no difference from `main`.
- Review round 2 of build 3, adversarial and with a fresh context (4 Important, 3 Nit), all fixed; the review budget is spent. `aep status` named an unreachable model once per model, so a sibling role dropped out and a role two unreachable models list was named twice: it now names each role once, with the model that role would pick and what runs instead. Four pages still steered mechanical work to a spec's `model: fast`, which `aep check` refuses: the levels table, the effort skill, the home page's example rule and the models page now say `role: mechanical`. A trigger matched on spaces only, so punctuation kept a whole trigger from firing: both sides are now compared word by word. A block-map key starting with a digit (`3d: high`) was not read. Nits: YAML's doubled quote inside single quotes is read as one quote, in `stripComment`, `splitTop` and `unquote` alike (the same shape in three places); an escalation that the roster cannot serve above the current tier says so, rather than claiming it went up; a list inside a block map is an error, not a stray entry; a stale test label. The parser change reads all 1,903 frontmatter files in the workspace exactly as before.
- Wording, after the vision's pstack overlap check: credit is not licence to copy. Ten passages shared runs of 8 to 26 words with pstack (reframe, root causes, sharpen, ketchup, create-verification-skill, test behaviour). Each is rewritten in AEP's own words, keeping the idea and the credit. Across everything this effort adds, the only run of 8 or more words still shared with pstack is the credit link itself. A wording fix, not a spec change, so it starts no review round.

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
- Confirm your model roster: after the plugin update, `/aep:manage` proposes
  one in `~/.aep/profile.md` from the models you can reach, and writes it only
  on your yes. The vision thread holds yours (Opus the default, Sonnet for
  scouts and the floor, Fable and Astra rare, with their `when:` triggers);
  Astra shows as not reachable until you have a GPT subscription, and its jobs
  run on Opus meanwhile.
- worldline: run `/aep:manage` there to upgrade, then `aep bodies` (a dry run)
  and approve what `--apply` writes.
- After the plugin update, the upgrade names the parts of `~/.claude/CLAUDE.md`
  AEP now carries (all five today: the precedence line, `## AEP`, `## Memory`,
  `## Shipping a change to AEP`, `## Sub-agent model`); delete them then.
