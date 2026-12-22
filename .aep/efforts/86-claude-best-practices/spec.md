---
status: implemented
title: Claude best practices
effort: high
reviewed: 3c40ddb2d7e2a0b14d8a1942e2722b8760902285
rounds: 2
review: 2 rounds, 6 Important and 10 Nit, all fixed but one Nit declined; the round 2 fixes are covered by tests, not a third read
merge: human
bypass: never
allow: []
---

# Outcome

AEP 5.6.0 follows Claude's current best practices: what must always hold is
enforced by a script, a hook or a tool limit instead of asked for in prose;
what a current model does unasked is no longer written down; and review, helpers
and reasoning effort are spent where they change the result. The human can read,
in one table, how the workflow differs from 5.5.0.

# Context

Sources, both read in full on 2026-12-20:
https://claude.dev/blog/rethinking-claude-code-best-practices/ (Lydia Hallie,
2026-12-16) and https://code.claude.com/docs/en/best-practices. The human asked
for the plan and the comparison, then: "actually come up with the plan and
implement it right away and wait for me to review and merge the pr". The plan
and the comparison are `notes/plan.md`.

# Constraints

- Existing specs, visions, rules and profiles keep working; a link to a page
  that went gets a warning naming its successor, never an error.
- Every new setting is opt-in: a repository that sets nothing behaves as before.
- A gate runs only a command merged on the base branch, only in an open effort.
- Runtime-specific words stay on the runtime pages; the rest works in any tool.
- Word budgets are not raised.

# Checks

- [x] `gate:` in `rules/version-control.md` names one command; `aep gate` runs it in the effort's worktree, taken from the base's copy; `aep close` and `aep land` refuse while it fails; a pass is remembered for the same files, so nothing runs twice: suite sections gate, close and land pass: the base's command runs, the branch's does not, a pass is remembered by content
- [x] The plugin's Stop hook sends a session back when every check is ticked and the gate fails, lets it stop after three failures and says so, and stays silent outside an effort, mid-build, with no gate, or with background work running: suite section hooks passes: blocked three times, then let go with a message, silent in each other case
- [x] The reviewer and the scout cannot edit files or start agents: the plugin's definitions deny those tools: suite section adapters passes; both rendered definitions carry `disallowedTools: Edit, Write, NotebookEdit, Agent`
- [x] Review costs follow risk: one round, a second only when an Important finding was fixed, none for a docs-only diff; at most five Nits: suite section practice passes on the table in `skills/review.md` and the cap in `agents/reviewer.md`
- [x] The five pages of generic advice are gone, what was not generic lives on a page that stays, and an upgrade removes the old files and names the successor of each dangling link: suite section upgrade-5.5 passes from the released 5.5.0: five files removed, each link named with its successor, the neighbouring note kept
- [x] The entrypoint and context templates ask for what the code cannot show, with the gate command first; `aep check` warns on an entrypoint over 200 lines and on shouted rules in the repository's own files: suite sections practice and check pass: 200 lines silent, 201 warned, capitals in code ignored
- [x] `/aep:repo` offers guardrails (deny rules, code owners), and `/aep:manage` audits a repository's instructions: each hard rule becomes a gate, a deny rule, a hook or a CI check, or stays as judgement: suite section guardrails passes: merged, twice without a change, dry run and broken file untouched; practice pins the audit
- [x] The session hook shows the human's preferences without the roster's frontmatter, which it already summarises, so they are no longer cut off: suite section hooks passes: the preferences show, the roster block does not
- [x] `/aep:ci`, `/aep:labels` and `/aep:repo` start only when the human types them, and no longer cost every session their descriptions: suite section adapters passes: `disable-model-invocation: true` on those three and no other
- [x] `specs.md`, `CHANGELOG.md` with upgrade notes, stamps, manifest, adapters, the reinstall and the index agree: suite sections version, stamps, manifest, adapters and payload pass; reinstalled with no warnings
- [x] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures: 2422 passed, 0 failed, 987.1s at d16627b, on Windows; `aep check`: 69 artifacts, 0 failures

# Out of scope

- Changing the human's `~/.claude/settings.json`, `~/.aep/profile.md` or any other repository.
- Cloud sessions and Claude Code Projects as a launch target: neither loads a user-scope plugin, so AEP's guard would be absent there.
- The open issues #78, #80, #81, #83 and #84.

# Decisions

- The setting is `gate:`, not `check:`, since `aep check` already means the tree's own validation.
- The gate is read from the base branch: a change that fails could otherwise pass by editing its own gate.
- A pass is keyed by file content, not commit, so the same files never run the gate twice.
- `close` and `land` go by a pass on every file; `aep gate` and the Stop hook also accept one that differs only in this effort's records, so a tick costs no run (review, rounds 1 and 2).
- `land` under a gate refuses uncommitted changes, in a worktree it made itself too: the worktree is judged and the branch's tip lands (review, rounds 1 and 2).
- A retired page beside a skill that still ships is removed only where its content is one AEP shipped; `review/findings` and `review/smells`, retired in 5.0, had the same fault (review, round 1).
- No install or upgrade adds the git deny rules; `--guardrails` does, when the human asks (review, round 1).
- Declined from round 1: a gate that leaves an untracked file fails once and passes the next time. The file is then part of the tree it judges, and close and land both refuse it uncommitted.
- The Stop hook gives up after three failures and says so; a loop nobody can end costs more than a question.
- A second review round now needs an Important fix or a risky path; 5.5 ran it after any fix. A repository can ask for the old way in `rules/review.md`.
- `install` and `manage` stay open to the agent, because the session hook offers them; `ci`, `labels` and `repo` do not.
- `gh pr merge` is not in the deny rules: a deny rule cannot see a grant, and the guard can.
- Reading secrets is offered as a separate rule, because under a sandbox it blocks the app's own dev server too.
- This repository's gate is the fast part of CI (seconds); the whole suite takes about ten minutes on Windows and CI requires it.

# Needs you

- After the merge, update the plugin as `AGENTS.md` says. This repository's gate starts to hold with the first effort opened after that.
