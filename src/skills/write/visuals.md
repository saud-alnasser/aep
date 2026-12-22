---
use-when: "showing the human a status, progress, a plan or a comparison, in the chat, on a page, in a pull request or in an issue: which colour, bar, card, time or heading to use"
---

# One style for everything AEP shows

The board, the reports, `aep` output, and AEP's pull requests and issues look
the same, so the human learns them once. A project's own screens keep their style.

## The signs

| Colour | It means | Its word |
| --- | --- | --- |
| green | new, better or finished | done, landed, met, now |
| blue | an agent at work | running, not met yet |
| amber | yours: the human gave it or decides it | needs you, yours |
| red | stopped, failed or lost | stopped, failed, over |
| striped grey | how it was before | before |
| empty | not done yet | not started, unknown |

- **A bar is cells you can count**, one for each thing, in a code span in
  Markdown and first on its line: `■` done, `◧` under way, `□` ahead. Never a
  smooth one.
- **A stage** is five cells, for plan, build, prove, review and land, then its
  name and state: `■■■◧□` Review 1/2 · **running**.
- **An amount** is a cell for each, then the count: `■■■□` 3 of 4. Past ten,
  a cell is a tenth. Only what was counted or measured gets a bar, never an
  estimate.
- **A measure** names its target and the run it came from: `95%, at least 90%,
  met · nightly 12-20`.
- **A state is a small shape and its word**, never a pill: a dot done, an arrow
  running, a diamond yours, a square stopped. In Markdown its word in bold does.
- **Name a few things, count many**: *Storm notice needs you*, not *1 thing needs
  you*. A number stands with what it is out of.
- **A sketch** has a name: `phone`, `key` (`[[skills/explain/components]]`).
  A row shows how something works, or where it breaks.
- **A colour always has its word.** Markdown has
  none, so there the callouts carry it: `[!IMPORTANT]` for what needs the human,
  `[!CAUTION]` for what stopped.
- **An emoji** opens a heading, as its sign in `[[skills/write/reports]]` or the
  template, and stands nowhere else.
- **A time** is local and 24-hour, `13:30`, with its day when that is not
  today: `19 Dec 13:30`.
- **A name** is the effort's or vision's as `aep status` gives it: `#12 · CSV
  export`.
- **The order** is the same everywhere: what needs the human, what changed or
  is under way, what comes next, the detail.

**Nothing is pressed, and nothing carries a key.** A report and the board lay all
they say in the open. What does not fit is cut. Where a reader would need a legend,
change the look.

## Each part, in each place

| Part | On a page | In a pull request, an issue or a chat | In plain text |
| --- | --- | --- | --- |
| progress | glass cells, the stage's name under its cell | cells in a code span | the same cells |
| state | its shape and word, in its colour | its word in **bold** | its word |
| all the work | the road: a sketch for each stage, each effort standing at its own | a line of counts | the same line |
| done, now, next | a rail, one under another | three bullets | three lines |
| card | a sheet | a two-column `<table>`; in a chat, a short section | a heading and its lines |
| name, option | plain text, an option by its number | `code`, or `<kbd>` for a key | as it is |
| needs the human | an amber card, first | `> [!IMPORTANT]` | a line that starts `Needs you:` |
| detail | in the open and quiet, or left out | `<details>`, its summary says what is in it | left out, or a file named |

`aep status`, `aep catchup`, `aep page` and `aep board` draw all of this: show what
they print rather than drawing it again. A page takes its colours, spaces, sizes and corner from `.aep/scripts/glass.mjs`, and adds
none of its own.

## In the chat

Words first, with a picture where it saves reading. In a reply:

| It says | Show |
| --- | --- |
| how far something is | its bar |
| how things stand, a comparison | one small visual, first |
| how something works or what changes | each idea drawn: `[[skills/explain]]` |
| a landed effort, a question, a block, a plan | its page: `[[skills/write/reports]]` |
| an answer, a decision, a reason | words alone |

One visual a reply is the usual most, with the key points in words beside it.
Where the runtime can render one (`[[skills/effort/runtimes]]`), draw it in the
chat itself, never a separate site. Elsewhere the text bars carry it.
