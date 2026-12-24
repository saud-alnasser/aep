---
status: accepted
title: Screens read at a glance
effort: medium
time: "1h 30m (words on two pages and one helper, two trial looks, one review round and the long suite)"
merge: auto             # the human's usual answer for this project, written by aep open
bypass: allowed          # the human's usual answer for this project, written by aep open
product: effort           # the human's usual answer for this project, written by aep open
allow: []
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
- [ ] `ui.md` says the five rules, and settles where they pull against older lines: colour with a word or a sign, hover, screen readers, the same thing in the same place, and what the human did not mark
- [ ] The eye reads: from the picture alone, it names each text or number whose meaning is not clear there and the words that can go, beside its three gaps, and `fresh-look.md` tells the maker what to do with that
- [ ] Tried on an invented screen with known faults: which of them the reading finds, against the eye as it was, with tokens and time
- [ ] Whether ordinary screens get the reading is settled by that trial and its cost, and the pages say which do
- [ ] Each new assertion fails with its words taken out; `specs.md`, the changelog and the generated plugins agree; the whole suite and `aep check` pass
- [ ] It lands on or after 2026-12-27, with the waiting faults of `faults.md` taken in, and the new cards are handed over

# Out of scope
Judging motion or feel. A tool that finds such faults by itself. The look of AEP's own reports.

# Decisions

# Needs you
