---
use-when: "reporting to the human: a heartbeat, a catch-up, a landed effort, a question, a block, a plan or an explainer"
---

# Report patterns

Each kind of report keeps one shape, so the human knows at a glance which kind
it is and where to look. Its heading names the kind, and its sections come in a
fixed order. What goes in them is yours: fill them freely, and drop
a section that would be empty. The emoji in each heading is its signature, not
decoration; add no others.

| Report | Heading | Sections, in order |
| --- | --- | --- |
| Catch-up | `## 👋 Catch-up · HH:MM` | drawn by `aep catchup` (`[[skills/catchup]]`): what needs you; what stopped; what changed; each open effort |
| Heartbeat | `### 🫀 Heartbeat · HH:MM` | the same, on a timer; one line where nothing changed |
| Landed | `### ✅ Landed · <effort>` | what a person can do now; how far the vision is; the pull request and its evidence; what it unblocks |
| Needs you | `### ✋ Needs you · <topic>` | the question in a `> [!IMPORTANT]` callout; the options, with your recommendation; what happens meanwhile |
| Blocked | `### ⛔ Blocked · <effort>` | the cause in a `> [!CAUTION]` callout; what was tried; the way out |
| Plan or proposal | `## 🧭 Plan · <name>` | the goal; the steps or slices; costs and risks; the decision asked |
| Explainer | `## 📖 <topic>` | the short answer first; the visual; the detail, folded |

## Two of them, written out

```markdown
### ✅ Landed · #12 · CSV export

**Any table can now be saved as CSV.** #61, all 7 checks passed.

`█ █ █ █ ░ ░` 4 of 6 landed in Vision alpha

- **Unblocks:** #14 · Search, now launched
```

```markdown
### ✋ Needs you · Separator

> [!IMPORTANT]
> Which separator should an export use?

| Option | You get | It costs |
| --- | --- | --- |
| **Comma (I recommend)** | every tool reads it | decimals written `1,5` are quoted |
| The system's | Excel opens it directly | a file from one country fails in another |

Meanwhile I build on the comma.
```

## Light enough to read

- **The answer in the first line**, in bold, before any detail.
- **Room to breathe:** about five lines a section, one idea a bullet, an empty
  line between parts. A sixth line is cut or folded.
- **One table or one visual**, the one that saves the most words. Bars,
  colours, cards, times and names are `[[skills/write/visuals]]`.
- **What needs the human** is always a callout, never inside a paragraph.

A report that fits no pattern borrows the nearest one's habits. Any kind may end
with one `New word:` line, where a term truly helps.
