---
use-when: "reporting status, a plan, a comparison, a catch-up or a vision's heartbeat to the human, where a small visual in the chat would say it faster"
---

# Visuals in the chat, and the progress strip

A report of status, a plan, a comparison or a catch-up leads with one small
visual shown in the chat itself, where the runtime can render one there, with
text beside it that says the key points in words, since a visual never
replaces the text: never a separate site, a file, or a link to open. Keep it
to what fits at a glance. Where the runtime cannot render in the chat, plain
text and a fenced sketch carry it.

| Runtime | A visual in the chat |
| --- | --- |
| T3 Code | write the HTML, pass it to `html_preview`, then `html_render` |
| Claude Code in a terminal | none: plain text |
| any other | its own inline render, if it has one; else none |

## The progress strip

A vision's heartbeat report, when something changed, shows progress by stage,
not by ticks: checks often sit at none ticked until late. One row per running
effort, five segments (plan, build, prove, review, land) with the current one
highlighted, a short label and its key number where it names one; then one
bar for the vision, merged of all. `aep status --json` carries each effort's
`stage` and `measure`, and `aep status` prints the text strip, for runtimes
that cannot render: `75-technology ■■■□□ review 1; legality 72% → 95%`.
