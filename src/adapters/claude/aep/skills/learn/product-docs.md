---
use-when: "reading or updating a product document the human wrote: a specs.md, a design document, a technical design PDF, wireframes, or a brief"
---

# Product documents: guidance, not a cage

A product document is the human's vision written down. Read it for what it is
trying to achieve; do not execute it like a ticket list. Every part of it is one
of four kinds, whether or not it says so:

| Kind | Example | How it binds |
| --- | --- | --- |
| **vision** | "roleplay held up by systems beats roleplay policed by moderators" | binding; judge your work against it |
| **hard fact** | "the client is Chromium 103", "licence allows one server" | binding; you cannot discover it, so trust it |
| **decision** | "Supabase for storage", "settings is one column" | current, may be revisited with evidence; record why if you depart from it |
| **illustration** | wireframes, sample screens, example numbers, "for example" | shows intent; never binding on layout or values |

When a part is ambiguous, read it at the lowest kind that fits: a wireframe is
an illustration unless the document says it is exact; a stack choice with no
reason is a decision, not a fact. If departing from a decision matters to the
human, say so in the effort's `# Decisions` with the evidence.

## Reading it efficiently

Large documents get re-read many times across a project. Read the parts the
work touches, not the whole thing each time; use its headings. If it has no
usable structure, a context that maps its sections to areas of the code saves
every later agent the search.

## Writing to it

Keep the vision part about vision. Do not write as-built detail back into it:
exact sizes, keys, file names and what an effort happened to build belong in the
code and its tests, and a document that records them grows into a cage that
every later change must match. Update a product document when the human changes
the vision, a hard fact changes, or a decision is deliberately revised, and
label what you write.

A document written after the build, recording what exists and why, with real
measurements, is often the most useful kind. It records rather than prescribes.

## When the human writes a new one

If asked, suggest marking the four kinds explicitly (a short legend at the top
is enough), keeping placeholders and unfinished template sections out, and
keeping diagrams as images next to a text version, since conversions often drop
them.
