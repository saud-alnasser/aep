---
status: accepted
effort: medium
merge: auto
bypass: allowed
allow: []
stage: review 1
build: 2
---

# Outcome

AEP 5.4.3: an effort waits for its `builds-on` efforts to merge. Stacking on
unmerged work (`aep open --on <effort>`) is an opt-in the human grants with
`allow: [stack]` in the vision's file or the effort's spec; without the grant,
`aep open --on` refuses and says how to grant it, and the vision skill launches
a dependent effort only once its dependency has merged.

Pull request and issue bodies follow a known pattern: a fixed section order,
each section headed by its emoji (a pull request: 🎯 Outcome, 🔧 What
changed, ✅ Checks, 🧪 Evidence, ⚠️ Risks / follow-ups, 🔗 Links; an issue:
🐞 What happens, 🎯 Expected, 📍 Seen in, 💡 Idea), with `code` for names,
bold for key facts, tables and task lists where they help, fenced code blocks
with a language tag for commands, excerpts, diffs and logs, and inline HTML
(`<details><summary>`, `<kbd>`, `<sub>`) where Markdown has none. The order
is a skeleton, not a form: a writer drops a section that does not apply and
adds one in the same style.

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
- `aep check` stays lenient on bodies: no failure for a missing optional
  section.

# Checks

- [x] `aep open --on <unmerged>` without the grant refuses with how to grant it; with `allow: [stack]` in the vision or spec it opens as before.: `node src/scripts/verify.mjs --section open` passed (35 tests: refusal names allow: [stack] and waits_on; spec grant and vision-file grant both open on the dependency's branch; stack: true refuses without the grant)
- [x] The vision skill's launch and collect steps wait for `builds-on` to merge by default and name the opt-in.: read in `src/skills/vision.md` steps 4.2 and 5, and `skills/vision/orchestrating.md` "Which efforts run"; `verify --section budgets` passed (44)
- [x] `stack` is a known act in the spec and vision templates and in `aep check`.: `ALLOW_KINDS` in contract.mjs, checked by validate.mjs; `verify --section effort` passed (319: accepts every act, one bare act and a block list, rejects `stak`, `merge` and an unknown act in a vision, and the guard's kinds are all known)
- [x] Version 5.4.3 with a changelog entry; verify and `aep check` pass.: `release.mjs 5.4.3`, CHANGELOG 5.4.3; full `verify.mjs` on build 2: 2178 passed, 1 failed (a launch assertion on the vision skill's new wording, fixed, its section then 30/30); `aep check` 70 artifacts, 0 failures

- [x] A pull request body and an issue body rendered from the templates show the order, the emoji headings, `code` highlights, a fenced code block with a language tag, and a `<details>` block.: `verify.mjs --section reconcile` passed (26, both rendered bodies with every part of the pattern and the fold last); this release's own pull request body follows it

# Out of scope

- How stacked efforts land once granted: `land` and `close` are unchanged.
- The repository's own `rules/version-control.md`, which keeps `stack: false`.
- The kit's YAML issue forms (`.github/ISSUE_TEMPLATE/*.yml`): GitHub renders
  their bodies from field labels, so they are a separate change.
- `aep bodies`: it moves only the fold, never the part for people, so the
  pattern needs nothing from it.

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

- Build 2: the human added the body pattern to 5.4.3, relayed verbatim by the
  vision thread, so the spec changed and the review budget restarts. Their
  words: "in aep 5.4.3 in issues/pr bodies it should uitilze emjois, ``
  highilts md decorations, html inline and a known order of things a pattern
  but it's open ended for to be worked with", and then "also code blocks".
- The issue's `🎯 Expected` also holds what `Done when` held for a vision's
  parent issue and sub-issues, and `## Notes` became `## 📝 Notes`, added in
  the same style, so the issue keeps one shape for every case.
- The pull request keeps `🙋 Needs you`, added in the same style between
  Evidence and Risks, because the human reads a decision there.
- The write skill still rejects decorative emoji: a section marker in a body
  guides the eye and is not decoration.
- Round 1 (build 1): 2 Important, 5 Nit, 1 Pre-existing, all fixed: the
  `allow:` check now has tests and takes one bare act as the readers do;
  `stack: true` from a merged branch needs no grant; the first refusal names
  `--on`; the vision never copies `allow:` into a draft; this repository's
  rule sentence; a test that the guard's kinds are known to `aep check`; and
  the guard now reads a block list in `allow:`.

# Needs you

