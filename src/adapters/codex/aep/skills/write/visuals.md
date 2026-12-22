---
use-when: "showing the human a status, progress, a plan or a comparison, in the chat, on a page, in a pull request or in an issue: which colour, bar, card, time or heading to use"
---

# One style for everything AEP shows

The board, the reports, `aep` output, and AEP's pull requests and issues look
the same, so the human learns them once. A project's own documents and screens
keep their style.

## The signs

| Colour | It means | Its word |
| --- | --- | --- |
| green | new, better or finished | done, landed, met, now |
| blue | an agent at work | running, not met yet |
| amber | yours: the human gave it or decides it | needs you, waiting |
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
- **A colour always has its word.** Not everyone sees the colour. Markdown has
  none, so there the callouts carry it: `[!IMPORTANT]` for what needs the human,
  `[!CAUTION]` for what stopped.
- **An emoji** opens a heading, as its sign in `[[skills/write/reports]]` or the
  template, and stands nowhere else: never for a state, a bar or a bullet.
- **A time** is local and 24-hour, `13:30`, with its day when that is not
  today: `19 Dec 13:30`.
- **A name** is the effort's or vision's as `aep status` gives it: `#12 · CSV
  export`.
- **The order** is the same everywhere: what needs the human, what changed or
  is under way, what comes next, the detail.

**Nothing carries a key.** No page explains its colours or says "press here": a
colour stands beside its word, the same thing stands in the same place, and a
button has raised edges and a name that says what it shows. Where a reader would
need a legend, change the look. Nothing they must know is only behind a press.

## Each part, in each place

| Part | On a page | In a pull request, an issue or a chat | In plain text |
| --- | --- | --- | --- |
| progress | glass cells, the stage's name under its cell | cells in a code span | the same cells |
| state | a badge in its colour | its word in **bold** | its word |
| card | a sheet | a two-column `<table>`; in a chat, a short section | a heading and its lines |
| name, option | a chip | `code`, or `<kbd>` for a key | as it is |
| needs the human | an amber card, first | `> [!IMPORTANT]` | a line that starts `Needs you:` |
| detail | behind a button that names it | `<details>`, its summary says what is in it | left out, or a file named |

`aep status`, `aep catchup`, `aep page` and `aep board` draw all of this: show what
they print rather than drawing it again. A page takes its colours, its eight spaces,
its seven text sizes and its one corner from `.aep/scripts/glass.mjs`, and adds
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
chat itself with the theme's own colours: never a separate site, a
file, or a link to open. Elsewhere the text bars carry it.
