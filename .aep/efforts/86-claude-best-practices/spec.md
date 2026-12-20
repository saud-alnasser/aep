---
status: accepted
effort: high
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

- [ ] `gate:` in `rules/version-control.md` names one command; `aep gate` runs it in the effort's worktree, taken from the base's copy; `aep close` and `aep land` refuse while it fails; a pass is remembered for the same files, so nothing runs twice.
- [ ] The plugin's Stop hook sends a session back when every check is ticked and the gate fails, lets it stop after three failures and says so, and stays silent outside an effort, mid-build, with no gate, or with background work running.
- [ ] The reviewer and the scout cannot edit files or start agents: the plugin's definitions deny those tools.
- [ ] Review costs follow risk: one round, a second only when an Important finding was fixed, none for a docs-only diff; at most five Nits.
- [ ] The five pages of generic advice are gone, what was not generic lives on a page that stays, and an upgrade removes the old files and names the successor of each dangling link.
- [ ] The entrypoint and context templates ask for what the code cannot show, with the gate command first; `aep check` warns on an entrypoint over 200 lines and on shouted rules in the repository's own files.
- [ ] `/aep:repo` offers guardrails (deny rules, code owners), and `/aep:manage` audits a repository's instructions: each hard rule becomes a gate, a deny rule, a hook or a CI check, or stays as judgement.
- [ ] The session hook shows the human's preferences without the roster's frontmatter, which it already summarises, so they are no longer cut off.
- [ ] `/aep:ci`, `/aep:labels` and `/aep:repo` start only when the human types them, and no longer cost every session their descriptions.
- [ ] `specs.md`, `CHANGELOG.md` with upgrade notes, stamps, manifest, adapters, the reinstall and the index agree.
- [ ] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures.

# Out of scope

- Changing the human's `~/.claude/settings.json`, `~/.aep/profile.md` or any other repository.
- Cloud sessions and Claude Code Projects as a launch target: neither loads a user-scope plugin, so AEP's guard would be absent there.
- The open issues #78, #80, #81, #83 and #84.

# Decisions

# Needs you
