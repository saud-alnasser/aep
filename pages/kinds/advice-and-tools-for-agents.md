---
when: a model reads it or calls it: a prompt, a skill, a rule, an agent file, an MCP server, a product with a model inside
checked: 2026-12-28
---
# Advice and tools for agents

- **Way:** watch it run, with and without it.
- **How sure:** measured, on few tasks and older models. Try again with each new model.

## First

- The test, before the advice: a few real jobs where an agent went wrong without it. No such job, no advice.
- Run them without it several times. If they go well, stop here.

## How it fails

- It reads well and changes nothing. Only the comparison shows it, and one good run proves nothing: the same prompt gives another answer the next time.
- It is long. In one benchmark, skills of a short or middling length helped much more than the few exhaustive ones, which hardly helped.
- An agent wrote it for itself, unchecked, and it made results worse.
- It is right and never opened. Say where it is in what is always in view, and name the moment, not the topic.
- It fits the test jobs only. Keep some back that its writer never sees, and never change the advice and its test jobs in one change.
- It tells how to think. Say what must be true at the end, and leave the road open: the next model finds a better one.
- A tool answers with ten thousand lines, or with "error". Its answer is what the agent reads next: short, with what to do now.
- Text from outside is followed as an order. Strangers' text, a secret and a way to send never meet in one agent.

## Look at it

What it stops the agent from doing, and what it costs in words on every run.

## Try it in seconds

One case in a fresh agent that knows nothing else, on the smallest model that will really use it.

## Sources

- [Tests before the skill](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- [Tools that agents use well, and test jobs kept back](https://www.anthropic.com/engineering/writing-tools-for-agents)
- [A skill that was never opened in half of the cases](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals)
- [Three things that must not meet](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/)
- [Short, exhaustive and self-written advice compared](https://arxiv.org/abs/2602.12670)
