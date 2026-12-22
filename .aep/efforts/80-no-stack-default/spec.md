---
status: implemented
title: No stacking by default
effort: medium
build: 3
reviewed: 618159db30dfe3662cda37a18607fa7dd9bedd93
rounds: 2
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

Pull request and issue bodies follow a known pattern: a fixed section order,
each section headed by its emoji (a pull request: 🎯 Outcome, 🔧 What
changed, ✅ Checks, 🧪 Evidence, ⚠️ Risks / follow-ups, 🔗 Links; an issue:
🐞 What happens, 🎯 Expected, 📍 Seen in, 💡 Idea), with `code` for names,
bold for key facts, tables and task lists where they help, fenced code blocks
with a language tag for commands, excerpts, diffs and logs, and inline HTML
(`<details><summary>`, `<kbd>`, `<sub>`) where Markdown has none. The order
is a skeleton, not a form: a writer drops a section that does not apply and
adds one in the same style.

Review rounds stop growing, mechanically: `aep review <effort>` starts each
round, records `reviewed:` (the head it reads) and `rounds:` in the spec, and
prints the range: the whole branch only in build 1's first round or where the
human asks, otherwise the delta since the head last reviewed. It refuses a
third round in a build, and a raised `build:` whose spec itself did not change.
`aep land` refuses a spec that records a third round; `aep check` validates
both fields. A pre-existing finding goes to Needs you or a follow-up, not into
another round, unless the profile asks to fix its shape now. Rounds never
stack: a spec change before a build's review starts joins that build, and
`aep review` refuses a `build:` raised twice with no review between, so at
most two rounds are owed past the head last reviewed.

The board goes live: `aep board --data <dir>` writes the board's data, the
project hook's sections included, as small JSON documents and a manifest, with
no secrets and no local paths; `aep board --live <dir>` writes a static shell
page that declares the artifact `db` capability, subscribes to those
documents, and renders the same board `--out` renders, from the same render
code. The vision skill publishes the shell once and writes the data on each
merge and heartbeat. `--out` is unchanged.

AEP's manifests name its licence: the Claude plugin and its marketplace entry
say `"license": "Apache-2.0"`, as the repository's `LICENSE` does.

The README matches AEP as 5.4.3 ships it: the roster schema, no stacking by
default, the review budget, the body pattern, the live board, the runtimes
and adapters, the quick start, the six rules and the licence line, in its own
voice and layout.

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
- [x] Version 5.4.3 with a changelog entry; verify and `aep check` pass.: `release.mjs 5.4.3`, CHANGELOG 5.4.3; full `verify.mjs` on build 2: 2178 passed, 1 failed (a launch assertion on the vision skill's new wording, fixed, its section then 30/30); `aep check` 70 artifacts, 0 failures; on build 3 (fb3e23b) full `verify.mjs` 2240 passed, 0 failed, and `aep check` 0 failures; after build 3's round 1 fixes, 2248 passed, 0 failed; after round 2's, 2252 passed, 0 failed, and `aep check` 0 failures

- [x] A pull request body and an issue body rendered from the templates show the order, the emoji headings, `code` highlights, a fenced code block with a language tag, and a `<details>` block.: `verify.mjs --section reconcile` passed (26, both rendered bodies with every part of the pattern and the fold last); this release's own pull request body follows it
- [x] `aep review` reads the whole branch in build 1's first round and only the delta after a rebuild, refuses a third round and a raised `build:` with the spec unchanged; `aep land` refuses a third round's head and goes on after a spec change; `aep check` validates `reviewed:` and `rounds:`; a spec change in build 2 then another in build 3 still owes only 2 rounds past the head last reviewed.: `verify --section review` passed (14: whole then delta, a third round refused, land refuses `rounds: 3`, check rejects it, an unchanged spec buys no round, a spec change in build 2 then build 3 refused so only 2 rounds are owed, `--whole`, land ready)
- [x] `aep board --data` round-trips: the live shell's render of a fixture's data equals `--out`'s; the manifest and its size limit are tested; the shell never writes to the db.: `verify --section board` passed (46: the live page's render of `--data` equals `--out`'s body with the hook's section, a half-written build draws nothing, the page embeds `board-render.mjs` verbatim, no db write, every document under 200 KiB, no local path, a 2 KiB limit cuts parts that read back whole)
- [x] The plugin manifest and the marketplace entry say `Apache-2.0`, and `LICENSE` is the Apache License 2.0.: `verify --section adapters` passed, asserting `license: Apache-2.0` in plugin.json and the marketplace entry and the Apache License 2.0 in `LICENSE`
- [x] Every command, flag, script, skill and adapter the README names exists, and its `aep board` and `aep check` run: a scripted pass.: `verify --section readme` passed (34); full `verify.mjs` on fb3e23b: 2240 passed, 0 failed; `aep check`: 70 artifacts, 0 failures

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
- Build 3: the human added a mechanical review budget to 5.4.3, choosing
  "Fold into 5.4.3 now" when asked, after noticing: "aep keeps going with
  reviews … do we need a mechincal change?". The spec changed, so this is
  build 3, and its rounds review only the delta since the last reviewed head,
  `fec9c2e`, two at most.
