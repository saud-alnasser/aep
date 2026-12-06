---
status: implemented
---

# Outcome

AEP 5 stands beside the agent. A few strict rules hold, enforced by machinery
where it can be. The human gives the vision once, up front; one agent owns each
change, including its design and UI, and works on its own to done backed by
evidence. Knowledge is written once and reused across projects. Repositories are
set up the human's way, every piece opt-in. The protocol costs a fraction of
AEP 4's to load and to run.

# Context

AEP 4 was built for a model that needs a procedure. On Opus 5.5 the procedure
became the main cost and held the agent back. Measured on worldline (18
sessions, 929M weighted tokens): sub-agents spent 80% of all tokens; one UI
effort cut into 62 tickets spent 461M; sessions with zero or one sub-agent spent
5 to 9M; `git worktree remove` failed on long paths 166 times; 14 of 18 kickoffs
said "don't ask me anything". Anthropic's guidance and practitioners' results
agree: short always-loaded text, no emphatic absolutes, hooks for hard rules,
helpers only for large independent or read-only work, runnable checks, one fresh
reviewer, interview first. The research is in `evidence/research/`
(`anthropic.md`, `practitioners.md`, `proposal.md`, `worldline-usage.md`,
`repo-kit.md`).

The human named the skills during the effort: `/aep:vision` (not "goal"),
`/aep:install` once and `/aep:manage` after it, `/aep:labels` for the label set,
and asked for repository setup (`/aep:ci`, `/aep:repo`) inside 5.0, from their
own repositories brought to best practice.

# Constraints

- Agent-agnostic: Markdown and Node scripts with no dependencies; runtime
  specifics live in adapters and runtime pages.
- Efforts in consumer repositories stay valid history after the upgrade.
- The tracker and label automation keep working.
- Budgets: protocol 1,000 words, skill 900, page or agent 700, specs.md 8,000.

# Checks

- [x] `protocol.md` states six rules, each once with its reason, the decision-rights table and the loop, in at most 1,000 words: 937 words; verify budgets 28/28 and payload 124/124
- [x] Shipped agent-facing text has no all-caps absolutes, "you do not decide", em dashes or curly quotes: verify register 129/129
- [x] Eleven skills ship in every adapter (`vision`, `effort`, `review`, `learn`, `handoff`, `write`, `install`, `manage`, `labels`, `ci`, `repo`), and three agents (`reviewer`, `scout`, `builder`): src/adapters/claude/skills and opencode/skills list all eleven; claude/agents holds builder, reviewer, scout; verify adapters 18/18
- [x] `vision` interviews, writes the vision, maps efforts, launches one thread or session per effort (T3 Code and Claude Code playbooks), collects, and projects the vision as a parent issue with sub-issues where the tracker is on: skills/vision.md with vision/t3code.md and vision/claude-code.md; tracker.md "Under a vision"; verify links 123/123
- [x] `effort` runs spec, build, verify, one review and close with no ticket files; helpers are capped at three; UI is an outcome; product documents are read by label: skills/effort.md and effort/helpers.md; this effort ran on it with one spec.md and two reviewers
- [x] `learn` writes version-pinned references; `aep check` flags one whose version drifted; the user-scope home holds the profile, references and an optional label set and kit, and the session hook shows the profile: skills/learn.md; check.mjs reports reference drift; verify check 3/3, hooks 23/23
- [x] `aep open` creates, re-enters, recreates, adopts and resumes after an interrupted run; refuses a number in use; stamps `accepted`; stacks on the current branch with `stack: true`: verify open 30/30 and resume 13/13
- [x] `aep close` refuses unticked checks, needs a reason for `--stop`, removes a worktree holding a path longer than 260 characters, and reports a merged effort; merged efforts leave the board: verify close 22/22 and merged 6/6
- [x] The guard asks, never denies, before merges, publishing, releases, force pushes, pushes to the real default branch or tags, and writes outside the project, for Bash, PowerShell, Monitor and the write tools: verify guard 69/69
- [x] `aep usage` reports weighted tokens, active time and sub-agents from a fixture transcript, and stops cleanly on a bad option: verify usage 14/14
- [x] An upgrade from a 4.x tree removes the retired payload and untouched seeded references, keeps the repository's files, and reports links into retired paths; shipped wrappers send a 4.x repository to `/aep:manage`: verify upgrade 34/34, against the real 4.15 distribution (d008664)
- [x] The label job moves `status:` with the pull request and sets `size:`, `type:`, the diff's flags and `breaking changes`; `/aep:labels` gives a tracker the 37 labels: seed/automation/github.yml, kit section 96/96 (one type list, every label in labels.json); labels.json holds 37
- [x] The repository kit ships the integration check, title lint, labeler, release, dependency updates, `@claude`, issue forms, CODEOWNERS, community files, settings and starting shape, with least privilege and one writer per label, and `install` offers every piece opt-in: src/kit/ with kit/README.md; verify kit 96/96; install.md section 3; second review fixed in 8d61921
- [x] `specs.md` describes 5.0 in at most 8,000 words, and `node src/scripts/verify.mjs` passes: specs.md 4,145 words; verify 824 passed, 0 failed
- [x] Release 5.0.0 is stamped: `protocol.md`, `stamps.json`, the plugin manifest and a CHANGELOG entry with upgrade notes: protocol.md version 5.0.0, stamps.json, plugin.json 5.0.0, CHANGELOG 5.0.0 with its Upgrading section
- [x] A vision asks one launch question (launch now; `merge: auto`), starts later or resumes with `/aep:vision #<parent issue>`, and launches only unclaimed, unblocked efforts; `/aep:effort #<sub-issue>` claims one sub-issue or stops on a holder or a blocker: skills/vision/orchestrating.md, skills/effort.md section 1, issue template; verify payload and links pass
- [x] An effort lands mergeable: it merges its base in, `aep close` refuses a branch behind its base, and under `merge: auto` it merges itself after the required checks, the guard standing aside only for that branch: skills/effort/landing.md; verify close (behind, then merged in) and guard (granted, ungranted, by number, read from the branch) pass, 855 in all
- [x] This repository runs 5.0: `node .aep/scripts/aep.mjs check` reports no failures: aep check: 260 artifacts, 0 failures, 0 warnings; .github runs the kit, integration runs verify

