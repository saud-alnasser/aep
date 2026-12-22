---
status: implemented
title: A vision that runs on its own
merge: auto
---

# Outcome

A vision run left alone keeps merging. Released as 5.2.0.

- An effort a vision launched never waits on an approval button nobody will
  click. Anything the guard would ask there is refused with its reason and what
  to do instead: record it under `# Needs you`, report to the vision, and go on.
  A standalone effort keeps the button.
- The human's grants are fields the guard reads: `merge: auto`, and the new
  `bypass: allowed`, which lets a granted effort merge past the repository's
  rules (`--admin`) when the effort judges it needed and says why. A grant
  given in chat is written where the guard reads it: the effort's spec, or the
  vision file in the main checkout for every effort of that vision. A merge the
  guard has verified is allowed outright, not left to the runtime's permission
  mode.
- `aep land <effort>` takes a closed effort from branch to merged: up to date
  with its base, pushed, ready, the required checks read, merged with the head
  pinned under a grant, and tidied. It is safe to run again on every wake; while
  checks run it says so and returns.
- Each effort thread owns its pull request: it creates, watches and merges it,
  so T3 Code settles the effort's thread, not the vision's. It reports back
  before the merge and after it. The vision never creates, watches or merges an
  effort's pull request, never edits progress into the vision file, and
  reconciles from `aep status` and the forge at the start of every turn, so a
  lost wake costs nothing.

# Context

