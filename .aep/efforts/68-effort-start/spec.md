---
status: accepted
merge: auto
---

# Outcome

An effort starts in the right place. `/aep:effort <description>` finds an open
issue that already describes the work and offers to work it as that issue. A
request bigger than one pull request is sent to `/aep:vision` before any work
starts. `/aep:effort #<n>` on a vision's parent issue, or on an issue too big
for one pull request, points to `/aep:vision #<n>`. `/aep:vision #<n>` takes an
ordinary issue as its brief and makes it the vision's parent issue, never a
duplicate. Released as 5.1.0.

# Constraints

- Budgets: skill 900 words, page 700, specs.md 8,000.
- No new CLI command; the agent reads issues with `gh`.

# Checks

- [ ] `skills/effort/start.md` ships as a page of `effort`, within 700 words, listed in `SKILL_PAGES` and `specs.md`, and `effort.md` sends every start through it.
- [ ] A plain description searches open issues first and, on a clear match, asks once to work it as `#<n>`: numbered for it, and its pull request closes it.
- [ ] The request is sized before work: more than one pull request recommends `/aep:vision`; `#<n>` with sub-issues points to `/aep:vision #<n>`; `#<n>` too big for one pull request recommends `/aep:vision #<n>`.
- [ ] `/aep:vision #<n>` on an issue with no sub-issues uses it as the interview's brief and makes it the parent issue; the tracker page and issue template agree.
- [ ] Release 5.1.0 is stamped: `protocol.md`, `stamps.json`, the plugin manifest, and a CHANGELOG entry.
- [ ] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures.

# Out of scope

- Fuzzy issue matching in a script; the agent judges a match.
- GitLab specifics beyond the same rules with `glab`.
