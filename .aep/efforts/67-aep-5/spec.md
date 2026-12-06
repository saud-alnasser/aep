---
status: accepted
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

- [ ] `protocol.md` states six rules, each once with its reason, the decision-rights table and the loop, in at most 1,000 words.
- [ ] Shipped agent-facing text has no all-caps absolutes, "you do not decide", em dashes or curly quotes.
- [ ] Eleven skills ship in every adapter (`vision`, `effort`, `review`, `learn`, `handoff`, `write`, `install`, `manage`, `labels`, `ci`, `repo`), and three agents (`reviewer`, `scout`, `builder`).
- [ ] `vision` interviews, writes the vision, maps efforts, launches one thread or session per effort (T3 Code and Claude Code playbooks), collects, and projects the vision as a parent issue with sub-issues where the tracker is on.
- [ ] `effort` runs spec, build, verify, one review and close with no ticket files; helpers are capped at three; UI is an outcome; product documents are read by label.
- [ ] `learn` writes version-pinned references; `aep check` flags one whose version drifted; the user-scope home holds the profile, references and an optional label set and kit, and the session hook shows the profile.
- [ ] `aep open` creates, re-enters, recreates, adopts and resumes after an interrupted run; refuses a number in use; stamps `accepted`; stacks on the current branch with `stack: true`.
- [ ] `aep close` refuses unticked checks, needs a reason for `--stop`, removes a worktree holding a path longer than 260 characters, and reports a merged effort; merged efforts leave the board.
- [ ] The guard asks, never denies, before merges, publishing, releases, force pushes, pushes to the real default branch or tags, and writes outside the project, for Bash, PowerShell, Monitor and the write tools.
- [ ] `aep usage` reports weighted tokens, active time and sub-agents from a fixture transcript, and stops cleanly on a bad option.
- [ ] An upgrade from a 4.x tree removes the retired payload and untouched seeded references, keeps the repository's files, and reports links into retired paths; shipped wrappers send a 4.x repository to `/aep:manage`.
- [ ] The label job moves `status:` with the pull request and sets `size:`, `type:`, the diff's flags and `breaking changes`; `/aep:labels` gives a tracker the 37 labels.
- [ ] The repository kit ships the integration check, title lint, labeler, release, dependency updates, `@claude`, issue forms, CODEOWNERS, community files, settings and starting shape, with least privilege and one writer per label, and `install` offers every piece opt-in.
- [ ] `specs.md` describes 5.0 in at most 8,000 words, and `node src/scripts/verify.mjs` passes.
- [ ] Release 5.0.0 is stamped: `protocol.md`, `stamps.json`, the plugin manifest and a CHANGELOG entry with upgrade notes.
- [ ] This repository runs 5.0: `node .aep/scripts/aep.mjs check` reports no failures.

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
- **No seeded references.** Generic tool notes were copied into six
  repositories; agents now write version-pinned ones when they learn something.

# Needs you

- Effort `56-surface-position` was accepted under 4.x and never closed; 5.0
  removed `position/`. Abandon it, or say otherwise.
- Pushing the branch and opening the pull request wait for your word.
