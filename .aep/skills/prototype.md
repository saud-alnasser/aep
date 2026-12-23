---
use-when: "the human wants to try an idea before it is built for real, to see, play, run or compare it; says prototype, mock-up or quick version; or wants one they tried built properly"
---

# /aep:prototype: try it before it is built

A prototype answers a question by being used. It is rough and quick, and it is never
the product: what comes out of it is what the human learned, and the real work that
starts from that. Of an effort's rules, the spec, the gate, the long tests, the
review, waiting and the pull request do not apply here. The guards do: money, secrets,
the human's data, and anything outside your folder stay as `[[skills/effort/grants]]`
and `[[skills/effort/services]]` have them.

## 1. The first interview

Look at what is there first. Then ask, together and once, each with your recommended
answer, only what they have not said:

- **The question**: what they want to find out.
- **Who** would use it, and how the human will try it.
- **The feel**: what it should be like, a product or a picture they have in mind.
- **What may be faked**, so the part in question comes sooner.
- **Yes means**: what would make them want it built.

If they said not to ask, write what you assume and go.

## 2. Open it

Write `.aep/scratch/<slug>/prototype.md` from `[[templates/prototype.template]]`, then
from the main checkout:

```
node .aep/scripts/aep.mjs prototype <slug>
```

Work only in the `surface` it prints, on its branch, under the `name` it gives
(`[[skills/effort/runtimes]]`). Its `time:` is honest and short, an hour or two for
most: when it is used up, show what there is.

## 3. Build what the question needs

- **A thin path through the whole**, then depth only where the question is.
- **Take what exists**: this project's code, a library, a template, a ready asset. Hard-code
  and copy freely. What is faked goes on the list under `# Faked`, each time.
- **Tests only where they make you faster.** Never the gate or the long ones.
- **Which of these?** Two or three prototypes that differ in substance, one slug each,
  tried side by side.
- **Parts of one product, made apart**, look made by the same artist: the look of the piece
  they liked is written down first, and each part follows it (`[[skills/effort/ui]]`).

It ends in something the human uses themselves, the way its real users would:

| It is | They |
| --- | --- |
| a game or an app | play it, click through it |
| a language | write and run small programs in it |
| a library or an API | read and run one real use of it |
| a command-line tool | run it on their own files |
| a server or a pipeline | send one real thing all the way through |
| about speed or quality | see it measured beside what there is now |

Use it once yourself, that way, from a clean start. 3D work and a mockup get one
fresh look before they are first ready (`[[skills/effort/fresh-look]]`), not after each remark. Commit, then:

```
node .aep/scripts/aep.mjs prototype <slug> --ready "<how to try it: a command, an address>"
```

Show it per `[[skills/show]]`: pictures of it, how to try it, what is faked, and the three
questions: what they liked, what they did not, and whether to change it, drop it or build it.

## 4. Change it

Write what they say under `# What they said`, in their own words with the date, set
`status: building`, commit, change it, and make it ready again. As often as they want, and in
minutes: a remark needs no plan.

## 5. The second interview

They want it built: only they say so. Ask together what trying it did not settle,
again with your recommendations, never what they already answered:

- **What stays**: what exactly they liked, which the real one has to match.
- **What was wrong or missing.**
- **Which fakes become real**, and which part can go.
- **What must never break**: its users, their data, speed, where it has to run.
- **One effort or a vision**: your view, by `[[skills/effort/start]]`.
- **What it may do without them**: the question of `aep grants <slug>`.

That is the effort's or the vision's own interview, done. Write its spec or its vision
file with `prototype: <slug>`, and go on with `[[skills/effort]]` or `[[skills/vision]]`
where the interview ends. What they liked becomes checks, or `# Taste` and `# Done when`.

## 6. What the real work takes from it

`aep open` puts the prototype's record and pictures under the effort's
`notes/prototype/`; its folder stays, to run beside the real one.

- **The design is new.** It starts from the default branch, with an architecture made
  to last. The prototype shows how it should look and behave, not how to build it.
- **A part is taken only where it already meets an effort's standard**: it fits that
  design, reads clearly, fakes nothing, and has its tests. Bring in its files alone, as
  your own commit. Never merge, squash, copy the commits of, or continue the prototype's branch.
- **The rest is read, then written properly.** What was faked becomes real or is out of scope.
- Say it under `# Decisions`, one line a part, or `nothing`:
  `- Taken from the prototype: <part>, <why it meets the standard>`.

`close` and `land` refuse work that carries the prototype's commits, or that does not say what it took.

## 7. When it is over

Dropped by the human, or once all that was built from it has landed:

```
node .aep/scripts/aep.mjs prototype <slug> --drop "<what it taught>"
```

It removes the folder and the branch, and says how to bring them back. What the next
agent should know goes where it is found (`[[skills/learn]]`).
