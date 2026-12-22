---
use-when: "a repository on AEP 5 declares an older release, or the human asks whether everything is up to date: what to replace, what to show them, and how to update what they approve"
---

# Upgrade: the release, then everything an older one left

One effort (`[[skills/effort]]`), in its surface. `<aep>` is where
`[[skills/install]]` says. AEP's own files are replaced without asking.
The rest is the repository's or the human's: listed once,
and changed only on their word.

## 1. Replace AEP's files

```
node <aep>/scripts/install.mjs --into <surface> --update
```

It never touches the repository's own files. It sweeps the worktrees
finished efforts left, and prints what it did.

Open efforts carry on. Each worktree keeps the old `.aep/` until `aep land`
merges the upgrade into its branch.

## 2. List what is left

```
node .aep/scripts/aep.mjs upgrade --from <aep>
```

It changes nothing, and finds what any earlier upgrade left:

| Where | What it looks for |
| --- | --- |
| the repository | files in a retired folder; `AGENTS.md` and `CLAUDE.md`, settings in the old rules, no `gate:` or product page, the pull request template; each context, rule, reference and active vision that names a file, command or page that is gone; open efforts with no `title:` |
| the forge | open pull requests and issues AEP wrote, with an older AEP section or in an older style; missing labels |
| the human's machine | `~/.aep/profile.md`, the model roster, preferences about one project, global instructions files with an old name, or that do not lead to AEP; Claude Code settings that hold an agent back |

Then add what a script cannot judge:

- the changelog's upgrade notes for each release in between;
- under "worth a look", each page whose code moved on: reread it, and list what
  is wrong. For a global file's lines that may repeat AEP, propose a diff only
  where they say nothing more;
- heartbeat timers whose title or message is not what `aep catchup <name>
  --timer` prints, and threads without the name `aep status` gives;
- the folders outside the checkout that `aep status` names, for `outside:`.

## 3. Ask once

Show the human the list, numbered, in the report's shape
(`[[skills/write/reports]]`, Needs you): what is old, what it becomes, and which
you recommend. Show a new product page or roster in full, and each change to
words that are not AEP's own (an `AGENTS.md`, a page, a body, a global file) as
a `diff` block, old to new; the list prints it for entrypoints and global files.
A project needs `AGENTS.md` alone, so the same diff moves a `CLAUDE.md`'s words
there and removes it. To change more, draft the whole text in
`.aep/scratch/upgrade/<name>` (`home/` for `~/`) and run the list again: it
shows your draft.
They answer "all" or with numbers. Told not to ask, update the repository's own
pages in the pull request, and leave the rest listed.

## 4. Update what they approved

Each item says how. In this order:

1. **The repository's files**, in the upgrade's one pull request. Settings with `aep settings --move --apply`; `AGENTS.md` with
   the `--apply` line the list printed; pages by rewriting only the lines that are
   wrong, read against the source.
2. **Open efforts**, each in its own surface: `title:` in its spec, then its
   thread gets the name `aep status` prints (`[[skills/effort/runtimes]]`).
   Where another thread works there, send it the line instead of editing.
3. **The forge.** `aep bodies --apply <numbers>` for the AEP section. For the style, rewrite the part for people from
   `[[templates/pull-request.template]]` or `[[templates/issue.template]]`,
   keeping every fact and link, and what others added as they wrote it. Never a
   pull request or issue AEP did not write.
4. **The human's machine**, last. Those files are shared, and an older release
   reads them differently, so `aep settings --move --home --apply` waits until
   every repository they work in runs 5.7, and a new roster shape until all run
   5.4.2. A global file: the `--apply` line the list printed, only where they
   accepted its diff. Where the text changed since, it refuses: show it again.

## 5. Check and land

Run `aep upgrade` again: what was approved is gone, and what was declined still is
there for the next upgrade. Then `aep check`, and land it
(`merge: auto` in its spec where the human asked for it merged). Report what
was updated, what was declined, and what waits, then offer the audit
(`[[skills/manage/audit]]`).

AEP's own repository ships a release to every other one as its `AGENTS.md`
says: merge, update the plugin, restart.
