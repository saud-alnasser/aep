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
| Catch-up | `## 👋 Catch-up · HH:MM` | drawn by `aep catchup` (`[[skills/catchup]]`): what changed; each effort; what needs you; what stopped |
| Heartbeat | `### 🫀 Heartbeat · HH:MM` | the same, on a timer; one line where nothing changed |
| Landed | `### ✅ Landed · <effort>` | what it does now; the pull request and its evidence; what it unblocks; the board |
| Needs you | `### ✋ Needs you · <topic>` | the question in a `> [!IMPORTANT]` callout; the options, with your recommendation; what happens meanwhile |
| Blocked | `### ⛔ Blocked · <effort>` | the cause; what was tried; the way out |
| Plan or proposal | `## 🧭 Plan · <name>` | the goal; the steps or slices; costs and risks; the decision asked |
| Explainer | `## 📖 <topic>` | the short answer first; the visual; the detail, folded |

Colours, bars, times and names are `[[skills/write/visuals]]`. Any kind may end with one `New word:`
line, after its last section, where a term truly helps. Write each with the Markdown of
`[[skills/write]]`: headings, bold key words, lists, tables, callouts, folds,
fenced code and exact names in backticks. Lead with a visual where the runtime
renders one in the chat, else its text signs, and keep it short. A
report that fits no pattern borrows the nearest one's habits: the answer
first, what needs the human in a callout, long detail folded.
