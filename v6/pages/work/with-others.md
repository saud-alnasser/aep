---
when: other people change the project too, or something of it goes onto a board, an issue or a pull request
---
# A project that several people change

**How sure:** practice of teams on GitHub, and ours tried on an invented team only.

The project belongs to someone else: `work/someone-elses-project.md`, and nothing of this page.

## Who uses AEP there

- **Nobody but the person, and the project is theirs.** Until they said once whether `.aep/` goes into it, the
  pages stand in `~/.aep/outside/<owner-name>/`. Yes: they move in.
- **All do:** `finish.md`, `features/` and `iterations.md` are shared. `project.md` names who agrees to the lines, as
  `- decides: <name>`; anybody else's wish goes under `next` with their name, and is no line until that one said so.
- **Some do:** who doesn't never has to write in `.aep/`, and isn't asked to. You look after the pages.

Wishes and notes in `~/.aep/` are each person's own, and nobody has to have any. What all must know stands in the
project. The project's rules win over anybody's wishes.

## What the others brought in

Before you start, and before an iteration closes, look at what came into main since the pages were last right:
`git log --first-parent --since=<the last change to them> <main>`. Each change that isn't in them:

- It does what a line says: try it, then tick the line.
- It touches a line that is done or an accepted feature: try that one again.
- It is a new feature: "Found, not agreed" on its area's page, and said once to who decides.
- It is an urgent repair or upkeep: nothing to write.

## Issues, boards and pull requests

- **No mirror.** GitHub holds what others have to see, the pages hold the finish line. No issue is made for a
  line, and no line is copied from an issue: it names it, `(#12)`.
- An issue is somebody's wish or fault: judge it like one. What you find yourself goes under `next`, not into a new
  issue, unless someone else has to act on it. Several findings for the same people are one message.
- They have a board: follow it, in their way. They have none: don't begin one.
- **Taken** is what somebody has a draft pull request or an assigned issue for. Look there, and at the branches on the
  server, before you start a line. Yours shows the same way.
- One change for one pull request, small enough to be read at once, its checks green before anybody is asked to look.
  Few of yours wait at a time: what waits for a look goes before new work.
- Main is protected: a wish and a tick travel with the next pull request. Two met at neighbouring lines: take the
  newest main, keep both.
- A fault in a version that people already have: repaired from that version's code, then brought into main too.
