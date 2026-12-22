---
use-when: "writing or repairing a project's drive page, the recipe agents follow to run the real app and capture evidence"
---

# Template: drive page

Copy to `.aep/skills/effort/drive.md`. It is the repository's, read cold by an
agent mid-task that has never seen the app, so every command is real and
nothing is a placeholder. Fill it from what the repository shows, and run it
end to end once before anyone trusts it.

```markdown
---
use-when: "verifying an effort in the running app: launching it, driving a feature, capturing evidence"
paths: ["src/**"]        # git globs from the repository root: what this page covers
verified:                # left empty until driven; aep check then prints the value to set
---

# Driving <app>

## Launch
The one command that brings the app up for checking, from an empty data
directory (migrations, seed data), and the sign that it is ready to use, not
just answering. The argument that gives a run its own port, data and account, so
several agents drive at once, and how many this app takes; or why only one.

## Doctor
One read-only check that this instance is worth driving: up, the right build,
our port, valid auth. Run it first, and again after anything surprising.

## Drive
How an agent works the app the way a user does: the interface this project
prefers (its command line, an MCP server, a browser, the game's own script
mode), headless unless a person watches, and real handles from this repository
(labels, routes, prompts, commands), never coordinates. Where only the mouse and
keys reach it, every control and what it does (a drag, a scroll step, a key),
so nobody learns them from screenshots. Which paths a script
already covers, so an agent drives only the rest.

## Evidence
What proves a feature works, and where it goes: the action and the state it
left, side effects, screenshots or transcripts, under the effort's `evidence/`.

## Cleanup
How to stop what this run started, by what it started, never by process name.
Cleanup keeps the evidence.

## Features
| Feature | Reach it | Drive it | Proof |
| --- | --- | --- | --- |
| <what a user does> | <entry points> | <the commands> | <the end state that shows it worked> |
```

A feature that cannot be reached says why (a login, an entitlement, an OS).
Never weaken a journey to make it pass; the failure and its reason go in the
row.
