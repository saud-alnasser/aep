---
status: accepted
title: Screens read at a glance
effort: medium
time: "1h 30m (words on two pages and one helper, two trial looks, one review round and the long suite)"
merge: auto             # the human's usual answer for this project, written by aep open
bypass: allowed          # the human's usual answer for this project, written by aep open
product: effort           # the human's usual answer for this project, written by aep open
allow: []
reviewed: c10bffa7a5f90455ef48c4cb08af8af3f7f25586
rounds: 1
---

# Outcome
What agents build reads at a glance. A number stands on its own with its unit and a short label, a sign or a bar
comes before words, everything on a screen has its group or list, nothing shows before it can be used, and a
redesign leaves nothing of the old design standing. The fresh look also reads: it names each text or number whose
meaning the picture does not give, and the words that can go.

# Context
Asked for on 2026-12-24 by the project's conversation, which judged a report from another project: of 36 change
requests on a new interface, about 11 were on text and numbers, 8 on text or figures floating loose or lists with no
room to scroll, 5 on fixed choices, 2 on things shown before they can be used; and menus of the old design were left
in the new one. The rule on numbers was in that project's design brief, and agents still broke it on several
screens. So a rule alone is not enough, and the look that exists gets a reading check.

`ui.md` had "A number has its picture", "One meaning, one look", "A sketch before a paragraph" and "Decoration that
says nothing goes". The new lines fold into them.

# Constraints
- No new process, command, setting or round. The reading is part of the one look and its one pass.
- The pages stay within their 700 words: lines are merged or cut, and no rule is lost in it.
- This repository is public: nothing from the project that reported it, and every example is invented.
- "Suggestions, and always your own words beside them" is that project's own rule, and stays out.
- Not critical: it lands on 27 December 2026 at the earliest, with what else is collected by then.

# Checks
- [x] `ui.md` says the five rules, and settles where they pull against older lines: colour with a word or a sign, hover, screen readers, the same thing in the same place, and what the human did not mark: "Let the look carry the meaning"; section `woven`, each line seen to fail with its words taken out
- [x] The eye reads: from the picture alone, it names each text or number whose meaning is not clear there and the words that can go, beside its three gaps, and `fresh-look.md` tells the maker what to do with that: "The reading" in `agents/eye.md`, steps 3 and "The reading, on other screens" on the page; `woven`
- [x] Tried on an invented screen with known faults: which of them the reading finds, against the eye as it was, with tokens and time: `evidence/invented-faults.png`, nine faults put in. The eye as it was named 3, with the reading 8, the reading alone 9 in both of two runs, and 9 again from the built plugin: 8,089 tokens, 10.8 s. On `evidence/invented-clean.png`, without such faults, the finished text named one thing and struck nothing: 7,707 tokens, 8.9 s
- [x] Whether ordinary screens get the reading is settled by that trial and its cost, and the pages say which do: new or redesigned ones do, once an effort, the reading alone; a small change does not
- [ ] Each new assertion fails with its words taken out; `specs.md`, the changelog and the generated plugins agree; the whole suite and `aep check` pass
- [ ] It lands on or after 2026-12-27, with the waiting faults of `faults.md` taken in, and the new cards are handed over

# Out of scope
Judging motion or feel. A tool that finds such faults by itself. The look of AEP's own reports.

# Decisions
- What pulled against each other: a sign, colour, bar or place comes first, but a colour never stands alone, and a screen reader gets the word. Words that only explain may wait for a press or focus, never for hover alone, and what fits in the open is not hidden. A thing that is busy for a moment keeps its place, so that "appears when it can be used" makes nothing jump. What a redesign does not cover stays and is named, since what the human did not mark stays.
- An article or an error message stays sentences: they are there to be read.
- Other screens get the reading and not the hunt for gaps. The human wanted the look on 3D and mockups and small; the reading is one short look at about 8,000 tokens, and it found what a rule in the brief had not kept out.
- The reading gets the pictures alone. With the human's words beside them the eye missed one of the nine faults; one run, so a hint and no proof.
- The trial has limits: one invented screen, faults that whoever wrote the reading's words knew, and no comparison with the maker reading its own screen again.
- The first draft had the eye strike the sign beside a red text, and always find something. It now leaves the sign, and what would slow nobody down.
- 5.13.0 and not 5.12.1: it is no repair, and other screens get a look they had not.
- `ui.md` made room by cutting general craft and joining lines: position with groups, space with groups, "no legend" with ornament. It went from 698 to 699 words.

# Needs you
