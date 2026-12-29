---
when: machines, cloud accounts, networks, deployments or their set-up change: Terraform, Kubernetes, Docker, a CI workflow, DNS, a server someone runs
checked: 2026-12-28
---
# Servers and their set-up

- **Way:** watch it run.
- **How sure:** widely shared.

## First

- The list of what would change, made by the tool, never the change itself. Read every removal and every "replace": replace means delete.
- Where is the list of what exists kept, and is it the right one? An empty or old one makes the tool build everything twice, or remove what runs.
- The way back, tried once before it is needed. A backup counts when it was restored.

## How it fails

- It destroys what it should not. An agent with an old list of what exists ran "destroy" on a live system, and its automatic backups went with it. Switch on the protection against deletion, and keep a backup that the tool cannot reach.
- It is tried on the real one, since there is no copy. Then the smallest step first, each one watched.
- A change by hand is undone by the next run, or the next run fails on it.
- A key stands in the set-up, in its log or in its list of what exists.
- Everything restarts at once. One, then a few, then all, with a look between.
- It is up, and nobody can reach it. Ask it from outside, as a user would.
- The bill: something left running, or one that grows by itself.

**Whatever reaches a live system waits for the person,** with the list in view. An agent prepares it.

## Look at it

Every removal. What it costs each month. Then the service's own numbers, before and after.

## Try it in seconds

The tool's own check and its plan, without applying. A local copy in containers. A script on a machine that is thrown away.

## Sources

- [An agent, one command, and a live system gone](https://aishippingblog.com/p/how-i-dropped-our-production-database)
- [Terraform: "replace" destroys first](https://developer.hashicorp.com/terraform/cli/commands/plan)
- [Terraform: keys in the list of what exists](https://developer.hashicorp.com/terraform/language/state/sensitive-data)
- [A small part first, compared with the rest](https://sre.google/workbook/canarying-releases/)