Seen 2026-12-06/07 in worldline, vision `closed-alpha` (issue #90), AEP 5.1.2
to 5.1.4 under T3 Code. Study in this thread; evidence by thread position:

- Effort 22 ran `cd … && gh pr merge … --auto 2>&1 | tail -3`; the guard asked
  (chained, auto) and the button waited about 10 hours. The vision then told
  every effort not to merge, merged for them, and so owned their pull requests.
- GitHub stopped starting jobs (billing hold). The human said "skip ci if you
  see it is needed" and "approved to skip ci and merge anything"; nothing
  recorded it where the guard reads, and the guard asks on every `--admin`.
  #102 waited 5 h 38 m.
- T3 links a pull request to the thread that creates, watches or merges it, and
  settles that thread when it merges: the vision settled; efforts 22 and 28
  settled before they reported back.
- `aep close` removed the worktree the thread stood in (EPERM on Windows), which
  pushed agents into `cd … &&` chains; `--on` read a stale local base and
  refused a merged dependency; a new effort number collided with a sub-issue.

The human's answers: bypass is allowed whenever they granted it, the effort
judges when; refusing instead of asking applies only to a vision's efforts, and
a grant given in a standalone session is recorded so the button does not show;
one effort, `merge: auto`.

# Constraints

- A grant is read from files the human can see: an effort spec the pull request
  adds, or the vision file it names. Never from a message or tool input.
- The guard still asks (or, in a vision's effort, refuses) wherever it cannot
  verify a grant; a failure inside it says nothing.
- The hook stays within its 15-second timeout.
- Budgets in specs.md section 15 hold.

# Checks

- [x] The guard allows a merge whose grant it verified, by `gh pr merge`, T3's `pull_request_merge` and `aep land`, including after a leading `cd <dir> &&` and with output piped to `head` or `tail`; it still asks for every case #72 asks for that the grant does not cover.: guard section 351/351: gh pr merge, pull_request_merge and aep land allow under a grant, after `cd <dir> &&` and piped to head/tail; #72's ask cases still ask (other chains, --auto, stack, -R, env overrides); mutations 'granted merge returning null' and 'loneCommand off' fail by name
- [x] Under `bypass: allowed` (spec or vision), `--admin` is allowed; without it, asked.: guard section: --admin allowed with merge+bypass in the spec and in a vision file on disk, asked otherwise; mutation 'ignore bypass grant' fails by name
- [x] In an effort whose spec names a `vision:`, every guard ask (merge, bypass, force push, base push, tags, publish, release, outside write) becomes a deny whose reason says what to do; outside a vision it is still an ask.: guard section: deny with its reason for merge, bypass, shape, force, base, tags, publish, release, write in a vision worktree (branch spec and branch-diff fallback, after cd); ask in a standalone worktree and the main checkout; the hook prints deny; mutations 'no deny', 'eager lookup' fail by name
- [x] The vision file in the main checkout grants for every effort naming it: `merge: auto` and `bypass: allowed` there are read on disk.: guard section real repos: vision file on disk grants merge, then bypass, read from a linked worktree; a slug escaping .aep/visions/ grants nothing; land section: vision-file grant merges
- [x] A pull request that deletes or renames an effort spec is not granted by the spec it adds; T3's `expectedHeadSha` as a short prefix of the head counts as that head.: guard section real repos: renamed spec, delete beside add, edit-only all ungranted, add-only granted; 7+ char case-insensitive expectedHeadSha prefix counts, shorter asks
- [x] `aep land` brings the branch up to date, closes, pushes, marks ready, reads the required checks, merges with the head pinned only under a grant (`--bypass "<why>"` only under `bypass: allowed`, recorded in the spec), and tidies; it returns `waiting` while checks run and stops on conflicts or a failure, each with its next step. The suite covers it against a fake forge.: land section 47/47 against a bare remote and a fake gh: merged, conflicts, updated, unticked refusal, no PR, ready without grant, vision grant, waiting, failing, bypass refused, bypass merged with --admin and the Decisions line committed, tracker: none closes and pushes nothing; 10 mutations fail by name
- [x] `aep close` run from inside the surface leaves the worktree in place; the tidy after the merge removes it, and a later `close` finishes a removal that failed.: close section 26/26, merged 20/20 and land section: close and the merged tidy from inside keep the worktree whole; close from the main checkout removes it and deletes the branch; both mutations fail by name
- [x] `--on` and `builds-on:` read merged dependencies from the base's remote copy, fetched; a merged effort with a leftover local branch counts as merged.: open section 30/30: --on a dependency merged on the remote with its local branch left counts as merged; mutation 'merged checked after open' fails by name
- [x] A new effort's number, with the tracker on, is past the highest issue or pull request number the forge has, where the forge answers.: open section: with a fake forge at #57 the next number is 58; offline unchanged; mutation 'forge number dropped' fails by name
- [x] The T3 vision page, orchestration, vision, effort, landing and tracker pages say: the effort owns its pull request, reports before and after the merge, lands with `aep land`; the vision never creates, watches or merges an effort's pull request, writes grants to the vision file, derives progress, and reconciles every turn. The suite asserts the load-bearing lines.: launch section 30/30 asserts the prompt's pull request ownership, needs: and two reports, no vision touches, reconcile each turn, commander/grants/progress sections, land's six states, templates' bypass and no progress column; mutating the T3 page fails two by name
- [x] specs.md, protocol.md, templates (spec, vision), the seed rule and the changelog say the same; released as 5.2.0 and reinstalled here.: specs 11.1, 11.3, 13, 18, protocol rule 2, both templates, CHANGELOG 5.2.0; release.mjs 5.2.0 stamped, manifest current, reinstalled, adapters regenerated; stamps and version sections pass. The seed rule needed no change: it names no merge mechanics
- [x] `node src/scripts/verify.mjs` passes and `aep check` is clean.: verify 1273 passed, 0 failed; aep check 50 artifacts, 0 failures, 0 warnings

# Out of scope

- Changing T3 Code itself.
- Upgrading worldline.
- A local gate command standing in for CI: under a bypass grant the effort's
  ticked checks are its evidence.

# Decisions

- The guard allows a verified merge instead of standing aside: under auto mode a silent guard hands the call to the runtime's classifier, which never sees the grant.
- A vision's effort is recognised by its spec's `vision:`; there every guard ask is a deny with instructions, because an ask in a thread nobody watches is a stall. Standalone efforts keep the button (the human's answer).
- The vision file, read on disk in the main checkout, grants for every effort naming it, so a mid-run grant reaches running efforts without a relayed message they would rightly distrust.
- Every act the guard reserves is grantable the same way, at the human's explicit request: `merge:` and `bypass:` for merges, `allow:` by name for the rest (force-push, push-base, push-tags, publish, release, write-outside). An earlier attempt to add `allow:` before the human asked was refused by Claude Code's auto-mode classifier; it went in once they asked for it. A non-merge grant is read from the effort's spec as committed at HEAD, or its vision file.
- `bypass:` needs `merge: auto` too, and `aep land --bypass` commits its reason under `# Decisions` before the merge.
- `aep land` does one step per call and returns, so no command blocks on CI; it merges with `--match-head-commit`, never `--auto`, and never `--delete-branch` (it switches branches, which fails in a worktree).
- `aep land` with `tracker: none` closes and stops: nothing is pushed, since pushing is the human's there.
- `aep land` drives GitHub only; other forges follow the landing page's manual steps.
- A pull request that deletes or renames any effort spec is not granted: worldline #95 only renamed one and was treated as granted.
- The local `gate:` command proposed first was dropped: under the human's answer the effort judges a bypass, and its ticked checks are the evidence.
- The vision file is read on disk in the main checkout, uncommitted edits included: it is the human-visible record a vision writes grants to mid-run. A spec grant is read only as committed.
- Two review rounds: the first found fail-open paths (aep land by any node, look-alike cd/head/tail, land's weaker grant, grants copied into drafts); the second found wrapper and nested-shell paths, the working-tree aep.mjs, and squash detection against the base tip. All fixed with tests and mutations; a merge inside an impure nested shell now asks rather than standing aside.
- Fixed in passing, same shape: wrapper options with values and config git aliases hid merges from the guard; the post-merge tidy could delete a squash-merged branch's later commits; the rebase fixture was not testing a rebase.
- Two builders took the guard and aep.mjs slices in parallel; the docs, specs and suite assertions for them stayed with the owner.

# Needs you

- After merge: `claude plugin marketplace update aep-marketplace`, `claude plugin update aep@aep-marketplace`, and restart, so the new guard runs.
- Live proof waits on the next vision run under T3: an effort refusing and asking its vision, and landing its own pull request.
