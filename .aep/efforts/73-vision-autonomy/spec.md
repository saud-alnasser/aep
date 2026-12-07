---
status: accepted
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

- [ ] The guard allows a merge whose grant it verified, by `gh pr merge`, T3's
  `pull_request_merge` and `aep land`, including after a leading `cd <dir> &&`
  and with output piped to `head` or `tail`; it still asks for every case
  #72 asks for that the grant does not cover.
- [ ] Under `bypass: allowed` (spec or vision), `--admin` is allowed; without
  it, asked.
- [ ] In an effort whose spec names a `vision:`, every guard ask (merge, bypass,
  force push, base push, tags, publish, release, outside write) becomes a deny
  whose reason says what to do; outside a vision it is still an ask.
- [ ] The vision file in the main checkout grants for every effort naming it:
  `merge: auto` and `bypass: allowed` there are read on disk.
- [ ] A pull request that deletes or renames an effort spec is not granted by
  the spec it adds; T3's `expectedHeadSha` as a short prefix of the head counts
  as that head.
- [ ] `aep land` brings the branch up to date, closes, pushes, marks ready,
  reads the required checks, merges with the head pinned only under a grant
  (`--bypass "<why>"` only under `bypass: allowed`, recorded in the spec), and
  tidies; it returns `waiting` while checks run and stops on conflicts or a
  failure, each with its next step. The suite covers it against a fake forge.
- [ ] `aep close` run from inside the surface leaves the worktree in place; the
  tidy after the merge removes it, and a later `close` finishes a removal that
  failed.
- [ ] `--on` and `builds-on:` read merged dependencies from the base's remote
  copy, fetched; a merged effort with a leftover local branch counts as merged.
- [ ] A new effort's number, with the tracker on, is past the highest issue or
  pull request number the forge has, where the forge answers.
- [ ] The T3 vision page, orchestration, vision, effort, landing and tracker
  pages say: the effort owns its pull request, reports before and after the
  merge, lands with `aep land`; the vision never creates, watches or merges an
  effort's pull request, writes grants to the vision file, derives progress,
  and reconciles every turn. The suite asserts the load-bearing lines.
- [ ] specs.md, protocol.md, templates (spec, vision), the seed rule and the
  changelog say the same; released as 5.2.0 and reinstalled here.
- [ ] `node src/scripts/verify.mjs` passes and `aep check` is clean.

# Out of scope

- Changing T3 Code itself.
- Upgrading worldline.
- A local gate command standing in for CI: under a bypass grant the effort's
  ticked checks are its evidence.

# Decisions

# Needs you
