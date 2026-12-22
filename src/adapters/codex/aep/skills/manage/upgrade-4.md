---
use-when: "upgrading a repository from AEP 4.x to 5"
---

# Upgrading from 4.x

AEP 5 removes most of what 4.x shipped. The installer does the mechanical part;
you reconcile the repository's own files.

## What the installer does

- Removes 4.x's `policies/`, its retired skills, agents, templates and scripts,
  and its own marker in `position/`.
- Moves whatever else stands in those folders, whole, into this release's:
  `policies/` and `modes/` to `rules/`, what has a `version:` and `source:` to
  `references/`, the rest to `contexts/`. The main checkout's `position/`, which
  git never had, is copied; its originals go when the effort has merged.
- Installs 5's files.
- Removes `references/*.md` files that are byte-identical to a 4.x seed: they
  were never filled in, so they hold nothing. It lists them.
- Keeps every other file the repository owns, and old efforts stay valid
  history: their tickets, plans and logs are left as they are.
- Reports every link in the repository's files that points into a retired path,
  with its successor.

## What you do

1. **Rewrite the reported links** in rules, contexts and references to their
   successors (`policies/execution` becomes `protocol`, `skills/tdd` becomes
   `skills/effort/verify`, and so on, as the report says). A rule that only
   restated a 4.x policy can usually go.
2. **Fit what was moved.** Each such page says so on top, and `aep check` warns
   until that line is gone. Write it from its template: what it says and why stays,
   checked against the code. Move it where it belongs better: a standard to
   `rules/`, a tool to `references/`, what the product is or looks like to
   `product.md`, one effort's work to its `notes/`. Read what git never had before
   committing it: what is private stays out. Once the effort has merged, `aep close` removes each
   original whose every line is in its page and names the rest: remove one by hand where its
   words went to another page.
3. **Bring every rule, context and reference** to this release, also those nothing
   flags. Its intent stays: each requirement, its reason, each exception. Its form
   becomes the template's, and its words this release's. What was AEP 4's own
   process (lanes, ticket shapes, the controlled register) goes. `rules/` may
   tighten the protocol, so a team that wants two review rounds keeps a rule saying so.
4. **Open efforts**: a 4.x effort mid-run is finished under 5 by turning its
   unfinished acceptance criteria into `# Checks` in its spec and running
   `/aep:effort` on it. Closed efforts need nothing.
5. **References**: for each one left, add `version:` and `source:` where you can
   verify them; delete generic tool notes that are not specific to this
   repository, or move them to `~/.aep/references/` where they help every
   project.
6. **Runtime memory**: offer the human the memory import in
   `[[skills/manage]]`.
7. `aep check`, then commit the upgrade as one change.
