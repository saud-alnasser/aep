---
use-when: "reporting to the human: a heartbeat, a catch-up, a landed effort, a question, a block, a plan or an explainer"
---

# Report patterns

Each kind of report keeps one shape, so the human knows at a glance which kind
it is and where to look. A script draws them, as a page and as Markdown: you
give the words, and it gives the look and every fact
the repository already holds. The emoji in each heading is its signature, not
decoration; add no others.

| Report | Drawn by | You give |
| --- | --- | --- |
| `## 👋 Catch-up`, `### 🫀 Heartbeat` | `aep catchup` (`[[skills/catchup]]`) | how each thread stands, the decisions |
| `### ✅ Landed` | `aep page landed <effort>` | `can`, what a person can do now; `before` and `after`, drawn by `beforeDrawn` and `afterDrawn`; `note` |
| `### ✋ Needs you` | `aep page needs [<effort>]` | `question`; `drawn`; `options`, each a `name`, what you `get`, its `cost`, `more` and a `draw`; `recommend` and `why`; `meanwhile` |
| `### ⛔ Blocked` | `aep page blocked [<effort>]` | `cause`; `drawn`, where it stops; `tried`, each a `what` and its `result`; the way `out`, and `by`: you or agent; `meanwhile` |
| `## 🧭 Plan` | `aep page plan [<name>]` | `goal`; `drawn`, how it will work; `steps`, each a `name`, what it `does`, what they `see` after it and a `draw`; `cost`; `risk`; `question` |
| `### 🎬 Try it` | `aep page version [<name>]` | `new`, each a `name`, what it `does`, and its `picture` (with the one `before`) or what it `prints`; `start`; `faked`; `question`: `[[skills/show]]` |
| Explainer | `aep page explain` | the body: `[[skills/explain]]` |

```
node .aep/scripts/aep.mjs page needs 12-csv --input - <<'EOF'
{ "question": "Which separator should an export use?",
  "drawn": ["data: Your rows", "page: One file", "!screen: Excel reads it"],
  "options": [{ "name": "Comma", "get": "Every tool reads it.", "cost": "Decimals like `1,5` are quoted." },
              { "name": "The system's", "get": "Excel opens it directly.", "cost": "A file from one country fails in another." }],
  "recommend": "Comma", "meanwhile": "I build on the comma." }
EOF
```

**Draw it.** `drawn` is a row of up to five sketches, each `"<sketch>: its words"`,
with `!` first where it breaks; `draw` is one sketch's name. Give one wherever
something passes from one place to the next: it is the part people understand
first. The names are in `[[skills/explain]]`.

A recommendation that is costly to undo or lasting gets a fresh look before it goes
out (`[[skills/effort/fresh-look]]`).

Leave out what you have nothing to say on, and its part is left out. `title`
names a report on no effort. A landed effort's checks, how far its vision is and
what waited for it come from the repository: never write them yourself.

Show the page where your runtime can (`[[skills/effort/runtimes]]`), by its path and
unread; else copy the Markdown line by line. After it, add only what it does
not say.

## Light enough to read

- **The answer in the first line**, in bold, before any detail.
- **Room to breathe:** about five lines a section, one idea a bullet, an empty
  line between parts. A sixth line is cut or folded.
- **One table or one visual**, the one that saves the most words. Bars,
  colours, cards, times and names are `[[skills/write/visuals]]`.
- **What needs the human** is always a callout, never inside a paragraph.

A report that fits no pattern borrows the nearest one's habits. Any kind may end
with one `New word:` line, where a term truly helps.
