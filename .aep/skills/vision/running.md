---
use-when: "a vision is running: launching a thread at its level, deciding a product call under product: vision, rebuilding the board after a merge, or recovering after a host restart or a usage limit"
---

# Keeping a vision running

## Each thread at its level

Run the vision thread at medium: it relays, merges and launches. Launch each
effort's thread at its spec's `effort:` level, lowered to the cap in force
(`aep status` prints it), the way your runtime's page says. Levels, the cap
and how each tool sets them are `[[skills/effort/levels]]`. An effort that asks
to go above the cap is the human's to answer: ask once, here, and write a raise
they give to the profile or the vision file.

## Product calls

`product: vision` in the vision file's frontmatter is the human's grant of the
product calls inside the vision: what an effort shows, says or lets a user do,
within `# Vision` and `# Done when`. Without it (`product: human`, the
default), those go to the human with your recommendation.

Under the grant, when an effort asks for a product call, decide it as the
human would from the vision's taste, have the effort record it with its reason
under `# Decisions`, and list it in your next report so the human can reverse
it. Scope outside the vision, `# Done when` itself, and every grant stay the
human's.

## Creative freedom, and each costly step once

Every effort owns its design and may propose one thing more than its brief,
shown in a demo, which the human keeps or drops. Each costly step runs once, at
the point it is most effective: targeted tests between fixes, one full gate on
the final head, one rebless or export just before landing. Review keeps both
rounds. Hold the efforts to this, and do the same yourself: rebuild the board
once per merge, not once per report.

## The board

When the project builds its own progress board, `board:` in
`rules/version-control.md` names the command, and `aep board` runs it in the
main checkout. After every merge, run it, and publish the result again where
the vision file says the board is published. Without `board:`, `aep status` is
the board.

## After a restart or a usage limit

A host restart, or a usage limit, stops threads mid-run, and their reports and
your wakes are lost. On your first turn after one:

1. Reconcile from the state, as every turn: `aep status`, the pull requests,
   each effort thread's status.
2. Wake every effort thread that stopped without reporting: send it "carry on",
   ending with the report-back paragraph again.
3. Launch the efforts that became ready meanwhile, and tidy what merged.
4. Re-arm your fallback wake, if you keep one.

Never poll. Where the runtime offers a scheduled wake, you may keep one long
fallback wake, at least 30 minutes apart, that only reconciles while efforts
run; a restart drops it. When a usage limit stops the work, schedule one wake
for when the limit resets, where the runtime can, so the vision resumes without
the human.
