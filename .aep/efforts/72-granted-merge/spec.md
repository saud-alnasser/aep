---
status: implemented
title: Merging under a grant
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
   cover (another repository, a fork, a whole stack, a later head).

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

- The grant is read only from what is committed and pushed: the effort specs
  the pull request's head adds say `merge: auto`. Never from the session, the
  tool input, or a transcript.
- The guard never denies and never allows; it asks or stands aside. When it
  cannot read a grant (no network, no `gh`, an unknown pull request), it asks.
- The hook stays within its 15-second timeout.

# Checks

- [x] Every `<aep>/<path>` in the shipped skills names a path that exists under
  `src/`, and the suite fails by name when one does not: links section, 11
  paths; `<aep>/kits/` in repo.md failed as "skills/repo.md: <aep>/kits/ exists under src/".
- [x] install.md defines `<aep>` as the `src/` folder for both the plugin
  checkout and a clone: src/skills/install.md "Finding the distribution", asserted in the links section.
- [x] Against real repositories at 6e2843e, the forge lookup and the grant read
  work: `pullRequest` returns #72's head and base commits by number, branch, no
  argument and `-R`; `grantedAt` is true for worldline's `22-context-budget`
  (spec `merge: auto`) against its base and false for #72 (`merge: human`); the
  hook asks for #72, worldline #93 (no spec) and `22-context-budget` (no pull
  request yet), about 2s each by `node guard.mjs` on stdin events. A granted
  merge standing aside end to end through a live forge waits on the first
  `merge: auto` pull request (# Needs you).
- [x] The guard still asks for a merge with no grant, `--admin` in any form,
  auto-merge in any form, a stack, a fork's pull request (named or checked
  out), another repository (`-R` anywhere, glued or in a combined shorthand,
  `GH_REPO`, `GIT_DIR`), a merge chained or piped, two targets, T3's
  `environmentId` or an unknown key, an unknown merge-tool shape, an expected
  head that differs, a forge that cannot answer, and a `gh`/`glab` alias for a
  merge with no grant: suite, guard section 152/152; real `gh alias list`
  parsed (`co` expands to `pr checkout`).
- [x] The suite covers each case with fakes, and real repositories for the
  grant read (head and base commits, a local base ahead of the forge's, a
  non-ASCII spec path, any remote name); every new guard fails by name when
  broken on purpose: 14 mutations of the final design, each failing its named cases.
- [x] The upgrade in `/aep:manage` lands as an effort, so a merge the human
  asked for has a committed grant: src/skills/manage.md "Upgrade", 4.x path kept separate (no `aep open` there).
- [x] No script, skill, reference, template or kit file assumes a remote named
  `origin`; the remote is discovered from the repository, and the suite fails by
  name when a hard-coded `origin` comes back: links section scans 97 files for
  remote-shaped uses (planted ones in kit/README.md, git.md and write.md failed
  by file:line; prose like cross-origin passes); remotes section 12/12 on
  realistic fetched remotes, with claim, tracked, order, pushDefault,
  gh-resolved, no-track and guard mutations each failing by name; an effort here
  starts from `saud-alnasser/main` with no upstream; guard lookup ~100ms.
- [x] `specs.md`, the landing page and the changelog say the same: §11.1 and §18, landing step 3.2, CHANGELOG 5.1.4, reread after round two.
- [x] `node src/scripts/verify.mjs` passes and `aep check` is clean: 1000 passed, 0 failed; 49 artifacts, 0 failures.

Folded in before merge, at the human's request: the remote's name is
discovered from the repository everywhere, never hard-coded as `origin`.

# Out of scope

- Upgrading worldline.
- `tea pr merge` and raw API merges (`gh api .../merge`): still always asked.
- A grant stronger than a committed spec field (signed, or outside the branch).

# Decisions

- The grant is read at the commits the forge names (`headRefOid` and
  `baseRefOid`, glab's `sha` and `diff_refs.base_sha`), not from branch names:
  it is what merges, so a fork checked out, a local-only commit, a stale or
  ahead base copy cannot stand in for it. Review round one found the
  branch-name design failing open six ways.
- Anything the reader cannot pin to one pull request in this clone's repository
  asks: chained commands, environment overrides, combined shorthands carrying
  `-R`, unknown tool keys, T3's `environmentId`. A granted merge only has to be
  run as a command of its own, which the landing page now says.
- Auto-merge is asked: it merges a head pushed after the guard read the grant.
  The landing page already waits for checks and merges directly.
- `--admin` is asked with its own reason, even under a grant: the grant covers
  the repository's gate, never a way around it.
- An AEP upgrade from 5.x is an effort, so the human's "merge it" is recorded
  as `merge: auto` in a spec like any other grant. The worldline #93 shape (a
  chore branch with no spec) still asks, by design.
- `<aep>` is defined once in install.md as the `src/` folder and the suite
  checks every `<aep>/…` path, rather than spelling `<clone>/src/` in each skill.
- `gh` and `glab` aliases, found by review as a pre-existing gap (an alias for
  `pr merge` was never seen), are fixed here per the standing preference to fix
  same-shape defects now: an unknown first word is looked up in `alias list`
  and read as its expansion.
- The remote is discovered, never named, at the human's direction (folded in
  before merge): the only remote; what the default branch's likely names, then
  the current branch, track; `remote.pushDefault`, `checkout.defaultRemote`;
  `gh`'s resolved base repository; the only one with a `HEAD`. Since git 2.48
  every fetched remote has a `HEAD`, so that last step rarely decides; several
  remotes with nothing to tell them apart name none, and the local fallbacks
  apply. `origin` gets no preference.
- The claim check asks only the primary remote (every remote where none is
  found), with a 20s timeout and no credential prompt, so a stranger's branch
  on a fork's upstream does not block an open.
- Effort branches are created with `--no-track`: started from
  `<remote>/main`, they took main as their upstream, so a plain push could land
  on main past the guard. Pre-existing for origin clones, newly reachable here.
- `install.md` drops `--remote origin`; `gh repo create` names the remote.
- Declined: the base can differ by working directory when the default branch
  tracks nothing and branches track different remotes; tracking config is the
  only signal there, and it is the repository's to set.
- This effort stays `merge: human`: the request came from an agent, not the
  human, and the protocol keeps `merge: human` when told not to ask.
- Declined from review: an SSH host alias in a remote URL makes a granted merge
  by number ask (fails closed); no global time budget beyond the 6s forge call
  (measured about 2s).

# Needs you

- Merge pull request #72 (5.1.4). Then, from the main checkout:
  `claude plugin marketplace update aep-marketplace`,
  `claude plugin update aep@aep-marketplace`, and restart Claude Code.
- The first `merge: auto` effort after the upgrade is the live test that a
  granted merge stands aside end to end; the suite covers it with fakes only.
- A merge the human grants in chat for a branch with no effort spec (like
  worldline #93) still asks. If that should go through too, it needs a
  record the human controls; say which.
