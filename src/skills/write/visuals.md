---
use-when: "showing the human a status, progress, a plan or a comparison, in the chat, on a page, in a pull request or in an issue: which colour, bar, time or heading to use"
---

# One style for everything AEP shows

Reports, pages, the board, `aep` output, and AEP's pull requests and issues
look the same, so the human learns them once: progress is a bar, a state is a
coloured word, and an emoji only heads a section. This covers what AEP writes
about the work. A project's own documents and screens keep their style.

## The signs

| State | Colour on a page and in a terminal | Its word |
| --- | --- | --- |
| done | success, green | done, landed, met |
| running | info, blue | running |
| waiting | warning, amber | waiting, needs you, not met |
| stopped | destructive, red | stopped, failed |
| not started | border, grey | not started, unknown |

- **Every bar is ten cells**, in a code span in Markdown, first on its line, so
  bars under one another line up: `█` done, `▓` under way, `░` ahead.
- **A stage** is one bar over plan, build, prove, review and land, then its
  name and state: `██████▓▓░░` Review 1/2 · **running**.
- **An amount** is a bar, then the count: `████░░░░░░` 7 of 17. Only what was
  counted or measured gets a bar, never an estimate.
- **A measure** names its target and the run it came from: `95%, at least 90%,
  met · nightly 12-20`.
- **A colour always has its word.** Not everyone sees the colour. Markdown has
  none, so there the callouts carry it: `[!IMPORTANT]` for what needs the human,
  `[!CAUTION]` for what stopped.
- **An emoji** opens a heading, as its sign in `[[skills/write/reports]]` or the
  template, and stands nowhere else: never for a state, a bar or a bullet.
- **A time** is local and 24-hour, `13:30`, with its day when that is not
  today: `19 Dec 13:30`.
- **A name** is the effort's or vision's as `aep status` gives it: `#12 · CSV
  export`.
- **A table** is for comparing. Anything else is a list or a sentence.

`aep status`, `aep catchup` and `aep board` draw all of this: show what they
print rather than drawing it again.

## In the chat

The tone is words first, with a picture where it saves reading. In a reply:

| It says | Show |
| --- | --- |
| how far something is | its bar |
| how things stand, a plan, a comparison | one small visual, first |
| how something works or is laid out | a small diagram or a before and after, where the shape is the point |
| an answer, a decision, a reason | words alone |

One visual a reply is the usual most, with the key points in words beside it,
since a visual never replaces the text. Where the runtime can render one
(`[[skills/effort/runtimes]]`), draw it in the chat itself with the theme's own
colours, so it reads in light, in dark and on a phone: never a separate site, a
file, or a link to open. Elsewhere the text bars above carry it.