# Out of scope

- Rewriting consumer repositories' own rules, contexts or product documents.
- Fixing the developer's other repositories (the labeler blocked on public
  repositories, changesets v1 inputs); each is its own effort, through `/aep:ci`.
- New runtimes beyond those 4.x supports.

# Decisions

- **One owner per effort, helpers the exception.** The measured cost was in
  sub-agents re-orienting; a cap of three and no double-checking removes most
  of it.
- **One `spec.md`, no tickets, plan or log.** Ticket bytes were 41 to 79%
  pasted output; checks ticked with one-line evidence carry what mattered.
- **`/aep:vision`, not "goal".** The human's choice; it also keeps Claude Code's
  `/goal` free for the completion condition each effort starts with.
- **`install` once, `manage` after.** The human's choice; both read the
  plugin's own copy when the repository lacks this release, so a 4.x
  repository can upgrade from the plugin.
- **Labels by whoever holds the fact.** CI sets the labels a diff or a pull
  request's state establishes; agents set only judgments. Fewer tokens and no
  drift.
- **A vision is a parent issue with sub-issues.** Practitioners converge on
  one level of sub-issues, native blocked-by links and one pull request per
  sub-issue; the files stay the plan.
- **The kit is the human's setup brought to best practice.** The human asked
  for best practice where the two differ: least privilege, no
  `pull_request_target`, the labeler kept for an `area:` family only.
- **Merge the base in, never rebase a pushed branch.** No force push, so the
  guard never stops an effort to ask, and review threads keep their place;
  squash merges keep the default branch linear anyway.
- **Auto-merge is a recorded grant, gated by the repository.** `merge: auto`
  sits in the spec the branch carries, so the guard reads it from git, not
  from a session; the merge waits for required checks and never uses
  `--admin`.
- **No seeded references.** Generic tool notes were copied into six
  repositories; agents now write version-pinned ones when they learn something.

# Needs you

Nothing. Effort 56 was stopped at the human's word; the push, the pull request and the merge were approved.
