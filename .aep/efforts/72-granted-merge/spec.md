---
status: accepted
merge: human
---

# Outcome

Two fixes, released as 5.1.4.

1. An agent outside Claude Code can find AEP's installer and kit from the
   skills alone. `<aep>` means one folder everywhere: the `src/` folder of
   AEP's repository, whether that is the plugin's checkout or a clone.
2. A merge the human granted goes through without an approval prompt, however
   the agent merges: `gh pr merge` by branch, number, URL or no argument,
   `glab mr merge`, or the runtime's merge tool (T3 Code's
   `pull_request_merge`, the GitHub and GitLab MCP servers'). A merge with no
   grant is still asked, and so is a granted merge that would bypass the
   repository's rules (`--admin`) or reach a pull request the grant does not
   cover (another repository, a fork, a whole stack).

# Context

Reported 2026-12-06 by the human through a T3 orchestrator thread. Upgrading
worldline to 5.1.3, an agent read `node <aep>/scripts/install.mjs` against a
clone's root, where no `scripts/` exists, and had to find the installer by hand.
On worldline PR #93 (an AEP upgrade the human asked the agent to open and
merge), the merge stopped on an approval button.

Reproduced against worldline on 5.1.3: `guard.mjs` stands aside only for
`gh pr merge <branch>`. `gh pr merge 22`, `gh pr merge` on the branch, and
`mcp__t3-code__pull_request_merge` all ask, even on `22-context-budget`, whose
committed spec says `merge: auto`. T3 Code tells agents to prefer its
`pull_request_merge` tool, so every `merge: auto` effort under T3 stops. PR #93
had no effort spec at all: the upgrade landed outside an effort, so there was
no committed grant to read.

The started-by message is from an agent, not the human, and said not to ask:
assumptions are recorded under `# Decisions` and the spec stays `merge: human`.

# Constraints

- The grant is read only from what is committed: the effort spec on the branch
  says `merge: auto`. Never from the session, the tool input, or a transcript.
- The guard never denies and never allows; it asks or stands aside. When it
  cannot read a grant (no network, no `gh`, an unknown pull request), it asks.
- The hook stays within its 15-second timeout.

# Checks

- [ ] Every `<aep>/<path>` in the shipped skills names a path that exists under
  `src/`, and the suite fails by name when one does not.
- [ ] install.md defines `<aep>` as the `src/` folder for both the plugin
  checkout and a clone.
- [ ] Against worldline's `22-context-budget` (spec `merge: auto`), the guard
  stands aside for `gh pr merge` by branch, by number, by URL, with no argument
  from its worktree, and for `pull_request_merge` with and without `number`.
- [ ] The guard still asks for: a branch whose spec is `merge: human` or has no
  spec, `--admin`, a `stack` merge, a pull request in another repository, a
  cross-repository pull request, and any merge whose branch cannot be resolved.
- [ ] The suite covers each case above with fakes, and a real repository for the
  branch-or-remote read; every new guard fails by name when broken on purpose.
- [ ] The upgrade in `/aep:manage` lands as an effort, so a merge the human
  asked for has a committed grant.
- [ ] `specs.md`, the landing page and the changelog say the same.
- [ ] `node src/scripts/verify.mjs` passes and `aep check` is clean.

# Out of scope

- Upgrading worldline.
- `tea pr merge` and raw API merges (`gh api .../merge`): still always asked.
- A grant stronger than a committed spec field (signed, or outside the branch).

# Decisions

# Needs you
