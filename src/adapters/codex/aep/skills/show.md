---
use-when: "a version is ready to be seen or tried: a prototype, a vision's product every three or four merges, an effort whose visible part first works; or the human asks to see or try the latest version"
---

# /aep:show: the latest version, to see and to try

`/aep:show [<prototype|effort|vision>]`: without a name, the project as it is now.
They see what is new before they start anything, start it in one step, and
answer one question. It looks the same every time, whatever the software is.

## When

| The moment | The version | The work meanwhile |
| --- | --- | --- |
| a prototype is ready | its own branch | waits for them: only they can say what comes next |
| a vision's first whole works, then every three or four merges | the default branch | goes on |
| an effort's visible part first works, or what they asked to change in it does | its branch | goes on |
| they ask | the one they name, else the default branch | goes on |

3D work and a mockup get their fresh look before their first showing, another new screen its reading (`[[skills/effort/fresh-look]]`).
What nobody can see or feel, a refactor or a safer build, is not shown. A new showing
takes the place of one they have not answered; never ask about the same one twice.

## 1. Get the latest

```
git fetch
node .aep/scripts/aep.mjs page version [<name>]
```

`prototype/<slug>` is a prototype, also where an effort has its name. It says which commit is the latest, where to run it, how it was started last time, and what
landed that they have not seen. Where the main checkout holds other work, `--copy` makes the one
copy AEP keeps, moves it on each time, and removes it with what it built a day after it was last
asked for. It stays while something runs from it, so end what you started. Where files are in its
way, look at them; `--clear` removes what only running it left. Never make one yourself, and never keep an older version. Build and start that commit, in exactly the way you will
tell them to: a command that worked on your last build proves nothing about theirs. Where it does not
start, that is the work now, not something to show.

## 2. Take its pictures

From that version running, never a mock-up, a drawing or an older build:

| It is | Show |
| --- | --- |
| an app, a site | the screens that are new, at the size people use, with real-looking content; where a screen changed, the one before beside it |
| a game | the moment in play that is new, not a menu |
| a command, a library, a language | what they would type, and what it prints |
| a server, a pipeline | one real thing sent in, and what comes out |
| speed, or quality | the numbers, before and now |

One to four, cut to what is new. Drive it with what the project has for that
(`[[skills/vision/iteration]]`), with no window where they work. Look at each before they do:
one that is empty, broken or half loaded shows a fault to fix first, and none may hold
a secret or a real person's data. Keep them in `.aep/scratch/`, a prototype's beside its
record.

## 3. Show it

```
node .aep/scripts/aep.mjs page version combat --input - <<'JSON'
{ "new": [{ "name": "Heavier hits", "does": "A hit now stops both fighters for a moment.",
            "before": ".aep/scratch/combat/before.png", "picture": ".aep/scratch/combat/now.png" },
          { "name": "A log of each fight", "does": "Every blow is written down.",
            "prints": "12:04 Ada hits the wolf for 7" }],
  "start": "`npm start`, then press New fight", "faked": "The wolf never runs away.",
  "question": "Does a hit feel heavy enough?" }
JSON
```

Each of `new` is something they can do or see now that they could not, in their words, with a
`picture` or what it `prints`. The page adds the version, what landed since they last saw it, and
whether the work waits for them. Leave out `question` for the usual one; `faked` is what only
looks real. No list of files, tests or commits.

Show the page where your runtime can (`[[skills/effort/runtimes]]`), by its path and
unread. Where that is refused, `--html` prints a page without its pictures, and the
pictures apart, for your message under it. Else copy the Markdown line by line. In a Claude project,
attach the pictures as files too: its own conversation shows them. Then stop for a prototype, and
go on with the work for anything else.

## 4. What they say

Write it down in their own words before you act on it, where the work will read it:

- **A prototype**: under its `# What they said`, then `[[skills/prototype]]`.
- **An effort**: in its spec, as a check or a decision. A wish past its outcome is an effort
  of its own.
- **A vision**: in its file, its map and the threads it touches (`[[skills/vision/running]]`).
- **Taste that holds from now on**: in their settings, per `[[skills/learn]]`.

Say in a line what changes because of it. When that is built, it is part of what you show next.
