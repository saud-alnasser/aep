---
status: accepted
effort: medium
merge: auto
bypass: allowed
allow: []
stage: review 1
---

# Outcome

AEP 5.4.3: an effort waits for its `builds-on` efforts to merge. Stacking on
unmerged work (`aep open --on <effort>`) is an opt-in the human grants with
`allow: [stack]` in the vision's file or the effort's spec; without the grant,
`aep open --on` refuses and says how to grant it, and the vision skill launches
a dependent effort only once its dependency has merged.

# Context

The human, 2026-12-14, directly in the vision thread: "never stack an effort on
one that has not merged; wait for it to merge, even when that is slower ...
don't start something might change so wait", and asked for it as AEP's default
for everyone, released as 5.4.3. Today `skills/vision.md` step 2 offers
`--on <effort>` freely.

# Constraints

- An effort already opened with `--on` keeps working; only new opens check.
- `allow: [stack]` follows the same grant rules as the other acts (file only,
  never a relayed message).
- Do not modify any other effort's spec in this pull request.

# Checks

- [x] `aep open --on <unmerged>` without the grant refuses with how to grant it; with `allow: [stack]` in the vision or spec it opens as before.: `node src/scripts/verify.mjs --section open` passed (35 tests: refusal names allow: [stack] and waits_on; spec grant and vision-file grant both open on the dependency's branch; stack: true refuses without the grant)
- [x] The vision skill's launch and collect steps wait for `builds-on` to merge by default and name the opt-in.: read in `src/skills/vision.md` steps 4.2 and 5, and `skills/vision/orchestrating.md` "Which efforts run"; `verify --section budgets` passed (44)
- [x] `stack` is a known act in the spec and vision templates and in `aep check`.: `ALLOW_KINDS` in contract.mjs, checked by validate.mjs; verify's template assertion now requires `stack`; `aep check` passed (70 artifacts, 0 failures)
- [x] Version 5.4.3 with a changelog entry; verify and `aep check` pass.: `release.mjs 5.4.3`, CHANGELOG 5.4.3; full `verify.mjs` 2157 passed, 1 failed (board's timing test at 94s under load, passing alone 34/34, untouched here); `aep check` 0 failures

# Out of scope

- How stacked efforts land once granted: `land` and `close` are unchanged.
- The repository's own `rules/version-control.md`, which keeps `stack: false`.

# Decisions

- `stack: true` in `rules/version-control.md` no longer stacks by itself: it
  says how a granted stack starts (from the current branch), and still needs
  `allow: [stack]`. A rule may tighten the protocol, never loosen it, and the
  human asked for waiting as the default for everyone.
- `open` reads the grant from the draft spec in scratch and from the vision
  file on disk in the main checkout, as `land` reads the vision; both are
  files the human can see, never a message.
- With the grant, a draft's `builds-on:` still stacks only by `--on` (or
  `stack: true`), as before: the grant permits stacking, the flag still
  chooses it.
- `aep check` now rejects an `allow:` that is not a list of known acts, so a
  misspelt `stak` fails loudly rather than granting nothing.

# Needs you

