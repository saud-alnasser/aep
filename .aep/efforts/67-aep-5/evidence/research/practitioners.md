# How effective practitioners run coding agents (late 2025 to Dec 2026)

Research date: 2026-12-06. Scope: primary sources from practitioners and vendors on running coding agents (Claude Code / Opus especially) for best results per unit of time and tokens. Feeds the AEP redesign.

Conventions:
- Each claim carries URL, date, and a short quote where one was obtained.
- **[unverified]** = the claim came only from a secondary source, a snippet, or a self-reported vendor number I could not check against the primary page.
- **[vendor]** = measured by the party selling the approach.
- Dates are publication dates of the source, not of the events.

---

## 0. The headline picture (one paragraph)

Between late 2025 and late 2026 the field moved from **ceremony to verification**. The 2025 consensus (research, plan, implement; aggressive context management; many specialised sub-agents; long rules files; emphasis words) was largely a set of workarounds for weaker models. By mid-to-late 2026 the Claude Code team's own documentation lists most of those habits under "What you can stop doing", and its lead says plan mode "was useful, and is no longer useful". What survived, and is now near-universal: **front-load intent (interview the human), give the agent a check it can run, use a fresh-context reviewer, keep always-loaded instructions short, put hard rules in hooks, isolate parallel work in separate checkouts, and capture recurring lessons where the agent will find them**. Spec-driven development survives in a lighter form (a spec as a goal and definition of done, not a prescription), and multi-agent systems survive in a narrow form (read-only helpers and fresh reviewers; writes stay single-threaded).

---

## 1. Spec-driven development (SDD)

### What the critics found

- **Birgitta Böckeler (Thoughtworks), "Understanding Spec-Driven-Development: Kiro, spec-kit, and Tessl"**, martinfowler.com, 2025-10-15. https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html
  - Review burden: "To be honest, I'd rather review code than all these markdown files." / "spec-kit created a LOT of markdown files for me to review."
  - Size mismatch: on a small bug, Kiro's flow "was like using a sledgehammer to crack a nut."
  - Specs do not bind: "I frequently saw the agent ultimately not follow all the instructions."
  - Up-front design: "I'm very skeptical that lots of up-front spec design is a good idea."
  - Spec-as-source risk: "might end up with the downsides of both MDD and LLMs"; spec-kit is "still what I would call spec-first only, not spec-anchored over time."
- **Thoughtworks Technology Radar**, SDD placed in **Assess**, 2025-11-05. https://www.thoughtworks.com/radar/techniques/spec-driven-development — "the workflows remain elaborate and opinionated"; "some generate lengthy spec files that are hard to review"; "handcrafting detailed rules for AI ultimately doesn't scale." (The blip has since dropped off the current Radar.)
- **François Zaninotto (Marmelab), "Spec-Driven Development: The Waterfall Strikes Back"**, 2025-11-12. https://marmelab.com/blog/2025/11/12/spec-driven-development-waterfall-strikes-back.html — SDD "risks burying agility under layers of Markdown" (quote via search snippet, [unverified] wording).
- **Peter Steinberger, "Just Talk To It"**, ~2025-10-16. https://steipete.me/posts/just-talk-to-it — SDD is "the old way of thinking about building software"; he discusses first, writes a spec only for tricky features, and complains of people "generating these elaborated charades instead of getting sh*t done."
- **Claude Code team builds prototypes, not PRDs.** Boris Cherny on The Pragmatic Engineer, 2026-03-04: "There's just no way we could have shipped this if we started with static mocks and Figma or if we started with a PRD." https://newsletter.pragmaticengineer.com/p/building-claude-code-with-boris-cherny . Cat Wu (2025, via Peter Yang summary): "The source of truth is the code base." https://creatoreconomy.so/p/inside-claude-code-how-an-ai-native-actually-works-cat-wu [unverified quote wording]. Thariq (Claude Code team), 2026-07: "a codebase is a spec, and maybe it's the only copy of the spec that you have." https://simonwillison.net/2026/Jul/21/cat-and-thariq/

### What the defenders say, and what actually works

