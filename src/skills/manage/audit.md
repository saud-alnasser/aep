---
use-when: "instructions, rules or permissions have piled up in a repository or a person's settings, and the human wants to know what can go and what a tool should enforce instead"
---

# Audit: what the setup still carries

A setup collects advice written for weaker models and for mistakes nobody makes
any more. Every line of it is read in every session, and a line that no longer
helps makes the ones that do easier to miss. Read it all, put what you find in
one table, and change only what the human agrees to.

## 1. What is loaded

List what an agent here reads before it starts: `AGENTS.md` and the runtime's
own entrypoint, the human's global instructions, the three settings files
(`[[skills/learn/home]]`), `.aep/rules/`, `.aep/contexts/`, and the repository's
own skills and hooks. Say how long each is. `aep check` names an entrypoint over 200 lines and rules that
shout. Claude Code adds two views of its own: `/context` for what each part
costs, and `/doctor prompt-audit` for instructions written for older models.

## 2. What can go

Ask two questions of each line. Would the agent find this by reading the code?
Then it goes. Would it know to look? Then a pointer is enough. Also let go of:

- tours of the folders, and summaries of what the code does;
- steps for something the model does well unasked, and "think hard", "be
  thorough", "keep going";
- a workaround for a tool or a model version nobody runs now;
- capitals and repetition: say it once, with the reason, since a rule whose
  reason is known is followed in the cases it did not foresee.

## 3. Who should hold what stays

A rule in prose is asked for; the same rule in a tool is kept. Sort each one
that remains:

| If breaking it | Then it lives in |
| --- | --- |
| shows up when a command runs | `gate:` in `settings.md`, and CI |
| cannot be taken back, even once | a deny rule or a hook (`[[skills/repo]]`, guardrails) |
| has to be caught whoever wrote the change | a required check on the default branch, its files owned in CODEOWNERS |
| is a matter of judgement | one line in `rules/`, with why |

Once the tool holds it, delete the prose. Where `gate:` is empty, propose one:
the command CI runs, timed here first, under nine minutes.

## 4. Permissions

In Claude Code, look at `.claude/settings.json` and `.claude/settings.local.json`:

- **Broad allow rules** skip every later check, in auto mode too. Propose
  dropping any that allow an interpreter or a whole tool (`Bash(node *)`,
  `Bash(python *)`, `Bash(*)`), and stale ones for commands nobody runs.
- **Auto mode** judges each action and needs few allow rules. What it should
  trust here (the organisation, its hosts, its buckets) goes under `autoMode` in
  the human's own `~/.claude/settings.json`, each list keeping `"$defaults"`;
  a repository cannot set it.
- **The sandbox** limits what a shell command can write, on macOS, Linux and
  WSL2. Native Windows has none, so deny rules and the guard carry it there.

The human changes their own settings; show the lines to paste.

## Report

What was read and how long it was, what went, what moved and into which tool,
what stayed and why, and the lines the human still has to paste.
