---
status: accepted
effort: medium
merge: auto
bypass: allowed
allow: []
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

- [ ] `aep open --on <unmerged>` without the grant refuses with how to grant it; with `allow: [stack]` in the vision or spec it opens as before.
- [ ] The vision skill's launch and collect steps wait for `builds-on` to merge by default and name the opt-in.
- [ ] `stack` is a known act in the spec and vision templates and in `aep check`.
- [ ] Version 5.4.3 with a changelog entry; verify and `aep check` pass.
