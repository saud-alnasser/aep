---
use-when: "showing the human a status, progress, a plan or a comparison, in the chat, on a page, in a pull request or in an issue: which colour, bar, time or heading to use"
---

# One style for everything AEP shows

Reports, pages, the board, `aep` output, and AEP's pull requests and issues
look the same, so the human learns one set of signs. This covers what AEP
writes about the work. A project's own documents and screens keep their style.

## The signs

| State | In text | On a page | Word beside it |
| --- | --- | --- | --- |
| done | 🟢 🟩 | success | done, landed, met |
| running | 🔵 🟦 | info | running |
| waiting | 🟡 🟨 | warning | waiting, needs you, not met |
| stopped | 🔴 🟥 | destructive | stopped, failed |
| not started | ⚪ ⬜ | border | not started, unknown |

- **A colour always has its word.** Not everyone sees the colour.
- **A stage** is five squares, plan, build, prove, review and land, then its
  name: `🟩🟩🟩🟦⬜ Review 1/2`. The one it is in takes the effort's state.
- **An amount** is ten squares, then the count: `🟩🟩🟩🟩⬜⬜⬜⬜⬜⬜ 7 of 17`. Only
  what was counted or measured gets a bar, never an estimate.
- **A measure** names its target and the run it came from: `95%, at least 90%,
  met · nightly 12-20`.
- **A time** is local and 24-hour, `13:30`, with its day when that is not
  today: `19 Dec 13:30`.
- **A name** is the effort's or vision's as `aep status` gives it: `#12 · CSV
  export`.
- **An emoji** stands in a heading, as its sign in `[[skills/write/reports]]`
  or the template, and nowhere else.
- **A table** is for comparing. Anything else is a list or a sentence.

`aep status`, `aep catchup` and `aep board` draw all of this: show what they
print rather than drawing it again.

## In the chat

A report of status, a plan or a comparison leads with one small visual in the
chat itself, where the runtime can render one (`[[skills/effort/runtimes]]`),
with the key points in words beside it, since a visual never replaces the
text. Keep it to what fits at a glance: never a separate site, a file, or a
link to open. Use the runtime's own theme colours, so it reads in light and in
dark, and let it fit a phone. Where nothing renders, the text signs above carry
it.
