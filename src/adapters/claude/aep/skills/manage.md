---
use-when: "a repository already on AEP needs upgrading to the running release, an explanation of AEP, its stale files cleaned, its run costs measured, or runtime memory folded into AEP"
---

# /aep:manage: everything after install

For a repository with no `.aep/`, use `[[skills/install]]` instead. `<aep>`
below is the folder holding AEP's own files, found as that skill describes.

## Upgrade

When the plugin or a session notice says the repository declares an older
release, or the human asks whether everything is up to date:
`[[skills/manage/upgrade]]`. It replaces AEP's files, then `aep upgrade` lists
everything else that still has an older release's shape, whichever upgrade left
it: the repository's pages, open pull requests and issues, and the human's own
files. The human says which to update, once, and you update those; told of a
release by a message, you ask nothing on the way.

To bring a repository to this release as if it had started on it, its pages
rewritten from the code and its finished efforts in this format:
`[[skills/manage/fresh]]`.

From 4.x, which has no `aep open`, follow `[[skills/manage/upgrade-4]]`. A 1.x,
2.x or 3.x layout (protocol files, `policies/` or `decisions/` under
`.claude/`) upgrades to 4.x first: check out AEP 4.15.0 from its history (the
last commit before 5.0.0) and run that release's `/aep:update`, which converts
what 4.x has a home for. Never `--update` a 1.x layout straight to 5; it would
orphan its decisions.

## What AEP is (help)

Answer from `protocol.md`: the rules, who decides what, and the loop. Point the
human at `/aep:vision` for anything bigger than one pull request and
`/aep:effort` for one change.

## Audit

When the human asks what their setup still needs, or rules, permissions and
instructions have piled up: `[[skills/manage/audit]]`. Offer it after an upgrade
to 5.6, which also asks for a `gate:`.

## Prune

When `.aep/` has drifted: run `aep check`, then fix what it reports. Look for
contexts and references the source contradicts, references whose version no
longer matches, rules nobody follows or that restate the protocol, visions marked
active with every effort closed, and effort scratch left behind. Correct or
delete each, in one commit, and list what went.

## Measure

```
node .aep/scripts/aep.mjs usage [--since <date>] [--session <id>]
```

Where work feels slow, `aep usage --hours [<effort>] --since 7d` says where the hours
of its threads went (the model, tests, waiting, AEP itself) and which is the
bottleneck. Show it before you propose a cure.

Without `--hours` it reports weighted tokens, active time and sub-agents per session from Claude
Code's transcripts. Use it to compare releases, to find which efforts cost the
most, and to decide what AEP should stop doing. Weights: input 1, cache write
1.25, cache read 0.1, output 5.

## Import memory

When the human asks, fold runtime memory files (for Claude Code,
`~/.claude/projects/*/memory/*.md`) and global instructions files (such as
`~/.claude/CLAUDE.md`) into AEP's homes (`[[skills/learn/home]]`): standing
preferences into the settings file they reach, the model agents run on into the
roster, tool and machine facts into `~/.aep/references/`, project decisions into
the repository's rules, contexts or visions. Show the plan first; move nothing
the human did not agree to; leave the originals for the human to delete. An
upgrade names the lines of a global file that may repeat AEP.
