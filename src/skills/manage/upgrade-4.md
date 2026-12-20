---
use-when: "upgrading a repository from AEP 4.x to 5"
---

# Upgrading from 4.x

AEP 5 removes most of what 4.x shipped. The installer does the mechanical part;
you reconcile the repository's own files.

## What the installer does

- Removes 4.x's `policies/`, its retired skills, agents, templates and scripts,
  and the per-clone `position/` directory.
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
2. **Re-read the rules** for 4.x process the repository adopted: lanes, ticket
   shapes, review rounds, the controlled register. Keep what is genuinely this
   repository's standard; drop what was AEP 4's ceremony. `rules/` may tighten
   the protocol, so a team that wants two review rounds keeps a rule saying so.
3. **Open efforts**: a 4.x effort mid-run is finished under 5 by turning its
   unfinished acceptance criteria into `# Checks` in its spec and running
   `/aep:effort` on it. Closed efforts need nothing.
4. **References**: for each one left, add `version:` and `source:` where you can
   verify them; delete generic tool notes that are not specific to this
   repository, or move them to `~/.aep/references/` where they help every
   project.
5. **Runtime memory**: offer the human the memory import in
   `[[skills/manage]]`.
6. `aep check`, then commit the upgrade as one change.
