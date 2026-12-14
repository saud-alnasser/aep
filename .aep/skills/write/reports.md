---
use-when: "reporting to the human: a heartbeat, a catch-up, a landed effort, a question, a block, a plan or an explainer"
---

# Report patterns

Each kind of report keeps one shape, so the human knows at a glance which kind
it is and where to look. Its signature heading names the kind, and its sections
come in a fixed order. What goes in them is yours: fill them freely, and drop
a section that would be empty. The emoji in each heading is its signature, not
decoration; add no others.

| Report | Heading | Sections, in order |
| --- | --- | --- |
| Heartbeat | `### 🫀 Heartbeat · HH:MM` | the stage strip; what changed; what needs you, or "nothing needs you" |
| Catch-up | `## 👋 While you were away` | merged; in flight, with the stage strip; decisions waiting, each with what is needed to answer it; new words |
| Landed | `### ✅ Landed · <effort>` | what it does now; the pull request and its evidence; what it unblocks; the board |
| Needs you | `### ✋ Needs you · <topic>` | the question in a `> [!IMPORTANT]` callout; the options, with your recommendation; what happens meanwhile |
| Blocked | `### ⛔ Blocked · <effort>` | the cause; what was tried; the way out |
| Plan or proposal | `## 🧭 Plan · <name>` | the goal; the steps or slices; costs and risks; the decision asked |
| Explainer | `## 📖 <topic>` | the short answer first; the visual; the detail, folded |

`HH:MM` is the local time of the beat. Every kind ends with its `New word:`
lines, after its last section, where the work turned on a new term. Write each with the Markdown of
`[[skills/write]]`: headings, bold key words, lists, tables, callouts, folds,
fenced code and exact names in backticks. Lead with a visual where the runtime
renders one in the chat (`[[skills/write/visuals]]`), else a Markdown table or
the text strip, and keep it short. A
report that fits no pattern borrows the nearest one's habits: the answer
first, what needs the human in a callout, long detail folded.
