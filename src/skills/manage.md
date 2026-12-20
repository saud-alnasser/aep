---
use-when: "a repository already on AEP needs upgrading to the running release, an explanation of AEP, its stale files cleaned, its run costs measured, or runtime memory folded into AEP"
---

# /aep:manage: everything after install

For a repository with no `.aep/`, use `[[skills/install]]` instead. `<aep>`
below is the `src/` folder of AEP's repository, found as that skill describes.

## Upgrade

When the plugin or a session notice says the repository declares an older
release, upgrade it as one effort (`[[skills/effort]]`), installing into its
surface:

```
node <aep>/scripts/install.mjs --into <surface> --update
```

It replaces AEP's files and never touches the repository's, save `CLAUDE.md`:
written as the one line `@AGENTS.md` where missing or only a pointer. Where it
says one with text of its own lacks the import, ask the human, and on a yes add
`--claude-md`. Then it sweeps the
worktrees finished efforts left and any drive letter into the project, and on
Windows sets `core.longpaths`, printing what it did. Then read the
changelog's upgrade notes for every release in between, apply what they ask of
the repository's own files, run `aep check`, and land it. From 5.5, declare
under `outside:` each folder the project's builds write outside the checkout,
with its owner and cleanup; `aep status` names the ones it finds. A note that asks for
a file only the human can vouch for, such as 5.4's `.aep/product.md`, is
drafted, shown, and written only on their yes. Where the human asked
for it merged, its spec says `merge: auto`, the grant the guard reads.

**Settings in one file.** From 5.7 they live in `.aep/settings.md`
(`[[skills/learn/home]]`). Show the human `aep settings --move`; on their yes add
`--apply` in the upgrade's surface. Their `profile.md` is shared, so `--move
--home --apply` waits until every repository they work in runs 5.7. Then offer
to move each preference that names one project to its `settings.local.md`.

The upgrade leaves every open effort as it is: its spec, branch and worktree
carry on, and `aep open <effort>` re-enters it; its worktree keeps the old
`.aep/` until the upgrade is merged into its branch, as `aep land` does. Upgrading to 5.4 asks two more
things of the human, and is not finished until both are settled:

- **The model roster.** Where the human's settings have none, propose one
  (`[[skills/learn/models]]`): providers, models, which are reachable now, and
  for each its `provider:`, `tier:`, the tiers it `fills:` (all four filled),
  roles, levels, `when:` hints (with the sources behind them), `only-when:`
  gates and `fallback:`; and the `default:` block (model, floor, cap). Where
  they hold an older shape (a flat `effort-cap:`, `level-cap:`,
  `floor:` or `default:`, `default: true`, `use: rare`, `good-for:`, a `tier:`
  list, an entry without `provider:`, or a tier left unfilled), propose the
  same entries in the shape `[[skills/learn/roster]]` shows. Write it only once
  they confirm or edit it, and only once every repository they work in runs
  5.4.2 or later: the file is shared, and an older release misreads it.
- **Open issue and pull request bodies.** `aep bodies` shows, as a dry run,
  the `AEP` fold it would add or rewrite at the end of each body AEP created,
  and touches nothing a person or another tool wrote. Show the human the dry
  run, then `aep bodies --apply` (or only the numbers they approve). Ask
  separately whether they also want AEP's bodies rewritten in the new style
  for people (`[[templates/pull-request.template]]`); rewrite only those they
  approve, showing each before and after.

AEP's own repository ships a release to every other one as its `AGENTS.md`
says: merge, update the plugin, restart. From
4.x, which has no `aep open`, install into the repository itself, follow
`[[skills/manage/upgrade-4]]`, and commit the upgrade as one change.

A 1.x, 2.x or 3.x layout (protocol files, `policies/` or `decisions/` under
`.claude/`) upgrades to 4.x first: check out AEP 4.15.0 from its history (the
last commit before 5.0.0) and run that release's `/aep:update`, which converts
what 4.x has a home for. Then upgrade from 4.x as above. Never `--update` a 1.x
layout straight to 5; it would orphan its decisions.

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

Reports weighted tokens, active time and sub-agents per session from Claude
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
upgrade names the parts of a global file AEP already carries.