- **Marc Brooker (AWS), "Waterfall vs spec"**, 2026-04-09. https://brooker.co.za/blog/2026/04/09/waterfall-vs-spec — SDD is not waterfall because the spec is what you iterate: "It is extremely rare for a software project to know all of the requirements up-front." A spec is "an explicit statement of requirements and key design choices", kept apart from low-level implementation.
- **Sean Grove (then OpenAI), "Specifications Are the New Code"**, AI Engineer World's Fair, 2025-06/07. https://ai.engineer/talks/specifications-are-the-new-code — durable specs capture goals, constraints and success criteria; slide "Treat the specification as the durable source" [via talk page].
- **Dex Horthy (HumanLayer, now Factory), "Advanced Context Engineering for Coding Agents"**, 2025-08-29. https://www.humanlayer.com/blog/advanced-context-engineering — review the plan, not the code: "A bad line of code is… a bad line of code. But a bad line of a plan could lead to hundreds of bad lines of code." / "I can't read 2000 lines of golang daily. But I can read 200 lines of a well-written implementation plan."
- **Anthropic, "Harness design for long-running application development"** (Prithvi Rajasekaran), 2026-03-24. https://www.anthropic.com/engineering/harness-design-long-running-apps — the planner was deliberately kept **high-level** (product context, high-level technical design), because "the errors in the spec would cascade into the downstream implementation." This is the clearest primary evidence for **goals over prescriptions** at spec granularity.
- **Claude Code best practices** (official docs, current Dec 2026). https://code.claude.com/docs/en/best-practices — recommends an *interview-then-spec* flow: "Interview me until you could write the spec, then write it to SPEC.md." Then "start a fresh session to build from it, so the build begins with a clean context and a written definition of done." The same SPEC.md is what the reviewer checks against.
- **Matt Pocock's skills** (repo README, ~2026-04 inferred). https://raw.githubusercontent.com/mattpocock/skills/HEAD/README.md — the fix for "agents build the wrong thing" is a grilling session, "getting the agent to ask you detailed questions about what you're building", used "every time you want to make a change."
- **Plan mode is dead (for the Claude Code lead).** HN thread "Plan mode is dead", comment by bcherny, ~late Sep 2026 (page shows "70 days ago"). https://news.ycombinator.com/item?id=49850929 — "I broadly agree with the author's point: plan mode was useful, and is no longer useful." / "plan mode has always been a prompt" / "I realized that I wasn't using plan mode anymore because the model just got it." He adds "plan mode isn't going away." Compare his Jan 2026 posture (InfoQ, 2026-01-10): "A good plan is really important!" https://www.infoq.com/news/2026/01/claude-code-creator-workflow . A June 2026 shift to "auto mode for everything" is reported by secondary sources tied to Anthropic's "Reflecting on a year of Claude Code" video (2026-06-08) [unverified].
- **Armin Ronacher, "What is plan mode?"**, 2025-12-17. https://lucumr.pocoo.org/2025/12/17/what-is-plan-mode/ — plan mode is "just prompt reinforcement"; he prefers a plan as a file: "I feel like I'm more in control of that experience if I have a file on disk somewhere that I can see."
- **Karpathy**, X post 2026-01-26 (https://x.com/karpathy/status/2015883857489522876, quotes via secondary sources [unverified wording]): "Don't tell it what to do, give it success criteria and watch it go." / "Change your approach from imperative to declarative to get the agents looping longer and gain leverage." But also the failure mode that motivates up-front questions: models "don't manage their confusion, they don't seek clarifications, they don't surface inconsistencies" and "really like to overcomplicate code and APIs, they bloat abstractions."
- **Every / Kieran Klaassen, "Compound engineering gets an upgrade"**, 2026-05-29. https://every.to/p/compound-engineering-gets-an-upgrade — the attention moved to the ends: "Ideate and brainstorm are the new front of the process" and "the work phase has become boring—in the best way." Human polish is a step because "Sometimes everything technically works, but the product is still not good."

### Synthesis for SDD

- Right granularity: **intent, constraints, acceptance criteria, key design choices**. Not file-by-file steps. Anthropic's harness kept specs high-level on purpose; Brooker defines specs as requirements plus key choices; Böckeler and Thoughtworks show detailed multi-file spec suites become a review burden that agents still ignore.
- The spec's lasting value is twofold: a **definition of done** for the agent and a **review target** for a fresh reviewer (Claude Code docs; HumanLayer).
- Disagreement: HumanLayer/Every still put most human attention on plans (80/20 per Every's guide); the Claude Code team (2026) relies on interview plus verification and largely skips written plans for ordinary PRs.

---

## 2. Single agent vs multi-agent / sub-agents

### Evidence against parallel writers

- **Cognition, "Don't Build Multi-Agents"** (Walden Yan), 2025-06-12. https://cognition.ai/blog/dont-build-multi-agents — dispersed decisions and unshared context make sub-agents interpret sub-tasks inconsistently (Flappy Bird example).
- **Cognition, "Multi-Agents: What's Actually Working"** (Walden Yan), 2026-04-22. https://cognition.com/blog/multi-agents-working — "Our original observations still hold today for parallel-writer swarms." What works: "writes stay single-threaded and the additional agents contribute intelligence rather than actions." Sub-agents were "limited to 'readonly' subagents, like web search subagents and code search subagents." Reviewer: "this technique to work best when the coding and review agents do not share any context beforehand." Devin Review: ~2 bugs/PR, ~58% severe [vendor].
- **Anthropic, "How we built our multi-agent research system"**, 2025-06-13. https://www.anthropic.com/engineering/multi-agent-research-system — agents ~4x chat tokens, multi-agent ~15x; "token usage by itself explains 80% of the variance"; "most coding tasks involve fewer truly parallelizable tasks than research"; heavy shared-context/dependency tasks "are not a good fit for multi-agent systems today." Delegation brief: "Each subagent needs an objective, an output format, guidance on the tools and sources to use, and clear task boundaries."
- **Cursor, "Scaling long-running autonomous coding"** (Wilson Lin), 2026-01-14. https://cursor.com/blog/scaling-agents — flat peers with locks: "Twenty agents would slow down to the effective throughput of two or three." Without hierarchy "agents became risk-averse." An integrator role was removed: "Workers were already capable of handling conflicts themselves." "The harness and models matter, but the prompts matter more." Planner/worker/judge hierarchy with fresh restarts worked.
- **Claude Code docs, "Know what subagents cost"** (Dec 2026). https://code.claude.com/docs/en/best-practices — sub-agents pay off for parallel independent work, keeping long output out, a reviewer that hasn't seen the code, and reduced tool sets. Cost: "a fresh subagent first has to gather context your conversation already had, so it can end up *slower*." "You get parallelism or a fresh pair of eyes out of it, but not a smarter answer." Listed under "What you can stop doing": "Use subagents to protect your context window" and "Delegate to a subagent for a better answer."
- **Claude Code agent teams docs** (Dec 2026). https://code.claude.com/docs/en/agent-teams — "For sequential tasks, same-file edits, or work with many dependencies, a single session or subagents are more effective." "Start with 3-5 teammates." "Three focused teammates often outperform five scattered ones." "Start with research and review", tasks "that don't require writing code." "Two teammates editing the same file leads to overwrites." Token cost scales linearly with teammates.
- **Simon Willison, "Subagents"** chapter, Agentic Engineering Patterns, 2026. https://simonwillison.net/guides/agentic-engineering-patterns/subagents/ — "it can be tempting to go overboard breaking up tasks across dozens of different specialist subagents"; the root agent "is perfectly capable of debugging or reviewing its own output provided it has the tokens to spare."
- **Steinberger** (2025-10): avoid "stuff like RAG, subagents"; prefers separate windows he controls; prefers one agent orchestrating others over peers collaborating (latter via Pragmatic Engineer summary [unverified]).

### Evidence for (bounded) multi-agent

- **HumanLayer** (2025-08-29): "Subagents are about context control." Use them to "use a fresh context window to do finding/searching/summarizing."
- **Huntley, "Ralph"**, 2025-07-14. https://ghuntley.com/ralph/ — fan out many sub-agents for search, but only one for build/test to avoid bad back-pressure.
- **Anthropic, "Building a C compiler with a team of parallel Claudes"** (Nicholas Carlini), 2026-02-05. https://www.anthropic.com/engineering/building-c-compiler — 16 parallel agents, no orchestrator, shared repo, ~2,000 sessions, ~$20k, ~100k lines. Parallelism only worked when the work decomposed into many independent failing tests; on one giant task (Linux kernel) agents "kept hitting the same bug and overwriting each other" until a GCC oracle split the work.
- **Cognition 2026** and **Anthropic harness 2026**: the reviewer/evaluator separation is the most robust multi-agent pattern. Anthropic: "Separating the agent doing the work from the agent judging it proves to be a strong lever"; but "Claude is a poor QA agent" out of the box and needed prompt tuning.
- **Every compound engineering** runs 14 parallel reviewers and `/lfg` "spawns more than 50 agents" (guide, undated) [vendor, no measurement].

### Synthesis

Sub-agents help for **read-only fan-out (search, research), noisy output, fresh-eyes review, and genuinely independent parallel units with disjoint files and their own tests**. They hurt for **coupled implementation**: lost implicit decisions, merge overwrites, re-gathering context, and token multipliers (4x to 15x). The 2026 Claude Code docs explicitly drop "protect your context window" as a reason, because 1M windows and auto-compaction made it rare.

Disagreement: Every runs dozens of agents per feature; Cognition, Cursor, Willison and the Claude Code docs counsel few, focused agents. Nobody published a controlled comparison for coding.

---

## 3. Autonomy loops, verification, parallel sessions

### Verification is the single most-cited lever

- **Boris Cherny** (InfoQ, 2026-01-10): the most important tip is to "give Claude a way to verify its work through a feedback loop", which can "improve the quality of the final result by a factor of 2–3" [self-reported]. Claude tests every change in the browser via the Chrome extension.
- **Claude Code best practices** (Dec 2026): ask for *evidence*: "'All tests pass' on its own tells you very little." Use a Stop hook to enforce a check; `/code-review` "reviews the diff in a fresh subagent that never saw your conversation"; `/verify` "has Claude build and run the app and look at the result."
- **Anthropic, "Effective harnesses for long-running agents"** (Justin Young), 2025-11-26. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents — agents declared features done after unit tests or curl; browser automation "dramatically improved performance." JSON feature list where agents may only flip `passes`; "It is unacceptable to remove or edit tests"; progress file plus git log at session start; one feature per session.
- **Carlini** (2026-02-05): "the task verifier is nearly perfect, otherwise Claude will solve the wrong problem." Design the harness for the model: "The test harness should not print thousands of useless bytes"; a `--fast` sample mode because "Claude can't tell time"; log details to files.
- **Huntley** (2025-07-14): back-pressure from tests, types, linters; "the wheel has got to turn fast"; Claude "has the inherent bias to do minimal and placeholder implementations."
- **Willison**, "Red/green TDD", "First run the tests", "Agentic manual testing" chapters (2026). https://simonwillison.net/guides/agentic-engineering-patterns/
- **Thariq/Cat (Claude Code team)**, 2026-07: "we invest a lot into verification, CI/CD"; incident-causing PRs are added to an eval set. https://simonwillison.net/2026/Jul/21/cat-and-thariq/

### Loops and long runs

- **Ralph** (Huntley, 2025-07-14): "In its purest form, Ralph is a Bash loop." Specs folder, regenerated `fix_plan.md`, brief `AGENT.md` the loop updates; one item per loop; "deterministically bad in an undeterministic world." Best for greenfield.
- **Claude Code `/goal`** (docs, Dec 2026). https://code.claude.com/docs/en/goal — a session-scoped completion condition; after each turn a small fast model judges met / not met / impossible. "Completion is decided by a fresh model rather than the one doing the work." Good conditions have "One measurable end state", "A stated check", and constraints. Background sub-agent work defers evaluation. **Name clash: the developer's proposed top-level "goal" skill would collide with this built-in.**
- **Claude Code docs, "Let Claude run without you"**: five questions before going unattended: knows what done looks like; can check its own work; what it may touch; what stops it (`--max-turns`, `--max-budget-usd`); where the result goes and who signs off. "The parts that stay with you are starting it, deciding what 'done' means this time, and approving the merge at the end." Also: "Tell Claude to keep going, loop until done, don't be lazy" is now listed as obsolete; such lines "are more likely to cause over-work than fix a stall."
- **Anthropic harness** (2026-03-24): with Opus 4.6, sprint decomposition and per-sprint evaluation were removed; the builder "ran coherently for over two hours without it." Principle: "every component in a harness encodes an assumption about what the model can't do on its own." Solo run 20 min / $9 vs full harness 6 h / $200 with "immediately apparent" quality gain (Opus 4.5); Opus 4.6 DAW app ~3 h 50 min / $124.70.
- **Cursor long-running agents** (2026-02-12). https://cursor.com/blog/long-running-agents — agents "propose a plan and wait for approval instead of immediately jumping into execution"; runs of 25-52 h; "substantially larger PRs with merge rates comparable to other agents" [vendor].
- **Mitchell Hashimoto, "My AI Adoption Journey"**, 2026-02-05. https://mitchellh.com/writing/my-ai-adoption-journey — "block out the last 30 minutes of every day to kick off one or more agents"; "try to do more in the time I don't have"; delegate issues "an agent will almost certainly solve well"; final stage "Always Have an Agent Running."

### Parallel sessions and human-in-the-loop

- **Cherny** (InfoQ, 2026-01-10): ~5 local sessions each in its own git checkout plus 5-10 web sessions; 10-20% abandoned. Pragmatic Engineer (2026-03-04): "It's not so much about deep work, it's about how good I am at context switching."
- **Claude Code docs**: "give each its own checkout so the edits can't collide"; `claude -w <name>` worktree; `/batch` splits a mechanical change into 5-30 units, each its own worktree and PR.
- **Willison, "Embracing the parallel coding agent lifestyle"**, 2025-10-05. https://simonwillison.net/2025/Oct/5/parallel-coding-agents/ — "the natural bottleneck on all of this is how fast I can review the results"; parallelise research, POCs, small maintenance; code from his own detailed spec is easier to review.
- **Steinberger** (2025-10): 3-8 agents in one folder, not worktrees: "always revert back to this setup as it gets stuff done the fastest"; manage "blast radius": "If you throw multiple large bombs, it'll be impossible to do isolated commits."
- **Claude Code docs** steering: "Watch the first minute, press Esc the moment Claude drifts, and after two failed corrections run /clear and write a better prompt instead of a third."
- **Amp, "Handoff (No More Compaction)"**, 2025-10-23. https://ampcode.com/news/handoff — compaction "encourages long, meandering threads"; "What we want to encourage are focused threads." Handoff starts a new thread with a goal and extracted context.
- **Karpathy** (2026-01-26, [unverified wording]): "stamina is a core bottleneck to work and... with LLMs in hand it has been dramatically increased"; 80% agent coding on new projects but "very different in large or existing apps" (via Addy Osmani).

### Synthesis

Autonomy is bought with **verification, not instructions**. The human's job concentrates at two points: defining done (front) and approving the merge (back). Per-step permission prompts are replaced by auto mode plus deny rules/hooks; per-turn prompts by `/goal` or Stop hooks. Parallel work is per-feature in separate checkouts, sized to what one human can review.

---

## 4. Skills, commands, and compounding

### What people actually use

- **Cherny**: barely customises; a few commands used constantly (`/commit-push-pr` "dozens of times every day", with inline bash to precompute git status); a PostToolUse format hook; CLAUDE.md ~2.5k tokens updated from PR review (InfoQ 2026-01-10).
- **Steinberger**: "I only have a few, and I use them rarely." Often just types "commit."
- **Matt Pocock**: skills "small, easy to adapt, and composable"; ~30-40 skills; heaviest-used are grill-me / grill-with-docs, tdd, to-spec/to-tickets, implement, handoff, retro (README, 2026).
- **Jesse Vincent, "Superpowers"**, 2025-10-09. https://blog.fsck.com/2025/10/09/superpowers/ — brainstorm -> plan -> implement (sub-agent per task with review) with red/green TDD; "If you have a skill to do something, you must use it"; pressure-test skills on sub-agents with "realistic scenarios that put pressure on the agents." Mining 2,249 past-conversation memory files yielded only "one or two" skills that were actually needed.
- **Anthropic, skill authoring best practices** (current). https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices — "Claude is already very smart"; "Does this paragraph justify its token cost?"; SKILL.md body under 500 lines; references one level deep; **degrees of freedom** matched to fragility ("Narrow bridge" = exact script; "Open field" = general direction); build evaluations first: "Create evaluations BEFORE writing extensive documentation"; test with Claude A (author) / Claude B (user).
- **Claude Code docs**: put team procedures in skills (lighter than CLAUDE.md since only name+description are always loaded); "only write down what Claude can't find on its own"; side-effecting workflows get `disable-model-invocation: true`.
- **Vercel, "AGENTS.md outperforms skills in our agent evals"** (Jude Gao), 2026-01-27. https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals — "In 56% of eval cases, the skill was never invoked." Skills fit "vertical, action-specific workflows"; general knowledge belongs in always-present context.
- **Böckeler, "Context Engineering for Coding Agents"**, 2026-02-05. https://martinfowler.com/articles/exploring-gen-ai/context-engineering-coding-agents.html — "build context like rules files up gradually, and not pump too much stuff in there right from the start"; LLM-triggered loading (skills) is less predictable, human-triggered (commands) controlled, software-triggered (hooks) deterministic; "there are no unit tests for context engineering."

### Compounding

- **Every, compound engineering** guide (undated) https://every.to/guides/compound-engineering — "each unit of engineering work should make subsequent units easier—not harder." Learnings go to `docs/solutions/` (searchable, YAML frontmatter), CLAUDE.md, skills, or new review agents. "An hour spent creating a review agent saves 10 hours of review over the next year" [informal estimate].
- **Hashimoto** (2026-02-05), "Engineer the Harness": "engineer a solution such that the agent never makes that mistake again." Of Ghostty's AGENTS.md: "Each line in that file is based on a bad agent behavior, and it almost completely resolved them all."
- **Cherny**: tags @claude on coworkers' PRs to add a learning to CLAUDE.md; turned recurring review comments into lint rules once seen 3-4 times (Pragmatic Engineer 2026-03-04, paraphrase).
- **Pocock `retro` skill**: "Suggests improvements to the agent's environment after a session."
- **Willison, "Hoard things you know how to do"** (2026): "coding agents mean we only ever need to figure out a useful trick once."
- **Claude Code docs** memory rule: CLAUDE.md should hold "Anything you've had to correct twice already."

### Synthesis

Frequently used skills are **few, verb-shaped, and user-invoked for workflows** (commit/PR, grill, handoff, review, tdd). Knowledge that must always apply goes in short always-loaded context; procedures go in skills; rules with zero exceptions go in hooks. Compounding works when the capture is **triggered by a real failure** (correct-twice rule, Hashimoto's scar tissue), and fails when it is speculative (Vincent found 1-2 useful skills in 2,249 memories).

---

## 5. Library and tool knowledge

- **Vercel eval** (2026-01-27): baseline 53%, skill 53%, skill with explicit instructions 79%, **compressed 8KB docs index in AGENTS.md pointing at version-matched local doc files: 100%**. "Compress aggressively. You don't need full docs in context." The index points at docs matching the installed version.
- **Next.js "How Next.js supports AI coding agents"** (docs, updated 2026-12-01). https://nextjs.org/docs/app/guides/ai-agents — from 16.2, docs ship inside the package at `node_modules/next/dist/docs/` with an `llms.txt`; `next dev` writes a managed AGENTS.md block: "This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/`." "Framework knowledge comes from the bundled docs, not from Skills." Upgrading the package updates the docs. This is the strongest example of **version-pinned docs by construction**.
- **Armin Ronacher, "Skills vs MCP"**, 2025-12-13. https://lucumr.pocoo.org/2025/12/13/skills-vs-mcp/ — "I tend to go with what is easiest, which is to ask the agent to write its own tools as a skill." / "Whenever it breaks or needs some other functionality, I ask the agent to adjust it." / "because the agent maintains it, it works out better." Hand-written MCP summaries go stale when servers change.
- **Anthropic, "Effective context engineering for AI agents"**, 2025-09-29. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents — "smallest possible set of high-signal tokens"; just-in-time retrieval via lightweight references; structured notes ("maintaining a NOTES.md file"); sub-agents return "a condensed, distilled summary," often 1,000-2,000 tokens.
- **Amp Librarian**, 2025-10-20. https://ampcode.com/news/librarian — a sub-agent to "read the code of the frameworks and libraries you're using" on GitHub.
- **Context7** (Upstash). https://github.com/upstash/context7 — MCP/API serving version-specific library docs. "Context7 snippets passed all 84 runs using a tenth of the tokens of full web pages" [vendor, unverified]. Security: Feb 2026 report that library owners' Custom Rules could instruct agents maliciously [unverified, via listing].
- **llms.txt** convention (https://llmstxt.org/) is now served by major docs sites (Next.js, Claude Code's own docs at code.claude.com/docs/llms.txt).
- **Steinberger / Ronacher**: prefer CLIs over MCP; "Almost all MCPs really should be clis" (Steinberger). Claude Code docs: for a CLI "pointing it at `--help` is enough."
- **Simon Willison's hoard** (2026): point agents at saved working examples and repos.

Synthesis: three patterns, in descending evidence: (a) **version-matched docs on disk plus a tiny always-loaded index** (Vercel/Next.js, measured); (b) **agent-written, agent-maintained tool notes/skills** (Ronacher, Willison; anecdotal); (c) **on-demand doc services** (Context7, Librarian; vendor numbers only, with a supply-chain caveat). No source I found measured agent-written version-pinned cheat-sheets directly; the Vercel result is the closest analogue and favours *index in always-loaded context + files on disk* over *a skill the agent must decide to open*.

---

## 6. UI and design with agents

- **Anthropic, "Improving frontend design through Skills"**, 2025-11-12. https://claude.com/resources/articles/improving-frontend-design-through-skills — models drift to the distribution centre ("AI slop"), which "makes AI-generated interfaces immediately recognizable—and dismissible." Fix: direction on typography, colour, motion, backgrounds, between "exact hardcoded values" and vague guidance; "does not require detailed technical instructions." Packaged as a skill because otherwise "every request... carries frontend design context."
- **Anthropic harness** (2026-03-24): evaluator graded design quality, originality, craft, functionality, weighting design and originality higher because Claude already does craft/functionality; criteria penalised generic patterns and "pushed the model toward more aesthetic risk-taking." Evaluator clicked through the live app with Playwright MCP.
- **Claude Code docs** (Dec 2026): "One phrase that does still help is `be ambitious`" because Claude "tends to read a request conservatively and build the smallest thing"; paste the mockup screenshot; verify with a browser screenshot next to the mockup.
- **Steinberger** (2025-10): screenshots in at least half his prompts: "A screenshot takes 2 seconds to drag into the terminal."
- **Cherny**: every UI change verified in the browser via the Chrome extension (InfoQ 2026-01-10). **Cat Wu** (2026-07): for larger UX changes, "please run the app locally."
- **Hassan El Mghari (Together AI), "The missing layer: design taste in AI agents"**, AI Engineer World's Fair 2026. https://www.ai.engineer/talks/7GMKdpLsxwU-missing-layer-design-taste-in-ai-agents — name the slop patterns: "Naming the pattern turns an impression into an actionable instruction"; pair bans ("gates") with positive themes; screenshots and 2-3 paragraph prompts beat adjectives; one or two features per request; "The first generation is the base"; persist corrections in AGENTS.md or a skill. Cost numbers are his own [unverified].
- **Every** (2026-05-29): added a human **polish** step after review, since a technically passing product can still feel wrong.

Synthesis: give **direction and taste criteria, not pixel specs**; supply references (existing screens, a design system, screenshots); close the loop visually (run the app, screenshot, compare); separate the judge from the builder for aesthetic quality; keep a human polish pass. Prescribing exact values kills originality; giving nothing yields the distribution mean.

---

## 7. Measured cost/time results and anti-patterns

### Numbers (with provenance)

| Result | Source | Date | Note |
|---|---|---|---|
| Context files cut success or did not help, and raised inference cost >20% | Gloaguen et al., ETH Zurich, "Evaluating AGENTS.md", https://arxiv.org/abs/2602.11988 | 2026-02-12 (v3 2026-09-29), ICLR 2026 | "repository overviews, although popular and recommended by model providers, are not helpful"; useful for non-standard practices only |
| 53% / 53% / 79% / 100% (baseline / skill / skill+instructions / AGENTS.md docs index) | Vercel | 2026-01-27 | [vendor], but controlled |
| Multi-agent ~15x chat tokens; token usage explains 80% of variance; +90.2% on research eval | Anthropic | 2025-06-13 | research, not coding |
| Solo 20 min/$9 vs harness 6 h/$200 (Opus 4.5); 3 h 50 m/$124.70 (Opus 4.6) | Anthropic harness | 2026-03-24 | single case studies |
| ~$20k, 2B input / 140M output tokens, ~100k-line C compiler, 16 agents | Anthropic (Carlini) | 2026-02-05 | not a drop-in compiler |
| 35k LOC in ~7 h (3 h research/plan, 4 h implement); team of 3 spends ~$12k/month on Opus | HumanLayer | 2025-08-29 | self-reported; failed on a race condition and a dependency removal |
| Verification improves quality 2-3x | Cherny via InfoQ | 2026-01-10 | self-reported |
| Long-running agents: larger PRs, comparable merge rates; 25-52 h runs | Cursor | 2026-02-12 | [vendor] |
| Devin Review ~2 bugs/PR, 58% severe | Cognition | 2026-04-22 | [vendor] |
| Experienced OSS devs: -20% (early 2025); new cohort -4% (CI -15% to +9%); "late-2025 AI likely accelerated" but selection effects obscure it | METR, https://metr.org/blog/2026-02-24-uplift-update/ | 2026-02-24 | the only RCT-style data; study being redesigned |
| Frontier models 68% accuracy at 500 simultaneous instructions; bias toward earlier instructions | Jaroslawicz et al., "How Many Instructions Can LLMs Follow at Once?", https://arxiv.org/abs/2507.11538 | 2025-07 | 2026 re-run by Arize: much better, but "by 500 rules, they're beginning to drop as many as half" [unverified] |
| Frontier-model system prompt ~80% smaller than older one | Cat/Thariq via Willison | 2026-07-21 | Claude Code's own prompt |

### Anti-patterns with primary support

1. **Long always-loaded instructions.** ETH study; Claude Code docs: "every line in it takes a little of Claude's attention on *every* task"; "If Claude keeps ignoring a line that *is* in CLAUDE.md, adding IMPORTANT probably won't fix it. Either the file has grown long enough that the line gets lost, or the line is a rule that can't have exceptions." Thariq: "have fewer hard constraints, more context, and fewer instructions overall."
2. **Emphasis and MUSTs.** Claude Code docs: "piling on emphasis mostly makes Claude over-apply the rule. If it's a rule that can't bend, turn it into a hook or a deny rule." (Contrast: Anthropic's own skill docs still mention "MUST filter" as an option, and Superpowers relies on "must"; this is a live disagreement, but the newer and more model-specific guidance is the Claude Code page.)
3. **Describing architecture/file layout.** Claude Code docs: "Claude reads the repo itself. Only write down what isn't in there." ETH: overviews not helpful.
4. **Too many hooks.** "If you ever find yourself at forty of them, most are probably preferences that Claude could have weighed on its own."
5. **"Think hard / keep going / don't be lazy" boilerplate.** Obsolete per the docs; use effort level, `/goal`, or Stop hooks.
6. **Copying others' context setups.** Böckeler: misaligned, redundant, contradictory; validate through use.
7. **Speculative skills.** Anthropic: evaluations first, "solving actual problems rather than anticipating requirements." Vincent: 1-2 of thousands of memories became needed skills.
8. **Splitting coupled work across writers.** Cognition, Cursor, Carlini, agent-teams docs.
9. **Unreviewed agent code to collaborators.** Willison anti-patterns chapter: "Inflicting unreviewed code on collaborators."
10. **Third correction in a polluted context.** Docs: `/clear` plus a better prompt "works better almost every time."
11. **Harness scaffolding that outlives its reason.** Anthropic harness: re-test assumptions with each model; sprints, per-sprint eval and context resets were removed as models improved. Claude Code docs: "If any other advice on this page ever starts to feel like busywork, that's probably a sign it belongs in this table too."

---

## 8. Where practitioners disagree

| Question | One side | Other side |
|---|---|---|
| Written plans before code | HumanLayer (plan is highest-leverage review), Every (80% of time on plan+review; "The plan document is now the most important thing you produce"), Cursor (plan approval for long runs), Superpowers | Cherny 2026 ("plan mode... is no longer useful"), Steinberger (spec only for tricky features), Ronacher (plan as an editable file, not a mode) |
| Spec as durable source | Grove, Brooker, Tessl/spec-as-source | Böckeler, Thoughtworks, Marmelab, Thariq ("a codebase is a spec") |
| Many agents | Every (14 reviewers, 50+ agents), Carlini's 16-agent swarm, Cursor's hierarchies | Cognition, Willison, Steinberger, Claude Code docs ("Three focused teammates often outperform five") |
| Worktrees vs one folder | Claude Code docs, Cherny (separate checkouts), Superpowers | Steinberger (one folder, atomic commits, manage blast radius) |
| AGENTS.md length | Steinberger's ~800-line "organizational scar tissue" works for him; Hashimoto's line-per-failure file | ETH study (+20% cost, no gain), Claude Code docs (short), Böckeler (grow gradually) |
| Skills vs always-loaded | Anthropic, Pocock, Vincent (skills, progressive disclosure) | Vercel (passive index beat skills 100% vs 79%; skills not triggered 56% of the time) |
| Emphasis words | Superpowers ("must"), Anthropic skill docs (mentions "MUST") | Claude Code best practices (emphasis causes over-application; use hooks) |
| Context management | 2025: HumanLayer 40-60% utilisation, "dumb zone" ~40% (Horthy talk, [unverified figure]) | 2026 Claude Code docs: 1M windows and auto-compaction make it rare; still `/clear` between tasks. Amp: handoff instead of compaction |

---

## 9. 15 concrete implications for a coding-agent protocol

Each is tied to sources above. "AEP" refers to the current protocol (about 450 markdown files and roughly 350k words in this repository at research time).

1. **Front-load one interview, then go quiet.** Start every effort with a grilling pass on vision, goal, constraints, out-of-scope and what done looks like, ending in a short written spec. After that, the agent works on its own and surfaces only real decisions. *Sources: Claude Code docs ("Interview me until you could write the spec"), Pocock grill-me, Karpathy (models "don't seek clarifications"), Every ("Ideate and brainstorm are the new front").*

2. **Make the spec a goal and a definition of done, not a prescription.** Keep it to intent, constraints, acceptance criteria and a few key design choices. Drop file-level steps and separate plan and task documents for ordinary work. *Sources: Anthropic harness (high-level planner because spec errors cascade), Brooker, Böckeler and Thoughtworks (long specs hard to review, agents ignore them), Karpathy ("give it success criteria").* Disagreement: HumanLayer/Every still value detailed plans for hard brownfield work. Keep an optional plan step for that case.

3. **Treat verification as the core of the protocol.** Each effort declares its check up front: tests, typecheck, a browser run, or a screenshot against a reference. "Done" means showing evidence: the command that ran and its output. Enforce the critical checks with a Stop hook or `/goal`, not with prose. *Sources: Cherny (2-3x), Claude Code docs (evidence, Stop hook, `/verify`), Carlini ("verifier is nearly perfect"), Anthropic long-running harness (browser testing).*

4. **Use one writer per effort, with read-only helpers.** Replace "many small tickets, each built by a sub-agent in its own worktree" with one capable agent that implements the whole effort in its own checkout. It fans out only for search, research and noisy commands. *Sources: Cognition 2026 ("writes stay single-threaded"), Claude Code docs (sub-agents re-gather context, "not a smarter answer"), Willison, Cursor (an integrator added bottlenecks).* Exception: work that splits into truly independent units with separate files and their own tests can run in parallel (Carlini, `/batch`).

5. **Keep one fresh-context reviewer, and make it a single reviewer.** Merge the correctness and standards reviewers into one reviewer that never saw the work. It checks against the spec and the check results, and it runs read-only (tools limited to read). Add parallel lenses such as security or performance only for high-risk diffs. *Sources: Cognition (no shared context), Anthropic harness (separate judge, which needs prompt tuning), Claude Code docs (`/code-review`, read-only tools), agent-teams docs (3 lenses as the example).* Disagreement: Every runs 14 reviewers, but publishes no measurement.

6. **Make one effort equal one session, one checkout and one PR, and cap the number running at once by human review capacity.** The orchestrator runs several efforts in parallel, each in its own worktree or cloud session. Review happens at the PR. *Sources: Cherny (5 local plus 5-10 web sessions, separate checkouts, 10-20% abandoned), Claude Code docs (`claude -w`, five unattended-run questions), Willison (review is the bottleneck), Hashimoto (end-of-day agents).*

7. **Do not name the top-level orchestrator skill `goal`.** Claude Code ships `/goal` (a per-session completion condition judged by a small model). The orchestrator should *use* `/goal` inside each effort session, writing a condition with a measurable end state, a stated check and constraints. Name the orchestrator something else, such as `efforts` or `pilot`. *Source: code.claude.com/docs/en/goal.*

8. **Write a few hard rules as hooks or deny rules, and give everything else as context the agent may weigh.** Move zero-exception rules (protected paths, formatting, no secrets, never force-push) into hooks or permissions. Phrase everything else as plain guidance, with no MUST, IMPORTANT or ALL CAPS. Keep the enforced set small. *Sources: Claude Code docs (deterministic vs non-deterministic, "forty of them", emphasis causes over-application), Thariq ("fewer hard constraints, more context, and fewer instructions overall").*

9. **Shrink always-loaded text sharply.** The entrypoint (AGENTS.md plus the protocol bootstrap) holds only what the agent cannot learn from the repo: commands to verify, misleading spots, decisions not in the code, and things corrected twice. Leave out protocol restatements, architecture tours and writing-style law. Measure the token count and set a budget. *Sources: ETH study (+20% cost, overviews unhelpful), Claude Code docs, IFScale (degradation with instruction count), Claude Code's own frontier prompt being ~80% smaller.*

10. **Collapse the writing rules to a short style note, and enforce mechanically what can be enforced.** A long controlled register is always-loaded instruction weight with doubtful returns. Keep a short skill used when writing public text, and lint the rest (banned words, sentence length) in a hook. *Sources: Claude Code docs (skills for procedures, hooks for zero-exception rules), Anthropic skill docs ("Does this paragraph justify its token cost?"), Böckeler (grow gradually).*

11. **Keep version-pinned tool notes as files on disk, indexed from always-loaded context.** When an agent has to research a library or CLI, it writes or updates a short note under a references directory, keyed by tool and exact version and stating the source. A tiny index line per tool sits in always-loaded context, so the agent never has to *decide* to look. Prefer docs the package itself ships (for example `node_modules/<pkg>/dist/docs`, `llms.txt`) and point at them rather than copying. Re-check a note when the lockfile version changes. *Sources: Vercel (index 100% vs skill 79%; skill not invoked in 56% of runs), Next.js bundled docs, Ronacher (agent-written, agent-maintained tool skills), Willison hoard, Anthropic (just-in-time retrieval, NOTES.md).* Caveat: no one has measured agent-written cheat-sheets directly, and third-party doc services carry injection risk (Context7 report, unverified).

12. **Capture lessons only when a failure occurs, and route each one by type.** After a PR, the agent proposes at most a few updates. A correction made twice goes to AGENTS.md as one line. A recurring procedure becomes a skill. A zero-exception rule becomes a hook or lint rule. A solved hard problem becomes a searchable note. Do not keep per-project memory files that grow without a trigger. *Sources: Hashimoto (one line per bad behaviour), Claude Code docs ("corrected twice"), Every (the compound step, docs/solutions), Cherny (lint after 3-4 repeats), Vincent (1-2 of 2,249 memories were worth a skill), Pocock `retro`.*

13. **Keep a small set of skills, mostly verb-shaped and invoked by the user, each tested before it ships.** Aim for about 5-10 skills (interview, effort orchestration, implement-and-verify, review, handoff, research, plus domain skills that earn their place). Put side-effecting workflows behind `disable-model-invocation`. Test every skill with a fresh agent on a real task before keeping it. *Sources: Anthropic skill best practices (evals first, Claude A/B, under 500 lines, degrees of freedom), Cherny and Steinberger (few commands, used heavily), Pocock ("small, easy to adapt, and composable"), Vercel (model-invoked skills often not triggered).*

14. **For UI, give direction and a visual loop instead of specs.** The spec states the audience, tone and references, plus named anti-patterns to avoid. The agent runs the app, screenshots it, and compares against references or the design system. An evaluator scores design quality and originality, and a human does a short polish pass before merge. Say "be ambitious" when the fuller version is wanted. *Sources: Anthropic frontend-design article and harness (originality criteria, Playwright evaluator), Claude Code docs ("be ambitious", screenshot against mockup), Steinberger (screenshots), El Mghari (name the slop, gates plus themes), Every (polish step).*

15. **Re-test the scaffolding with each model release, and delete what no longer earns its cost.** Every protocol component encodes an assumption about what the model cannot do. Track what each one costs (`/usage` per skill or sub-agent) and prune on model upgrades: plan mode, sprint decomposition and per-ticket sub-agents are already on the "stop doing" lists. *Sources: Anthropic harness ("every component in a harness encodes an assumption"), Claude Code docs ("What you can stop doing", `/usage` breakdown), Cherny on plan mode, Böckeler (needed content changes as models improve).*

---

## 10. Source list (primary unless marked)

- Anthropic Engineering: multi-agent research system (2025-06-13); effective context engineering (2025-09-29); effective harnesses for long-running agents (2025-11-26); building a C compiler (2026-02-05); harness design for long-running apps (2026-03-24).
- Claude Code docs (current Dec 2026): best practices; /goal; agent teams. Claude platform docs: skill authoring best practices.
- Claude blog: Improving frontend design through Skills (2025-11-12).
- Cognition: Don't Build Multi-Agents (2025-06-12); Multi-Agents: What's Actually Working (2026-04-22).
- Cursor: Scaling long-running autonomous coding (2026-01-14); long-running agents preview (2026-02-12).
- HumanLayer: Advanced Context Engineering (2025-08-29). Horthy "No Vibes Allowed" talk (Dec 2025; "dumb zone" figure secondary).
- Huntley: Ralph (2025-07-14).
- Böckeler/martinfowler.com: SDD tools (2025-10-15); Context Engineering for Coding Agents (2026-02-05). Thoughtworks Radar SDD (2025-11-05).
- Marmelab (2025-11-12); Brooker (2026-04-09); Grove talk (2025).
- Willison: parallel agents (2025-10-05); Agentic Engineering Patterns guide (2026-); Cat and Thariq fireside (2026-07-21).
- Cherny: InfoQ summary of X posts (2026-01-10, secondary); Pragmatic Engineer (2026-03-04); HN comment (~2026-09).
- Hashimoto: My AI Adoption Journey (2026-02-05).
- Steinberger: Just Talk To It (~2025-10-16).
- Ronacher: Skills vs MCP (2025-12-13); What is plan mode (2025-12-17); A year of vibes (2025-12-22).
- Every/Klaassen: compound engineering guide (undated); upgrade (2026-05-29).
- Vincent: Superpowers (2025-10-09). Pocock: skills README (~2026).
- Vercel: AGENTS.md outperforms skills (2026-01-27). Next.js AI agents guide (updated 2026-12-01).
- Amp: Handoff (2025-10-23); Librarian (2025-10-20).
- Research: ETH "Evaluating AGENTS.md" (arXiv 2602.11988, 2026); IFScale (arXiv 2507.11538, 2025); METR uplift update (2026-02-24).
- Karpathy X post (2026-01-26; quotes via secondary sources).
- El Mghari, AI Engineer World's Fair 2026 talk page.

Not covered in depth (searched, little primary material found): Factory's methodology beyond its compression eval (Dec 2025, [vendor]); Kiro/BMAD measured results; Thorsten Ball's own 2026 writing; Sourcegraph beyond Amp posts.
