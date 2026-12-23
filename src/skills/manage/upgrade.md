---
use-when: "a repository on AEP 5 declares an older release, or the human asks whether everything is up to date: what to replace, what to show them, and how to update what they approve"
---

# Upgrade: the release, then everything an older one left

An effort like any other (`[[skills/effort]]`), in its surface. `<aep>` is where
`[[skills/install]]` says. AEP's files are replaced and
the repository's pages under `.aep/` brought to this release without asking. The rest changes only on the human's word.

**Told that a release is out**, wait for a pause between efforts, then go through this without
stopping: step 3's list goes in the report, less what the last upgrade's spec has as declined.

## 1. Replace AEP's files

```
node <aep>/scripts/install.mjs --into <surface> --update
```

It keeps the repository's files.

Open efforts carry on. Once this merged, tell each one's thread to merge the base at its next
pause and read `protocol.md` again; `aep land` does it at the latest.

## 2. List what is left

```
node .aep/scripts/aep.mjs upgrade --from <aep>
```

It only finds:

| Where | What it looks for |
| --- | --- |
| the repository | `AGENTS.md` and `CLAUDE.md`, settings in the old rules, no `gate:` or product page, the pull request template; each page under `.aep/` with an older shape, or that names what is gone; open efforts with no `title:` |
| the forge | open pull requests and issues AEP wrote, with an older AEP section or in an older style; missing labels |
| the human's machine | `~/.aep/profile.md`, the model roster, preferences about one project, global instructions files with an old name, or that do not lead to AEP; Claude Code settings that hold an agent back |

Add what no script can judge:

- the changelog's upgrade notes for each release in between;
- under "worth a look", each page whose code moved on: reread it, and list what
  is wrong. For a global file's lines that may repeat AEP, propose a diff only
  where they say nothing more;
- heartbeat timers whose title or message is not what `aep catchup <name>
  --timer` prints, and threads without the name `aep status` gives;
- the folders outside the checkout `aep status` names, for `outside:`;
- which tests run when (`[[skills/effort/tests]]`).

## 3. Ask once

Show the list, numbered, in the report's shape
(`[[skills/write/reports]]`, Needs you): what is old, what it becomes, and which
you recommend. Show a new product page or roster in full, and each change to
words outside `.aep/` (an `AGENTS.md`, a body, a global file) as
a `diff` block, old to new; the list prints it for entrypoints and global files.
A project needs `AGENTS.md` alone, so the same diff moves a `CLAUDE.md`'s words
there and removes it. To change more, draft the whole text in
`.aep/scratch/upgrade/<name>` (`home/` for `~/`) and run the list again: it
shows your draft.
They answer "all" or with numbers.

## 4. Update

Each item says how. In this order:

1. **The repository's files**, in the upgrade's one pull request. Settings with `aep settings --move --apply`; `AGENTS.md` with
   the `--apply` line the list printed. **Each page under `.aep/`** the list names
   is written again from its template and read against the source: every
   requirement, reason and fact stays; its form and AEP's names change, and what AEP
   now does itself goes. Search the code for a heading before you rename it. A rule this release contradicts is the human's. The pull request says what each became.
2. **Open efforts**, each in its own surface: `title:` in its spec, then its
   thread gets the name `aep status` prints (`[[skills/effort/runtimes]]`).
   Where another thread works there, send it the line instead of editing.
3. **The forge.** `aep bodies --apply <numbers>` for the AEP section. For the style, rewrite the part for people from
   `[[templates/pull-request.template]]` or `[[templates/issue.template]]`,
   keeping every fact, link and what others added. Never a
   pull request or issue AEP did not write.
4. **The human's machine**, last. Those files are shared, and an older release
   reads them differently, so `aep settings --move --home --apply` waits until
   every repository they work in runs 5.7, and a new roster shape until all run
   5.4.2. A global file: the `--apply` line the list printed, only where they
   accepted its diff. Where the text changed since, it refuses: show it again.

## 5. Check and land

Run `aep upgrade` again: what was declined still is there, and goes in the spec. `aep check`, then land
it. Report what was updated, declined and waits, and offer the audit
(`[[skills/manage/audit]]`).