- Build 2, round 1: 1 Important, 4 Nit, 2 Pre-existing. Fixed: the suite's
  check above the fold now reads up to the fold, past the evidence block; the
  refusal for two unmerged tips no longer suggests a second refusal; specs.md,
  the tracker page and the changelog's upgrade note; the write skill's
  wording. The pre-existing one of this change's shape is fixed too: under
  `stack: true` a merged current branch starts from the default branch's tip.
  The numbering race went to Needs you.
- `aep review` records a round when it starts, not when the reviewer returns,
  so a round that dies is still spent: the budget counts reviewers started.
- A raised `build:` counts as a spec change only where the outcome,
  constraints, out of scope or the words of a check changed, never a tick or
  its evidence, so ticking cannot buy rounds.
- The human also asked that rounds never stack: "also one note say an effort
  in build 2 working and a change to specs comes and build 3 it should not
  stack rounds of reviews 4 right ?". `aep review` refuses a `build:` more
  than one past the build last reviewed.
- The human added the live board to 5.4.3, choosing "Live data page": "also
  for the board it should be live updated and maybe a website in claude it
  gets updated mechancilly or something", and then "alright make the changes
  on the board in the v5.4.3". It came before build 3's review started, so it
  joins build 3 (no build 4), and build 3 keeps one delta-only pass from
  `fec9c2e` of two rounds at most.

- The human added the licence to 5.4.3: "appeach 2 linces is it aporoved or
  latest apache licnses we can in this v5.4.3 put it there", aiming at
  Anthropic's open-source program, which asks for an OSI-approved licence.
  Checked and already satisfied: `LICENSE` has been the unmodified Apache
  License 2.0 since the first commit (e6cdda8), GitHub reports Apache-2.0,
  and the README has the badge. What was missing is a `license` field in the
  plugin manifest and the marketplace entry, now added; `src/kit/shape/
  package.json` is the template for a user's own project, so it names no
  licence. It joins build 3's single review pass.
- The human asked for the README too: "in aep 5.4.3 ensure readme is updated
  to match current state". It was mostly current; the edits add what 5.4.3
  and 5.4.2 changed (no stacking, the review budget, the body pattern, the
  live board, the roster's `default:`, `fills:` and `when:`, the tier order,
  the runtimes and adapters by name) without a rewrite. `verify --section
  readme` keeps it true: every `aep` command and flag, script, skill and
  adapter it names exists, and `aep board` and `aep check` run.
- Build 3, round 1 (delta from `fec9c2e`): 3 Important, 5 Nit, all fixed.
  The delta now leaves out the base merged in since the last round (read
  against `git merge-tree` of that head and the base); a rebase that drops
  the reviewed head counts the budget from the commit that recorded it; a
  failed hook's error passes `stripLocal` in `--data`. The Nits: a retried
  round with only the record changed is refused; the render code makes
  numbers numbers and escapes stage names, and the live page passes the whole
  board through DOMPurify, pinned by integrity, drawing nothing without it;
  the embed escapes `<!--`; the README no longer says rebase; a check's words
  are compared by prefix, so a colon in them no longer hides a reword. `--out`
  writes the same bytes as before the refactor, which the reviewer proved.
- Build 3, round 2 (adversarial, delta from `5150c7a`): 4 Important, 5 Nit,
  all fixed, with no third round, as the budget says. Only a two-parent merge
  whose other parent the base holds is left out of a delta, so work merged in
  from another branch or a pull of this one is reviewed; a conflicted base
  merge keeps its tree, so the resolution shows; a base merge alone is
  "nothing changed". A failed hook's section in `--data` is rebuilt from its
  message with local paths taken out before escaping, so a quoted path no
  longer slips past. A check reads unchanged only where a ticked one adds `: `
  and evidence to the other's words; widening or narrowing it is a change. A
  rebase then a raised `build:` refuses in words instead of crashing. Paths
  are matched without case and in their Git Bash form; the embed test pins
  `<!--`; the README's flow arrow lines up again.
- The live board reads one collection, `board`, with one subscription, so the
  page never re-subscribes when the manifest changes; a document carries the
  build it belongs to, and the page draws only a complete build.

# Needs you

- An effort numbered for its future pull request reserves nothing on the
  forge: this one was opened as 80 while an unrelated issue took #80, and the
  pull request became #82. Recommend a roadmap issue for `aep open` to
  reserve or re-check the number; not created, since that is yours to agree.
