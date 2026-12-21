---
status: accepted
title: Opus 5.6 unlimited, and clearer reports
effort: high
merge: human
bypass: never
allow: []
reviewed: ce8c29ccad05173dee136705c44c7fb5d1a0137c
rounds: 2
---

# Outcome

AEP 5.8.0 stops holding back the models it runs on. A failed attempt gets a
stronger one, a roster that blocks itself is named, and the writing rules no
longer make text stiff.

Everything AEP shows a person uses segmented bars, colour and words, in one
style across the board, the reports, pull requests and issues. An emoji only
heads a section.

The board is live on the person's machine without using a model, and can be
published as one page when they want to share it.

A repository on any older release can be brought to 5.8 as if it had started
there: `AGENTS.md` alone, no `CLAUDE.md`, and nothing in a person's own
entrypoint changed before they accepted the diff.

# Context

- An audit of AEP and the global files, asked for on 2026-12-22: "i don't want
  to be limited on your opus 5.6 and sonnet 5.6 capabilities by my aep workflow".
  It found that an escalation reran the same model at the same level and logged
  it as a step up, that a floor cancelled `low`, that one gate could never
  open, and that nothing said so.
- "opus 5.6 with max is just better [...] opus5.6 is now the frontier": a roster
  may have one model for both `strong` and `frontier`, so the step up is a level.
- On the look: "i like progress bars more than just emojis emjois maybe used
  just at headings not as a tool of representation utilize coloring", and
  "find a balance between the two not full visualsition".
- On entrypoints: "no longer claude.md needed in projects only agents.md", and
  one that is not like the template, or is a previous version's, "needs to show
  diff for user to accept the rewording and change or removal".
- Opus 5.6 and Sonnet 5.6 both default to `medium`, and levels do not map one to
  one from 5.5. A controlled language makes their writing stiffer.
- Issues #80 and #81 are defects in the routing this changes, so they are fixed
  here.
- On the board: "live updates of the work without taken usage of their
  subscription", with "very very very small updates by model" held "strict maybe
  by hooks", and "compiled" as an artifact on demand. On its look: "liquid glass
  elegant smart designs", also for HTML reports, with cards and varied
  components, and "uniformity in spaces sizes and alignment".
- "progress pars i don't like them segmented bars give indication at what stage".
- "refine the readme please", and "optimize instructions in the heartbeat
  automation template".
- After the merge the human wants the local plugins updated and every AEP
  repository beside this one upgraded. Those are their own efforts.

# Constraints

- The guard stops everything it stopped before.
- No other repository is touched before the merge.
- `aep upgrade` never changes or deletes a person's words without `--apply`,
  and shows the whole diff first.

# Checks

- [ ] An escalation gives a stronger model, or the same model at a higher level up to the cap; at the top it says there is nothing stronger and logs no escalation.
- [ ] `aep check` and `aep status` name a roster that blocks itself: nothing to escalate to, a gate phrase that cannot fire, a floor that cancels a lower level.
- [ ] A model's roles come only from `roles:` (#81), and the Codex probe asks about the model being routed and reports its real error (#80).
- [ ] `levels.md` says when `xhigh` and `max` are worth it, and the shipped examples name current models.
- [ ] The guard and session hooks answer faster than 5.7.1, measured on this machine, with every guard case in the suite still passing.
- [ ] The writing rules drop the controlled language and keep short, plain sentences.
- [ ] An unrelated defect met while building is fixed or noted by the human's standing preference, the same in `effort.md` and `review.md`.
- [ ] Reports, `aep status`, the board, the README and the templates show progress as segmented bars and state as a coloured word; the suite finds no emoji outside a heading in anything AEP prints or ships.
- [ ] `aep upgrade` lists out-of-date machine settings, and shows a diff for an entrypoint that differs from the template or comes from an older release.
- [ ] `aep board --serve` redraws the open page when the work changes and does nothing while it does not, answers only this machine, and uses no model.
- [ ] `aep board --share` writes one page with no local path and no request in it, and says when nothing changed.
- [ ] An agent's write to the board is refused, save `aep note`, which holds its length and rate.
- [ ] The board and the HTML report share one set of colours, spaces and sizes, are readable in light, dark and narrow, and turn solid for reduced transparency.
- [ ] The upgrade page has a fresh start from 4.x or 5.x, and its steps are safe to run twice.
- [ ] Claude Code's best-practices page was read whole again, and the rule file carries its new hash.
- [ ] `specs.md`, README, CHANGELOG and all four plugins describe 5.8.0 as built, and the whole suite passes.

# Out of scope

- Upgrading the other repositories, which follows the merge.
- Publishing to a plugin directory (#83), and issues #84 and #78.

# Decisions

- **Text sits on nearly solid sheets**; only the bar that floats over the page is
  true glass. Glass behind text falls under 4.5:1 contrast.
- **Cells in Markdown are `■◧□`**, since `█▓░` drew uneven in GitHub's font on
  Windows.
- **A crashed guard blocks a merge tool alone.** Blocking every call would lock a
  session out by one broken file.
- **The board's live page is served on this machine**, so publishing stays an act
  the human asks for.
