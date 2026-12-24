---
use-when: "reading or changing a setting or a standing preference, at home, for a project or for one person in it, or what AEP keeps in ~/.aep/"
---

# Settings: one file, three places

A setting or a preference lives in a file of the same name and shape wherever it
holds. They are read in this order, the later one winning:

| File | Whose | Committed |
| --- | --- | --- |
| `~/.aep/settings.md` | the human's, in every project | never; it is outside every repository |
| `.aep/settings.md` | the team's, in this project | yes |
| `.aep/settings.local.md` | the human's, in this project | never; `.aep/.gitignore` covers `*.local.md` |

Values go on top, as frontmatter, and preferences below, one line each with the
date, in the human's words:

```markdown
---
trim-after: 2
---

# Settings

- 2026-03-02: Ask before touching the billing code, I am mid-review there.
```

`aep settings` prints every value in force and the file it came from. The local
file sits in the main checkout alone, and every worktree reads it there; write it
only where that checkout's `.aep/.gitignore` covers it, as any from 5.7 on does. The
session hook shows the preferences; read the files yourself in a runtime without
hooks. A rule longer than a line goes in `rules/`, whose files hold no values.

## What each may set

| Setting | Where |
| --- | --- |
| `tracker`, `base`, `setup`, `gate`, `stack`, `outside`, `long-paths` | `.aep/settings.md` alone: the team's, since they decide what may land and where |
| `runtime-setup`, `disk-floor`, `disk-warn`, `builder-worktrees`, `trim-after`, `output-warn`, `pages` | any of the three |
| `heartbeat`, `vision-threads`: how often a vision wakes, how many threads it runs at once | the person's: `settings.local.md`, or the home |
| `model`, the default tier | a project's two files; a spec's own wins |
| `cap: { level: … }` | any: `~/.aep/settings.md` sets it either way; a project's files and a vision only lower it, and the lowest wins |
| `default:`, `models:` | `~/.aep/settings.md` alone: the model roster (`[[skills/learn/roster]]`) |

Anything else a file says is ignored, and `aep check` and `aep status` name it: a
`gate:` outside the team's file, a cap above the human's, a grant, a misspelt
name. `merge:` and `allow:` are given in a spec or a vision, never here. The project's own instructions (its
`AGENTS.md`, `rules/`) outrank every preference.

## The AEP home

`~/.aep/`, or the folder `AEP_HOME` names. Nothing in it goes into a pull request
or an issue: the fold strips it (`[[templates/pull-request.template]]`).

| Path | Holds | Written by |
| --- | --- | --- |
| `settings.md` | the file above | an agent, when the human states something; they confirm the roster |
| `references/<tool>.md`, `references/machine.md` | how a tool or this machine behaves, anywhere | an agent (`[[skills/learn]]`) |
| `reports.json` | their answer to public reports of AEP's own faults, for every project; a line in `settings.md` that says where an `AEP fault` goes wins, and nothing is posted | `aep later yes` or `no reports` |
| `words.md` | only once the human keeps a word: date, term, meaning, source | `aep word` |
| `cache/` | which providers answered this session | `aep route`; delete it freely |

## Older names

Until 6.0, `~/.aep/profile.md`, and settings in `rules/version-control.md` and
`rules/agents.md`, are read: the first only while there is no `~/.aep/settings.md`, so
write to the one that is there and never start the other beside it. The command
`aep settings --move` moves a project's, and with `--home` the human's; both
show the move until `--apply`.

## The runtime's own memory

Do not write there: no other runtime or agent sees it. Where it, or a global
instructions file, already holds such lines, `/aep:manage` folds them in.
