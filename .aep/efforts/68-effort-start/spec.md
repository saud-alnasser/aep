---
status: implemented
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

- [x] `skills/effort/start.md` ships as a page of `effort`, within 700 words, listed in `SKILL_PAGES` and `specs.md`, and `effort.md` sends every start through it: start.md 493 words; contract SKILL_PAGES and specs.md section 16 list it; effort.md step 1 opens with it; verify payload passes
- [x] A plain description searches open issues first and, on a clear match, asks once to work it as `#<n>`: numbered for it, and its pull request closes it: start.md "From a description": gh issue list --search, ask once on a clear match, Refs #<n> for a related issue
- [x] The request is sized before work: more than one pull request recommends `/aep:vision`; `#<n>` with sub-issues points to `/aep:vision #<n>`; `#<n>` too big for one pull request recommends `/aep:vision #<n>`: start.md: closed, sub-issues, claimed, blocked, too big (a sub-issue goes back to its vision; any other issue to /aep:vision #<n>; a part worked alone uses Refs), and "Is it one effort?"
- [x] `/aep:vision #<n>` on an issue with no sub-issues uses it as the interview's brief and makes it the parent issue; the tracker page and issue template agree: orchestrating.md: five cases for /aep:vision #<n>, including a new vision from an ordinary issue and adoption of one with sub-issues; tracker.md and issue.template.md agree, the template names the one rewrite
- [x] Text the human reads takes the core of ASD-STE100, structure is drawn, and choices are explained, illustrated and recommended: write.md sections "Text the human reads mid-task", "Show what has shape", "Choices put to the human"; protocol "Talking to the human"
- [x] Text read outside `.aep/` never names AEP: pull request and issue bodies carry a hidden comment block, and reconcile.mjs reads it and the 5.0 folded block: write.md "Where AEP shows"; verify reconcile 6/6 (no AEP in the template body; comment and folded blocks read; human prose and quoted code ignored, the last block wins)
- [x] This repository is set up as a 5.1 install would leave it: the version-control rule on the seed's fields with no stacking tool, the build reference and repository context current, CONTRIBUTING and a Renovate config for the workflow actions, the labels matching the seed, and the repository settings the kit offers: version-control.md on the seed's fields (tracker github, setup, runtime-setup auto, stack false, base) with no Graphite; build.md 5.1.0 with the current commands; repository.md lists src/kit, .github, .claude-plugin; github.md names the granted merge; CONTRIBUTING.md and .github/renovate.json added; gh label list matches src/seed/labels.json (37 of 37, 0 differences)
- [x] The kit's repository settings are the human's defaults: ruleset `default` (maintain and admin bypass in pull requests, no deletion, linear history, a pull request with 0 approvals, stale approvals dismissed, code owner review, squash only, no force push, `integration` required on an up-to-date branch); collaborators-only pull requests, squash titled by the pull request, branches deleted, issues auto-closed; all actions, first-time contributor approval, a read and write token that may create and approve pull requests: default-branch-ruleset.json and settings/README.md carry them, ci.md lists them; ruleset 19992319 replaced and read back through GraphQL (bypass maintain id 2 and admin id 5, pull request mode); the other settings already matched (collaborators_only, squash PR_TITLE and BLANK, delete on merge, all actions, first_time_contributors, write token with PR approval); auto-close has no REST field and is named for the human to confirm
- [x] Renovate is the kit's default for dependency updates; Dependabot only where asked for or already running: ci.md: Renovate, the default; kit README and dependabot.yml comment agree; specs.md section on the kit says Renovate (or Dependabot on request)
- [x] The README covers 5.1 (how work starts, a vision's launch and orchestration, landing and the merge grant) with sketches, and neither it nor `specs.md` attributes AEP's ideas to other projects: README rewritten: the four entry commands, sketches of where a request starts, a vision, and one effort landing, the merge grant; Prior work removed; specs.md section 3 states the principles as AEP's own; grep finds no Spec Kit, mattpocock or Anthropic attribution outside effort history
- [x] Once an effort merges, `aep close <effort>` removes any worktree left on its branch, deletes the local branch, and fast-forwards the local default branch, keeping a worktree with uncommitted changes; landing runs it after every merge: tidyMerged in aep.mjs; verify merged 10/10 (squash-merged branch deleted; rebase-merged worktree kept while dirty, then removed with its branch); landing.md step 4, effort.md, orchestrating.md, specs.md close
- [x] Release 5.1.0 is stamped: `protocol.md`, `stamps.json`, the plugin manifest, and a CHANGELOG entry: protocol.md version 5.1.0, stamps.json, plugin.json 5.1.0, CHANGELOG 5.1.0
- [x] `node src/scripts/verify.mjs` passes and `node .aep/scripts/aep.mjs check` reports no failures: verify 875 passed, 0 failed; aep check 264 artifacts, 0 failures, 0 warnings

# Out of scope

- Fuzzy issue matching in a script; the agent judges a match.
- GitLab specifics beyond the same rules with `glab`.

# Decisions

- **The start rules are a page, not more of `effort.md`.** The skill was at its
  budget, and every way in (launch, issue, description) settles the same two
  questions, so one page holds them.
- **A too-big sub-issue goes back to its vision.** Starting a vision under a
  sub-issue would nest two levels deep; the map is re-cut instead.
- **The STE-100 core, not the standard.** The 4.x controlled register cost a
  policy and two skills; five lines carry most of its value. Sketches and
  recommended choices came back whole.
- **Metadata hidden, not removed.** Scripts still need the effort path; an HTML
  comment keeps it out of what people read, and 5.0's folded block is still
  read.
- **The human's GitHub defaults, not the kit's earlier ones.** Code owner review
  stays on, and an agent never bypasses: a granted merge in a repository where
  only its owner can review stops at ready. The token is read and write because
  every kit workflow narrows it job by job.
