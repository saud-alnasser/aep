# AEP 5: stand beside the agent

Research synthesis, 2026-12-06. Sources: worldline transcripts (18 sessions, 264 sub-agents, 929M weighted tokens), an audit of etg, rentable, saud-alnasser, nexuscord, nova, rigforge and mudaraj, Anthropic's own guidance (research/anthropic.md), and practitioner reports (research/practitioners.md). Both research files sit next to this one.

## 1. What the evidence says

### Where the tokens went (worldline)

| Finding | Number |
| --- | --- |
| Total spend, 18 sessions | 929M weighted tokens, 96 active hours, about $2,330 |
| Share spent by sub-agents | 80% (implementers alone: 72%, 189 of them, 3.55M each) |
| Start-up reading per child before its first product action | about 32k tokens and 8 calls; 80 to 100M in total |
| One UI effort (40-art-direction, PR #87) | 461M, half of everything, $1,151, 76 sub-agents, 62 tickets, 99 compactions |
| Sessions run with 0 or 1 sub-agent | 5 to 9M each (design rewrite, headless runner, shell prototype) |
| Re-reads of a file the same agent already read | 26% of all reads; specs.md (436 KB) read up to 29 times by one agent |
| Web research | 0.2% of tokens. Re-searching docs is **not** a measured cost |
| Rediscovering the environment | CARGO_TARGET_DIR set in 659 commands, subst drives 329, svelte-kit sync 38 |
| Windows "Filename too long" on land or close | 166 incidents in 17 of 18 sessions, known since 2026-11-01, never fixed |
| aep.mjs flag guessing | 46 unknown-command stops, about 45 usage errors |
| Efforts with two review rounds | 19 of 28, though you said a second round is only for when it is needed |

The decisive case is #40. The first 12 tickets (55M) built a look you rejected; seven feedback rounds then went through spec, plan, tickets and parallel implementers (about 355M). The orchestrator's own diagnosis: "I handed the look to sub-agents as tickets with tests to pass. No one ever chose an art style. This time I designed it myself." You approved its design 12 minutes later.

### What the other projects show

- **Ceremony does not scale down.** etg #77: 60 AEP lines for 5 code lines. saud-alnasser #18: 327 AEP lines for a summary text change. rentable #844: more AEP lines than code.
- **Tickets are mostly paste.** 41 to 79% of ticket bytes are "Verified:" output; rentable 840 repeats one authority line in all 77 tickets and one constraints block in 70.
- **Over-splitting causes hand merges.** Pattern work was cut one ticket per instance (rentable 840/08 to 18, 846/42 to 45), then merged by hand; 11 tickets in 846 record merge fixes.
- **UI was prescribed, then redesigned.** "Entries are cards", "Controls carry icons", "24px discs" and `WORKSPACE_TILE_HEIGHT 174` pinned in tests; rentable's sign-in redesigned three times in 18 days; walk comments grew into a 127 KB `rules/interface.md`. Your own words in rentable memory: "make the call a good designer would rather than offering layout options", which contradicts AEP's `prototype/ui` variant step.
- **Spec documents accrete as-built detail.** etg specs.md grew from 1,917 to 3,181 lines from effort write-backs; worldline's became pixel prose ("top bar 52 tall, nation 256"), 278 doc writes in #40 alone.
- **Spec documents help when they carry** a thesis an agent can apply (etg section 1), hard external facts (Chromium 103), a glossary, worked examples and "done when" checks (rigforge), or semantics cited by section (nova, the leanest efforts in the audit). nexuscord's SPEC.md, written after the build and "records rather than prescribes", is the best shape found.
- **Knowledge is relearned per project.** Windows long paths found six or more times; `github.md` copied into six repositories (83 KB); rentable's tool references are unfilled templates; Turso researched in six effort folders.
- **Your kickoffs fight the protocol.** 14 of 18 worldline kickoffs carry "don't ask me anything". The protocol asks at the wrong time: mid-run about defined steps, instead of up front about vision.

### What Anthropic and practitioners now say

- **Emphasis backfires.** The Claude Code best-practices page lists CAPS and IMPORTANT under "What you can stop doing": "piling on emphasis mostly makes Claude over-apply the rule. If it's a rule that can't bend, turn it into a hook or a deny rule."
- **Short always-loaded text.** Write down only what the repository cannot show; longer instruction files reduce adherence. An ETH Zurich study found repository context files do not raise success and add over 20% cost.
- **Sub-agents are narrow tools.** Multi-agent runs cost about 15x chat tokens, and coding parallelises less than research. The Opus 5 guide: "Do not delegate work you can finish yourself in a handful of tool calls, and do not use subagents to verify or double-check your own work." Cognition: writes stay single-threaded; helpers are read-only.
- **Verification beats instruction.** Done is a runnable check plus evidence; enforce it with `/goal` or a Stop hook, not prose.
- **One fresh reviewer**, correctness first, report everything then filter in a separate step; a reviewer asked to find problems always finds something.
- **Strict prose rules cost intelligence.** A word-count rule in Claude Code's own system prompt dropped Opus 4.6 and 4.7 by 3% and was reverted.
- **Front-load intent.** Interview, write a short SPEC as the definition of done, then build. Plan mode is "no longer useful" (Cherny, about September 2026).
- **Tool knowledge.** Vercel measured a compressed 8 KB docs index in AGENTS.md, pointing at version-matched files on disk, at 100%; a docs skill scored 79% and was never invoked in 56% of runs.
- **UI.** Give direction, name the specific patterns to avoid, let the model commit to a direction, check against a running app and screenshots.
- **Prune with every model.** "Every component in a harness encodes an assumption about what the model can't do on its own."
- **Name clash.** Claude Code ships a built-in `/goal` (a per-session completion condition judged by a small model).

## 2. The diagnosis

AEP was built for a model that needs a procedure. Its posture is defensive: decisions are made before the builder starts, the builder "does not decide", work is cut into the smallest tickets, and every child re-proves the rules. On Opus 5.5 that turns into three costs: fixed overhead per agent (start-up, briefs, merges), lost coherence (design split across agents nobody owns), and text the model must obey that the repository already shows. The cost is not research or the protocol files themselves; it is **how many agents there are and how little each is allowed to own.**

## 3. The redesign

### 3.1 Few strict rules, enforced by machinery

Keep about six. State each once, with its reason, and enforce what can be enforced by a hook or a script, not by prose:

1. **The repository wins.** Read before you claim.
2. **Humans own merge, push, publish, and product scope.** Hook: deny `git push`, `gh pr merge`, publish commands unless the session allows them.
3. **Write only inside the project** (plus the declared user-scope knowledge home, 3.6). Hook on write paths.
4. **One effort is one branch, one worktree, one thread, one PR.**
5. **Done is evidence.** Every effort names its checks; it ends with the command and its output, or the screenshot. `/goal` or a Stop hook holds the agent to it.
6. **Stop only for** a product-scope change, an existing public contract or data at rest, or an irreversible outward action.

Everything else becomes guidance with a reason, in the agent's judgement. Remove every CAPS, MUST, NEVER and "you do not decide".

### 3.2 Decision rights instead of postures

Replace "correctness over exploration" and "an improvement is raised, not taken" with an explicit split:

| The human decides | The agent decides |
| --- | --- |
| vision, users, scope, taste references, non-negotiables, merge | architecture, design, UI, naming, structure, sequencing, tests, how many helpers |

The agent owns its work end to end and is told to show its best work. It records the big choices it made, with one line of why, in the PR.

### 3.3 The loop: questions first, then autonomy

```
/aep:goal (one T3 thread, the orchestrator)
  1. Interview: vision, who it is for, what done looks like, taste, non-negotiables,
     what is off-limits. One or two rounds, each question with a recommended answer.
  2. Write goal.md (one page) and an effort map (PR-sized, independent slices, edges).
     State the map; proceed unless stopped.
  3. Launch each ready effort as its own T3 thread (or Claude Code session) in its own
     worktree, running /aep:effort with a /goal condition built from its checks.
  4. Wait, answer escalations, launch the next wave as edges clear, report PR links.
/aep:effort (one thread, one agent owns the whole effort)
  short spec (outcome, constraints, checks, out of scope) -> build -> verify -> one
  fresh review -> fix -> draft PR or report. No ticket files by default.
```

This matches your rule that a thread is an effort and tickets are never threads. Inside an effort, sub-agents are used only for read-only fan-out (search, research), one fresh-context reviewer, or a genuinely independent large slice with disjoint files and its own tests: two or three at most, never one per ticket.

**Naming.** `/aep:goal` is namespaced, so it does not collide with Claude Code's `/goal` mechanically, but the skill would itself set a `/goal` in each effort, which reads ambiguously. Options: keep `aep:goal` (your word, works fine), or use `aep:pursue` or `aep:mission`.

### 3.4 Skills: about six, each smaller and used more

| New | Replaces | Notes |
| --- | --- | --- |
| `goal` | specify's interview, refine, the effort map | the orchestrator, side-effecting, user-invoked |
| `effort` | specify, plan, tasks, implement, converge | one agent, the whole loop; plan only when the approach is not obvious, as notes in spec.md |
| `review` | review, both reviewer agents | one fresh reviewer, correctness first, report all, a verify pass filters; standards go to linters and hooks |
| `learn` | research, references upkeep | writes version-pinned reference notes (3.6) |
| `handoff` | handoff | unchanged in spirit |
| `aep` (admin) | install, update, prune, help | one entry point for maintenance |

`tdd`, `prototype`, `domain`, `survey` become short reference pages that `effort` loads when they apply, not commands. `plain` and `prose` shrink to one short writing note for human-facing text only, with the mechanical checks (em dashes, curly quotes) run as a lint; agent-to-agent text has no register rules. Every skill gets an eval: run it with and without the skill on a real task and keep it only if it wins.

### 3.5 UI and product docs: outcomes, not layouts

- A UI requirement states the user, the feel, constraints and references ("action-oriented, minimal, arcade-like"); never pixel sizes, component lists or layouts, and tests never pin layout numbers.
- The agent commits to one strong direction itself, as you asked; variants only when you ask for them. It checks its work in the running app with screenshots and critiques it against goal.md's taste before you see it.
- A walk comment belongs to that effort. It becomes a rule only when you state it as a standing principle.
- Product documents (specs.md, PDFs) label each part: **vision** (binding), **hard fact** (binding), **decision** (current, may change), **illustration** (not binding). As-built detail lives in the code, not written back into the vision doc. AEP's install can offer this convention for any specs.md or PDF it finds.

### 3.6 Knowledge: build once, share across projects, near-zero memory

- **Tool notes, version-pinned, on disk.** When an agent has to look something up about a tool, it writes `references/<tool>@<version>.md`: what it verified, the source, the gotchas. A tiny index line per tool sits in AGENTS.md so the agent never has to decide to look (the Vercel result). A note is re-checked when the lockfile version changes; unfilled templates are deleted, not seeded.
- **User scope for what is not project-specific.** Generic tool notes (gh, git, pnpm, graphite) and machine facts (Windows long paths, CARGO_TARGET_DIR, subst) live once in a user-scope home such as `~/.aep/`, not copied into every repository. This needs one declared exception to "write only inside the project".
- **A profile instead of per-project memory.** Your working preferences ("don't ask mid-run", "fewer sub-agents", "make the call a good designer would") go into `~/.aep/profile.md`, read at every kickoff. Project decisions go into goal.md or the product doc. AEP tells the agent not to write runtime memory files.

### 3.7 Lighter everywhere

- **Ceremony scales with the diff.** A small change is a spec of one screen and one commit; no lanes to pick.
- **No pasted verification in tickets, no committed evidence dumps.** Evidence goes in the PR body or CI; raw research stays out of git unless it becomes a reference.
- **One review round** by default; a second only when an Important fix was not trivial.
- **Always-loaded budget.** protocol.md about one page; each skill core under about 300 words with references on demand; target a 60 to 70% cut of the 26k-word payload.
- **aep.mjs**: fewer subcommands, accurate `--help`, and fix the Windows long-path removal (worktrees at a short path, `core.longpaths`, `\\?\` removal of node_modules and target before `git worktree remove`). That alone was 166 incidents.
- **AEP's own source.** specs.md (37k words) and verify.mjs (9k lines, many assertions on prose phrasing) make every change to AEP slow. Make the spec descriptive and the suite assert behaviour, not wording.
- **Measure every release.** Ship the transcript miner as `aep usage` and compare each release against the worldline baseline. At each model release, delete scaffolding that no longer earns its cost.

## 4. Rollout

| Effort | Contents | Expected effect |
| --- | --- | --- |
| A: stop the bleeding | Windows long-path fix; single-agent default (no child per ticket); one review round; no pasted verification; remove "you do not decide" and the no-design posture; soften absolute language | cheapest, biggest share of measured waste |
| B: the new loop | goal and effort skills, decision rights, profile and user-scope references, hooks for the hard rules, skill consolidation | autonomy and the vision-first flow |
| C: slim the source | descriptive specs.md, behavioural verify, `aep usage` | AEP becomes cheap to change and measurable |

Rough expectation, not a measurement: worldline sessions run with one agent cost 5 to 9M where comparable sessions with many children cost 20 to 60M, and #40 at 461M had its approved design produced by one agent in minutes. A 3 to 5x cut on feature efforts is plausible; `aep usage` would confirm or refute it after effort A.
