# What Anthropic recommends for coding with Claude (as of 2026-12-06)

Research for the AEP redesign. Every source below is Anthropic's own: the engineering blog, claude.com blog, platform docs (platform.claude.com), and Claude Code docs (code.claude.com). All pages were read on 2026-12-06.

**On dates.** Blog posts carry a publication date, and this report gives it. The platform docs and Claude Code docs carry no date. They are live documents, so this report marks them "live docs, read 2026-12-06". Live docs reflect the current models: Opus 5.5 (default in Claude Code at `medium` effort), Opus 5, Opus 4.8, Fable 5.2 and 5.1, Sonnet 5.5, and Haiku 5.5. Where a statement is measured on one model, this report names the model.

**On quotes.** Quotes are verbatim from the fetched pages. Some blog-post quotes came through a summarizing fetch tool. They are marked as quotes only where the tool returned quoted text. Section 9 lists what could not be verified.

---

## 1. Prompting the latest models

### 1.1 Aggressive language, CAPS and MUST now cause overtriggering

- **Prompting best practices** (live docs, read 2026-12-06), https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
  > "Claude Opus 4.5 and Claude Opus 4.6 are also more responsive to the system prompt than previous models. If your prompts were designed to reduce undertriggering on tools or skills, these models might now overtrigger. The fix is to soften any aggressive language. Where you might have said 'CRITICAL: You MUST use this tool when...,' you can use more normal prompting such as 'Use this tool when...' instead."

  Also, under migration:
  > "Tune anti-laziness prompting: If your prompts previously encouraged the model to be more thorough or use tools more aggressively, reduce that guidance. Claude 4.6 models are more proactive and might overtrigger on instructions that were needed for previous models."

- **Claude Code best practices**, "What you can stop doing" table (live docs, read 2026-12-06), https://code.claude.com/docs/en/best-practices
  > "Add IMPORTANT or ALL CAPS to instructions Claude keeps missing | Older models sometimes needed the emphasis. Current ones follow a plainly worded line, and piling on emphasis mostly makes Claude over-apply the rule. If it's a rule that can't bend, turn it into a hook or a deny rule. If the line is getting lost in a long file, the file needs to be shorter."

  > "If Claude keeps ignoring a line that *is* in `CLAUDE.md`, adding IMPORTANT probably won't fix it. Either the file has grown long enough that the line gets lost, or the line is a rule that can't have exceptions, in which case it belongs in a hook."

- **Prompting Claude Fable 5.2** (live docs), https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-fable-5-2
  > "Be explicit about exceptions. The model treats an instruction that contains 'never' as absolute. For example, write 'ask for approval before deleting files' instead of 'never delete files' if you want the model to keep responsibility over an action."

### 1.2 Give the reason behind a rule

- **Prompting best practices**, "Add context to improve performance":
  > "Providing context or motivation behind your instructions, such as explaining to Claude why such behavior is important, can give Claude more information about your goals and help it deliver more targeted responses."

  Its example contrasts `NEVER use ellipses` with "Your response will be read aloud by a text-to-speech engine, so never use ellipses since the text-to-speech engine will not know how to pronounce them." Then: "Claude can generalize from the explanation."

- **Fable 5.2 guide**, on accumulated rules:
  > "Before you migrate, delete cautions whose reason no longer holds, and rewrite absolute rules with their scope and reason."

### 1.3 Judgment over pre-written rules; deterministic enforcement only for zero-exception rules

- **Claude Code best practices**, "Deterministic and non-deterministic instructions":
  > "Most of the time, you want Claude to decide. Almost every guideline has exceptions, and current models are good at reading the code in front of them and judging whether a guideline fits the situation. With the actual code in front of it, Claude is usually better placed to make that call than a rule you wrote in advance."

  > "Whatever the scope, keep the enforced set small. Every hook and deny rule will occasionally fire when it shouldn't, and someone has to maintain each one. If you ever find yourself at forty of them, most are probably preferences that Claude could have weighed on its own."

- **Effective context engineering for AI agents** (Anthropic Applied AI team, **Sep 29, 2025**), https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents. On the "right altitude" for a system prompt, the two failure modes are:
  - too prescriptive: "hardcoding complex, brittle logic in their prompts to elicit exact agentic behavior"
  - too vague: "provide vague, high-level guidance that fails to give the LLM concrete signals for desired outputs."

- **Skill authoring best practices** (live docs), https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices. On "degrees of freedom":
  > "Match the level of specificity to the task's fragility and variability."
  > "Narrow bridge with cliffs on both sides: There's only one safe way forward. Provide specific guardrails and exact instructions (low freedom)… Open field with no hazards: Many paths lead to success. Give general direction and trust Claude to find the best route (high freedom). Example: code reviews where context determines the best approach."

### 1.4 Goals and context up front; be specific about scope, not about steps

- **Claude Code best practices**, "Tell Claude what it can't see":
  > "Only write down what Claude can't find by reading the repo, or what it would otherwise spend time rediscovering every session."
  > "A good test before you write anything down for Claude: 1. Could it find this by reading the code? 2. Would it actually go and look? If both are yes, leave it out."

  Its example of a specific prompt is a goal plus a check: *"users report login fails after the session times out. look at token refresh in src/auth/, write a failing test that reproduces it, then fix it"*.

  On scope:
  > "One phrase that does still help is `be ambitious`. Claude tends to read a request conservatively and build the smallest thing that satisfies it, since it can't see how much you were hoping for."

- **Prompting Claude Opus 5** (live docs), https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5
  > "[Opus 5] completes full tasks rather than leaving stubs or placeholders, and it performs best when given the complete task specification up front and left to run."

- **Prompting Claude Opus 4.8** (live docs), "Interactive coding products":
  > "Providing well-specified, clear, and accurate task descriptions upfront can help maximize autonomy and intelligence while minimizing extra token usage after user turns… ambiguous or underspecified prompts conveyed progressively over multiple user turns tend to relatively reduce token efficiency and sometimes performance."

  On literal following:
  > "Claude Opus 4.8 interprets prompts literally and explicitly, particularly at lower effort levels. It does not silently generalize an instruction from one item to another, and it does not infer requests you didn't make… If you need Claude to apply an instruction broadly, state the scope explicitly."

### 1.5 Scope control and over-engineering

- **Prompting best practices**, "Overeagerness":
  > "Claude Opus 4.5 and Claude Opus 4.6 have a tendency to overengineer by creating extra files, adding unnecessary abstractions, or building in flexibility that wasn't requested."

  The sample prompt includes "The right amount of complexity is the minimum needed for the current task."

- **Opus 5 guide**, "Task scope and over-verification", with a sample scope prompt:
  > "Deliver what was asked, at the scope intended. Make routine judgment calls yourself, and check in only when different readings of the request would lead to materially different work. If the request seems mistaken or a better approach exists, say so in a sentence and continue with the task as asked rather than quietly narrowing, widening, or transforming it."

- **Fable 5.2 guide**, "Say who owns the code". Without an ownership statement the model added to the existing structure. With "You are the owner and long-term maintainer of this codebase, and its design is up to you," it consolidated duplicated code in "about 75 percent of runs" (versus under 10 percent without). But "output tokens rose by about 70 to 80 percent and the model made changes nobody had asked for." Also: "A rule that limits scope doesn't cancel it."

### 1.6 Verification and self-checking: the model already does it, so don't prompt for it

- **Opus 5 guide**:
  > "Claude Opus 5 verifies its own work without being told to. If your prompt contains explicit verification instructions ('include a final verification step for any non-trivial task,' 'use a subagent to verify'), remove them: instructions like these cause over-verification on Claude Opus 5, and removing them reduces wasted tokens with no loss in quality. The same applies to legacy harness scaffolding that adds separate verification steps."

  > "Avoid instructing re-checks it already performs ('double-check your answer,' 're-verify before responding'); like verification instructions, these compound with the model's own behavior and add cost without improving results."

- **Claude Code best practices**, "What you can stop doing":
  > "Tell Claude to keep going, loop until done, don't be lazy | Current models usually carry on through an agreed task without being told, and lines like that are more likely to cause over-work than fix a stall. Giving Claude a check to pass is different, and still worth doing."

### 1.7 Effort and thinking: effort is the control, not prompt words

- **Claude Code best practices**:
  > "Effort is the main control for how long Claude thinks, and it replaces most of what people used to do with prompt wording. Claude Fable 5.2, Opus 5.5, Sonnet 5.5, and Haiku 5.5 default to `medium`, which is plenty for everyday feature work with a clear scope."

  > "Phrases like `think step by step` or `be thorough` are ordinary prompt text rather than keywords… `ultrathink` still works: it asks for deeper reasoning on that single turn without touching your effort setting."

- **Prompting Claude Opus 5.5** (live docs), https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-5
  > "In Anthropic's testing, at its default `medium` effort the model matched or beat Claude Opus 5 at `high` effort on such tasks, in fewer steps and with fewer tokens."
  > "To get less thinking, lower the effort level first. Lowering effort reduces thinking, and with it cost and latency, more reliably than prompt instructions do."
  > "Reserve `xhigh` and `max` for work where you've measured a quality gain."

- **Effort** (live docs), https://platform.claude.com/docs/en/build-with-claude/effort. The table's `low` row reads: "Simpler tasks that need the best speed and lowest costs, such as subagents."

- **An update on recent Claude Code quality reports** (postmortem, **Apr 23, 2026**), https://www.anthropic.com/engineering/april-23-postmortem. Lowering the Claude Code default from high to medium effort (Mar 4 to Apr 7, 2026) "was the wrong tradeoff", and the change was reverted. **Note:** Claude Code now defaults Opus 5.5 to medium again (best-practices page), because Opus 5.5's medium matches Opus 5's high.

### 1.8 Strict writing rules can cost intelligence

- **April 23, 2026 postmortem.** Anthropic added these lines to Claude Code's system prompt: "Length limits: keep text between tool calls to ≤25 words" and "Keep final responses to ≤100 words unless the task requires more detail." The article says the change "caused an outsized effect on intelligence in Claude Code". Its ablation result: "One of these evaluations showed a 3% drop for both Opus 4.6 and 4.7." The prompt was reverted. The lessons it draws: "run a broad suite of per-model evals for every system prompt change", ablate each line, and gate model-specific changes to the target model.

- **Fable 5.2 guide**, "Review prompts and harnesses designed for earlier models":
  > "Style rules for writing: Claude Fable 5.2 follows them closely, so a hard limit such as 'one instruction per sentence, in 20 words or fewer' can make its prose choppy. Remove the rules you no longer need."

  The same page *does* recommend a short readability block for final reports. It asks for an "intelligent but low-context reader", "key points in the first few sentences", no made-up terms, and "Write mostly in the style of ASD-STE100 Simplified Technical English". So Anthropic endorses a plain register for the *human-facing report*. What it warns against is hard numeric style limits.

- **Opus 5 / Opus 4.8 guides**: "Positive examples of the communication style you want tend to be more effective than instructions about what not to do."

### 1.9 Verbosity and deliverable length

- **Opus 5 guide**: "files that Claude Opus 5 writes to disk (reports, Markdown documents, summaries) are often longer than on prior models." Its sample fix: "Match the length of written documents to what the task needs: cover the substance, but do not pad with filler sections, redundant summaries, or boilerplate."
- **Fable 5.2 guide**: "Effort has little effect on the length of assistant turn responses. Use prompting to change the length and tone of replies."

### 1.10 Parallel tool calls

- **Prompting best practices**, "Optimize parallel tool calling": "Claude's latest models run independent tool calls in parallel… Although the model has a high success rate in parallel tool calling without prompting, you can boost this to about 100 percent." It gives a `<use_parallel_tool_calls>` sample prompt.

### 1.11 Subagent overuse is a known failure of current models

- **Prompting best practices**, "Subagent orchestration":
  > "Claude Opus 4.6 has a strong tendency to use subagents and might spawn them in situations where a simpler, direct approach would suffice. For example, the model might spawn subagents for code exploration when a direct grep call is faster and sufficient."

  The sample prompt: "Use subagents when tasks can run in parallel, require isolated context, or involve independent workstreams that don't need to share state. For simple tasks, sequential operations, single-file edits, or tasks where you need to maintain context across steps, work directly rather than delegating."

- **Opus 5 guide**, "Controlling subagent spawning":
  > "Delegate to a subagent only for large tasks that are genuinely independent and parallelizable, such as a wide multi-file investigation. Do not delegate work you can finish yourself in a handful of tool calls, and do not use subagents to verify or double-check your own work. If one subagent can complete the task, use one rather than several, and keep spawn counts low."

  It names deterministic caps: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`, `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, and the SDK's `max_budget_usd`.

- **Fable 5.2 guide**: "If your system prompt, skills, or agent files tell the model to delegate, review those lines first." Its migration checklist begins with "Standing instructions to delegate: Lines that tell the model to delegate can sit in system prompts, skills, and agent files… remove the lines you no longer need."

### 1.12 Unattended runs and early stops

- **Opus 5.5 guide**, "Unattended agentic runs":
  > "Treat a text-only end of turn as a report rather than as proof the task is done. Keep the task's parts in a checklist the model updates, such as a to-do tool or a file… stop after two or three automatic continuations on the same task rather than repeating them indefinitely."

  It gives a long standing-instruction paragraph naming four kinds of early stop to avoid.

- **Fable 5.2 guide**, "Keep caution from piling up":
  > "Cautious instructions can build up from past sessions through memory, notes, and instruction files… In early testing, Anthropic saw this mostly when several agents worked together."

  Its remedies: "Remove notes you no longer need", "Name the steps that need no approval", and "Check your validation steps. A condition such as 'stop and review at the first error' can block autonomous work."

---

## 2. Context engineering

- **Effective context engineering for AI agents** (**Sep 29, 2025**), https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
  - Definition: "the set of strategies for curating and maintaining the optimal set of tokens (information) during LLM inference."
  - Context rot: as tokens grow, "the model's ability to accurately recall information from that context decreases". LLMs have an "attention budget".
  - Examples: avoid listing every edge case. Use "a set of diverse, canonical examples that effectively portray the expected behavior of the agent."
  - Tools: bloated tool sets are "one of the most common failure modes". Keep a "minimal viable set of tools".
  - Just-in-time retrieval: agents keep "lightweight identifiers (file paths, stored queries, web links, etc.)" and load data at runtime. Claude Code drops CLAUDE.md in up front and uses "glob and grep" just in time, a "hybrid strategy".
  - Compaction, structured note-taking ("maintaining a NOTES.md file"), and sub-agents that return "a condensed, distilled summary of its work (often 1,000-2,000 tokens)".
  - Guiding principle: "find the smallest set of high-signal tokens that maximize the likelihood of your desired outcome."

- **Claude Code best practices**, "Keep cost and context down":
  > "With a 1M-token window on most current models and auto-compaction before it fills, you'll rarely run out of context. You can still *pay* for context you don't need, though. Every request sends the whole conversation…"

  From "What you can stop doing":
  > "The context window is your main constraint, manage it aggressively | Most current models have a 1M-token window and compaction happens on its own, so running out is rare. `/clear` between tasks is still worth doing, because a focused context gets you better answers and costs less."

- **Agent Harness Design: 3 Patterns for Harnessing Claude's Intelligence** (Lance Martin, **Apr 2, 2026**), https://claude.com/blog/harnessing-claudes-intelligence
  - "Bash wasn't designed for building agents, but it's a tool that Claude knows how to use and gets better at using over time."
  - Harnesses "encode assumptions" about what Claude can't do, and these "grow stale as Claude gets more capable." The guiding question is "what can I stop doing?"
  - Caching: "Static first, dynamic last"; "Avoid switching models during a session."

- **Code execution with MCP** (Adam Jones, Conor Kelly, **Nov 4, 2025**), https://www.anthropic.com/engineering/code-execution-with-mcp: "Every intermediate result must pass through the model." Code execution "reduces the token usage from 150,000 tokens to 2,000 tokens."

- **Preserved thinking and append-only history** (Prompting best practices, migration item 7; Fable 5.2 guide). On current models, "editing earlier messages, rebuilding `system` or `tools`, or summarizing older turns in place between requests invalidates every later thinking block". The advice: keep history append-only, and put changes in mid-conversation system messages. **Implication:** a harness that injects different policy text per phase costs cache hits and thinking.

- **Tool design.** Source: **Writing effective tools for agents — with agents** (Ken A, **Sep 11, 2025**), https://www.anthropic.com/engineering/writing-tools-for-agents
  - "More tools don't always lead to better outcomes." "We recommend building a few thoughtful tools targeting specific high-impact workflows."
  - Return "only high signal information". Offer a `response_format` of concise or detailed. Use "pagination, range selection, filtering, and/or truncation". Claude Code caps tool responses at 25,000 tokens by default.
  - "Think of how you would describe your tool to a new hire on your team."
  - "Claude is an expert at analyzing transcripts and refactoring lots of tools all at once."

- **Building effective agents** (**Dec 19, 2024**, still the reference), https://www.anthropic.com/engineering/building-effective-agents: "we actually spent more time optimizing our tools than the overall prompt." "Poka-yoke your tools."

---

## 3. Agent Skills

- **Equipping agents for the real world with Agent Skills** (Barry Zhang, Keith Lazuka, Mahesh Murag, **Oct 16, 2025**), https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills
  - Progressive disclosure has three levels: metadata (name and description, preloaded), the SKILL.md body (read when relevant), and linked files (read only as needed). "The amount of context that can be bundled into a skill is effectively unbounded."
  - On scripts: "sorting a list via token generation is far more expensive than simply running a sorting algorithm"; "because code is deterministic, this workflow is consistent and repeatable."
  - Develop by starting with evaluation, then iterating with Claude to "discover what context Claude actually needs."

- **Skill authoring best practices** (live docs), https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
  - "The context window is a public good."
  - "Default assumption: Claude is already very smart. Only add context Claude doesn't already have." Challenge each piece: "Does this paragraph justify its token cost?"
  - "Keep the `SKILL.md` body under 500 lines." References go "one level deep from `SKILL.md`". Give long reference files a table of contents.
  - Descriptions: written in third person, saying "both what the Skill does and when to use it." "Claude uses it to choose the right Skill from potentially 100+ available Skills."
  - "Use consistent terminology"; "Avoid offering too many options… Provide a default (with escape hatch)."
  - Scripts: "Prefer scripts for deterministic operations." Scripts "save tokens (no need to include code in context)". "Solve, don't defer." Use "plan-validate-execute" with a verifiable intermediate file.
  - "Build evaluations first. Create evaluations BEFORE writing extensive documentation." Steps: find gaps without the skill, build three scenarios, measure a baseline, and "write minimal instructions". Iterate with "Claude A" (author) and "Claude B" (tester).
  - Test across models: for Opus, ask whether the skill avoids over-explaining.

- **Skills in Claude Code** (live docs), https://code.claude.com/docs/en/skills
  - "the rendered `SKILL.md` content enters the conversation as a single message and stays there across later turns… write guidance that should apply throughout a task as standing instructions rather than one-time steps."
  - After compaction, Claude Code re-attaches the most recent invocation of each skill, keeping "the first 5,000 tokens of each". Re-attached skills "share a combined budget of 25,000 tokens", so "older skills can be dropped entirely after compaction if you have invoked many in one session."
  - "Every skill in the skill listing adds to your context on every turn, whether or not Claude ever uses it." The description is truncated at 1,536 characters.
  - `disable-model-invocation: true` keeps the description out of context entirely. Use it for side-effect workflows.
  - `context: fork` runs a skill in a subagent, but "only makes sense for skills with explicit instructions."
  - `` !`command` `` injects command output before the skill reaches Claude.
  - Evaluation: "Seeing a skill trigger tells you Claude found it, not that it did what you intended." Compare each prompt "in a fresh session with the skill available and again with it turned off". Plugin skills use `claude plugin eval`.

- **When skills beat subagents or MCP.**
  - Skills vs subagents, from **Extend Claude Code** (live docs), https://code.claude.com/docs/en/features-overview: a skill "adds to your main window", while a subagent "uses a separate window". Use a subagent "when you need context isolation".
  - From **Steering Claude Code** (Michael Segner, **Jun 18, 2026**), https://claude.com/blog/steering-claude-code-skills-hooks-rules-subagents-and-more: "Use a skill when you want the procedure to play out inside the main thread so you can see and steer each step."
  - Skills vs MCP: MCP "provides tools and data access"; skills give "knowledge about how to use those tools effectively."
  - Hooks vs skills: "If a rule must hold every time, make it a hook rather than a prompt instruction."

- **Frontend skill as a worked example.** **Improving frontend design through Skills** (**Nov 12, 2025**) says skills give "specialized context on demand without permanent overhead". The core prompt is "roughly 400 tokens".

- **skill-creator.** This report did not read a public Anthropic page on skill-creator. The Claude Code environment ships it as `anthropic-skills:skill-creator`, described as able to "run evals to test a skill, benchmark skill performance with variance analysis, or optimize a skill's description for better triggering accuracy." **This description was not checked against a web page.**

---

## 4. Sub-agents and multi-agent

- **How we built our multi-agent research system** (**Jun 13, 2025**), https://www.anthropic.com/engineering/multi-agent-research-system
  - "agents typically use about 4× more tokens than chat interactions, and multi-agent systems use about 15× more tokens than chats."
  - "token usage by itself explains 80% of the variance" in performance on its benchmark.
  - "multi-agent systems excel at valuable tasks that involve heavy parallelization." But "most coding tasks involve fewer truly parallelizable tasks than research." Domains where agents need shared context or have many dependencies are a poor fit today (paraphrase).
  - Briefs: "Each subagent needs an objective, an output format, guidance on the tools and sources to use, and clear task boundaries. Without detailed task descriptions, agents duplicate work, leave gaps, or fail to find necessary information."
  - Scale to complexity: "Simple fact-finding requires just 1 agent with 3-10 tool calls."
  - To avoid a "game of telephone", subagents "store their work in external systems, then pass lightweight references back to the coordinator."

- **Building effective agents** (**Dec 19, 2024**): "we recommend finding the simplest solution possible, and only increasing complexity when needed." It separates workflows ("predefined code paths") from agents ("LLMs dynamically direct their own processes"). Orchestrator-workers fits "Coding products that make complex changes to multiple files each time." Agents need "ground truth" from the environment at each step.

- **Claude Code best practices**, "Know what subagents cost":
  > "What they cost you is mostly tokens… Sometimes it's time as well: a fresh subagent first has to gather context your conversation already had, so it can end up *slower* than doing the task where you are. And by default it's the same model (or a smaller one) on the same task. You get parallelism or a fresh pair of eyes out of it, but not a smarter answer."

  From "What you can stop doing":
  > "Delegate to a subagent for a better answer | Handing the same task to a subagent doesn't make the answer any better. A fresh reviewer does help, because it hasn't seen your reasoning, which is a different thing from delegating."
  > "Use subagents to protect your context window | Running out of context is rarely the problem anymore."

  Subagents pay off for parallel independent work, for keeping long output out of the main context, for a reviewer that hasn't seen how the code was written, and for running with fewer tools. Its example reviewer is one short file with `tools: Read, Grep, Glob`.

- **Create custom subagents** (live docs), https://code.claude.com/docs/en/sub-agents. Use the main conversation when "The task needs frequent back-and-forth or iterative refinement", when "Multiple phases share significant context, such as planning, implementation, and testing", or when "Latency matters."
  > "Each subagent starts with a fresh, isolated context window. It doesn't see your conversation history, the skills you've already invoked, or the files Claude has already read."

  The built-in "Explore and Plan start without your CLAUDE.md files… to keep research fast and inexpensive." A subagent can set `isolation: worktree`.

- **Run agents in parallel** (live docs), https://code.claude.com/docs/en/agents: "Running several sessions or subagents at once multiplies token usage." `/batch` splits "one large change into 5 to 30 worktree-isolated subagents". Agent teams are "Experimental and disabled by default".

- **Building a C compiler with a team of parallel Claudes** (Nicholas Carlini, **Feb 5, 2026**), https://www.anthropic.com/engineering/building-c-compiler
  - "I don't use an orchestration agent." Agents claimed tasks with lock files plus git.
  - Parallelism worked when each agent could take a different failing test. It broke on one big task: "Every agent would hit the same bug, fix that bug, and then overwrite each other's changes."
  - "it's important that the task verifier is nearly perfect, otherwise Claude will solve the wrong problem."
  - "The test harness should not print thousands of useless bytes"; "Claude can't tell time"; `--fast` runs a 1% or 10% sample.
  - The run took nearly 2,000 sessions and "just under $20,000".

- **Opus 5.5 guide**, "Time signals for multiagent harnesses": giving a time budget made "small agent teams on research tasks" finish sooner at comparable quality. "A tighter budget has a different effect from a lower effort setting… a budget mostly keeps more agents working in parallel."

---

## 5. Long-running and autonomous work

- **Effective harnesses for long-running agents** (Justin Young, **Nov 26, 2025**), https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
  - Failure modes: the agent tries to "one-shot the app", or "declares victory on the entire project too early."
  - An initializer agent writes a feature list (200+ features), `claude-progress.txt`, `init.sh`, and the first git commit. Coding agents "make incremental progress, then leave structured updates". The two roles differ only in prompt: "The system prompt, set of tools, and overall agent harness was otherwise identical."
  - JSON because "the model is less likely to inappropriately change or overwrite JSON files compared to Markdown files." "It is unacceptable to remove or edit tests."
  - "work on only one feature at a time". Test end to end "as a human user would" with browser automation.
  - Open question: whether "a single, general-purpose coding agent performs best across contexts" or a multi-agent design does.

- **Harness design for long-running application development** (Prithvi Rajasekaran, **Mar 24, 2026**), https://www.anthropic.com/engineering/harness-design-long-running-apps
  - Self-evaluation is lenient: agents are "confidently praising the work". "Separating the agent doing the work from the agent judging it proves to be a strong lever"; "tuning a standalone evaluator to be skeptical turns out to be far more tractable."
  - Planner, generator, and evaluator agents; "sprint contracts" agreeing "what 'done' looked like… before any code was written"; communication "via files".
  - Costs: a solo run took 20 min and $9; the full harness on Opus 4.5 took 6 h and $200; on Opus 4.6 it took about 3 h 50 min and $124.70.
  - With Opus 4.6 the sprint construct was removed and the evaluator moved to one pass at the end. "For tasks within that boundary, the evaluator became unnecessary overhead," though it still helped at the edge of the model's ability.
  - "Every component in a harness encodes an assumption about what the model can't do on its own." When a new model arrives, "strip away parts that are no longer load-bearing."

- **Prompting best practices**, "Workflows across multiple context windows": use a different prompt for the first window, keep tests in `tests.json`, write `init.sh`, and prefer a fresh window over compaction because "Claude's latest models are extremely effective at discovering state from the local filesystem". Provide verification tools such as browser and computer use. Use git for state.

- **Claude Code best practices**, "Give Claude a check to run":
  > "Claude stops when the work looks done. If it has nothing to run that tells it whether the work actually *is* done, 'looks done' is all it has to go on."
  > "Give Claude something it can run that comes back pass or fail. Once it has that, it can keep going on its own and you don't have to watch."

  The ladder runs from the prompt, to `/goal`, to a `Stop` hook (exit 2 blocks the stop), to an independent `/code-review`. "Ask Claude for *evidence*: the command it ran and its output, or the screenshot."

  For unattended runs, five questions: does it know what done looks like, can it check its own work, what may it touch, what stops it (`--max-turns`, `--max-budget-usd`), and who signs off.

  Headless: `claude -p`, `--bare`, `--allowedTools`, `--permission-mode dontAsk`, `--max-turns`. "Try it on three files first, see what goes wrong, fix the prompt, then run the rest."

- **Planning and spec.**
  - **Claude Code best practices**: "Ask Claude to interview you… then write it to SPEC.md." "Once `SPEC.md` exists, start a fresh session to build from it, so the build begins with a clean context and a written definition of done." The spec is also "the file you'll point the reviewer at later".
  - **Common workflows** (live docs), https://code.claude.com/docs/en/common-workflows: plan mode is "For changes you want to review before they touch disk". It is optional, not a mandatory phase.
  - **The original April 2025 "explore, plan, code, commit" post** (anthropic.com/engineering/claude-code-best-practices) now 308-redirects to the current page. That page no longer prescribes explore-plan-code-commit as a fixed sequence. See section 9.

- **TDD and visual targets.**
  - TDD appears as a prompt pattern ("write a failing test that reproduces it, then fix it"), not a mandated phase.
  - Visual checks: "A browser screenshot next to the mockup" is a check, and `/verify` "has Claude build and run the app and look at the result."

- **Course-correcting.** **Claude Code best practices**: "Watch the first minute, press `Esc` the moment Claude drifts, and after two failed corrections run `/clear` and write a better prompt instead of a third."

- **Hooks over prose rules.**
  - **Claude Code best practices**: "If something has to happen every time, make it a hook, a deny rule, or a managed setting. `CLAUDE.md` is for guidelines, and Claude is allowed to decide a guideline doesn't apply." Also: "If you keep adding emphasis to a `CLAUDE.md` line and Claude still misses it, that's a sign the line belongs in a hook. The reverse holds too: if you have hooks for things that are only preferences, delete them and let Claude decide."
  - **Steering Claude Code** (**Jun 18, 2026**): "When there's something that absolutely must not happen, an instruction is the wrong tool."

- **Agent SDK.** **Building agents with the Claude Agent SDK** (Thariq Shihipar, **Sep 29, 2025**), https://claude.com/blog/building-agents-with-the-claude-agent-sdk
  - The loop: "gather context -> take action -> verify work -> repeat."
  - "we suggest starting with agentic search"; "the folder and file structure of an agent becomes a form of context engineering."
  - On verification: "Code linting is an excellent form of rules-based feedback." LLM-as-judge is "generally not a very robust method, and can have heavy latency tradeoffs."

- **CLAUDE.md guidance**
  - From **Claude Code best practices**: include "the exact test, typecheck, and lint commands", places where the code misleads, "Decisions that aren't in the repo", and "Anything you've had to correct twice already". Leave out the architecture: "Describe your architecture and file layout in `CLAUDE.md` | Claude reads the repo itself. Only write down what isn't in there."
  - From **How Claude remembers your project** (live docs), https://code.claude.com/docs/en/memory:
    - "target under 200 lines per CLAUDE.md file. Longer files consume more context and reduce adherence." Imports "don't reduce its context cost".
    - "if two instructions contradict each other, Claude may pick one arbitrarily."
    - `/doctor prompt-audit` flags "instructions written for older models".
    - CLAUDE.md is "delivered as a user message after the system prompt", with "no guarantee of strict compliance". Claude Code reads `AGENTS.md` when no CLAUDE.md exists.

---

## 6. Frontend and UI

- **Improving frontend design through Skills** (Prithvi Rajasekaran, Justin Wei, Alexander Bricken, **Nov 12, 2025**), https://claude.com/blog/improving-frontend-design-through-skills
  - "Safe design choices–those that work universally and offend no one–dominate web training data." The result is "AI slop".
  - "Claude is highly steerable with the right prompting." The skill avoids both "low-altitude hardcoded logic like specifying exact hex codes" and vague guidance.
  - "Typography alone leads to significant improvement." The skill is about 400 tokens.

- **Prompting best practices**, "Frontend design": the `<frontend_aesthetics>` block (typography, color, motion, backgrounds; avoid Inter/Roboto/Arial and purple gradients) plus a link to the frontend-design SKILL.md.

- **Model-specific updates supersede the long snippet.**
  - **Opus 4.8 guide**: the model has "a consistent default house style: warm cream/off-white backgrounds… serif display type… italic word-accents, and a terracotta/amber accent". "Generic instructions ('don't use cream,' 'make it clean and minimal') tend to shift the model to a different fixed palette rather than producing variety." What works: specify a concrete alternative, or "propose 4 distinct visual directions… Ask the user to pick one." It also "requires less frontend design prompting than previous models."
  - **Opus 5.5 guide**: "a general instruction such as 'avoid a generic AI look' mostly swaps one default for another. It responds well to instructions that name specific patterns to avoid… Work iteratively: check which styles the first result used instead, and extend the list if needed."

- **Grading design work.** **Harness design** (**Mar 24, 2026**) used four criteria: design quality, originality, craft, and functionality. Originality penalizes "purple gradients over white cards". Design and originality were weighted higher "since Claude already handled the latter well by default."

---

## 7. Memory

- **The components of agent memory** (Lance Martin, **Nov 6, 2026**), https://www.anthropic.com/engineering/components-of-agent-memory
  - Memory is "knowledge that Claude gains from experience". Its layers are transcripts, notes, representations such as wikis, and injected context. "Dreaming" is offline reorganization.
  - "longer instruction files reduce adherence."
  - Don't store what can be observed: state that "can be read off the screen every turn, so storing it is redundant". Memory is for "strategy, plans, and tested rules".
  - "Memory can also drift and become irrelevant as the environment changes." A wrong note persists across sessions.
  - "With frontier Claude models, we typically give simple guidance to create memory notes," and "leave that judgment up to Claude."
  - Search plus wiki scored best and saved about 20,000 tokens per question. An oversized wiki hurt.
  - The article does **not** directly compare memory files with repository docs.

- **Claude Code auto memory** (memory docs, live): Claude "skips anything it can derive from the codebase, such as architecture, file paths, or debugging fixes. It also skips anything your CLAUDE.md files already say." The `MEMORY.md` index loads its first 200 lines or 25 KB. It is machine-local, shared across worktrees, and not loaded into subagents (except forks).

- **Memory tool** (live docs), https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool. It "supports just-in-time context retrieval". It describes a "Multisession software development pattern": an initializer session, a progress log, and a feature checklist. "Work on one feature at a time. Mark a feature complete only after end-to-end verification confirms it works." Notably, the auto-injected system text still uses "IMPORTANT: ALWAYS VIEW YOUR MEMORY DIRECTORY BEFORE DOING ANYTHING ELSE."

- **Stance on memory vs repo docs (synthesis).**
  - Committed instruction files (CLAUDE.md/AGENTS.md) hold team facts and rules. Auto memory holds per-user learnings that cannot be derived from code.
  - Both should skip what the repo already shows.
  - The Fable 5.2 guide warns that memory and notes "collect cautions over time, and the model might have written some of them itself."
  - **Scale:** Claude Code shows a warning when the combined descriptions of custom subagents pass 15,000 tokens (sub-agents docs).

---

## 8. Code review, verification, and reference notes

- **Code Review (managed)** (live docs), https://code.claude.com/docs/en/code-review
  - "By default, Code Review focuses on correctness: bugs that would break production."
  - It runs four stages: find (several agents in parallel), verify ("checks the candidate findings against the code and filters out false positives"), rank (dedupe, severity), and post.
  - Style and other concerns are opt-in through `REVIEW.md`.

- **/code-review** (live docs), https://code.claude.com/docs/en/code-review-local
  - It runs as a background forked subagent and "follows your `CLAUDE.md`".
  - "At `low`, the review reports the findings it's most confident in… From `medium` through `max`, the review broadens coverage."
  - The default cap is 32 findings. Findings carry category tags such as `correctness`.

- **Review against the spec, skip style** (**Claude Code best practices**):
  > "Don't drop the `skip style` part of that prompt. A reviewer that's asked to find problems will always find *something*. If you fix every finding, you end up with extra abstraction layers and tests for cases that can't happen."

- **Review prompt calibration.**
  - **Opus 4.8 guide**, "Code review harnesses": "only report high-severity issues", "be conservative" or "don't nitpick" lowers recall, because the model follows it literally. Recommended: "Report every issue you find… a separate verification step will do that." "If you do want the model to self-filter in a single pass, be concrete about what the reporting threshold is."
  - **Opus 5 guide** says the same: "ask it to report everything and filter in a separate pass instead."
  - **Opus 5.5 guide**: "stronger code review, with more bugs caught than on Claude Opus 5 and fewer false alarms."

- **Separate evaluator.**
  - **Harness design** (**Mar 24, 2026**): separating doer from judge is "a strong lever", but within the model's comfort zone "the evaluator became unnecessary overhead".
  - **Claude Code best practices**: a fresh reviewer "isn't swayed by the reasoning that produced the code."

- **Evals.** **Demystifying evals for AI agents** (**Jan 9, 2026**), https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
  - "agents regularly find valid approaches that eval designers didn't anticipate", so "grade what the agent produced, not the path it took."
  - "20-50 simple tasks drawn from real failures is a great start." "You won't know if your graders are working well unless you read the transcripts."

- **Library and tool-version reference notes (llms.txt, docs MCP, Context7).**
  - **No Anthropic primary guidance was found** recommending Context7 or a particular "agent builds its own library notes" practice.
  - What exists:
    - Every Claude Code docs page starts with "Fetch the complete documentation index at: https://code.claude.com/docs/llms.txt. Use this file to discover all available pages before exploring further." Anthropic publishes llms.txt for its own docs and puts the pointer in front of agents.
    - **Claude Code best practices**: "If that system has a CLI, that's usually the easiest way in… For a CLI it hasn't seen before, pointing it at `--help` is enough." MCP servers "add their tool names and instructions to the context even when you're not using them".
    - **Common workflows**: Claude answers questions about Claude Code from "the current Claude Code documentation, so they aren't limited to the version you're running." This is retrieval at answer time, not stored notes.
    - **Context engineering** (Sep 2025) favors just-in-time retrieval by identifier. **Skill best practices** say to "Avoid time-sensitive information" and to bundle reference docs that "incur no context penalty until accessed".
  - Inference, not an Anthropic statement: version-specific facts are better fetched live (llms.txt, `--help`, docs MCP) than pinned in long-lived notes that rot.

---

## 9. What could not be verified

1. **The original April 2025 "Claude Code best practices" text** ("explore, plan, code, commit", "YOU MUST" emphasis tuning, TDD loop). The URL now 308-redirects to https://code.claude.com/docs/en/best-practices, whose current text replaces it. Statements about the old post are not quoted here.
2. **The skill-creator plugin's eval and benchmark features** are taken from the local skill listing only, not from an Anthropic web page.
3. **Context7**: no Anthropic source mentions it. The llms.txt guidance is inferred from Anthropic's own docs headers. The search found no Anthropic article on llms.txt.
4. **Some blog-post quotes** (multi-agent research, harness posts, memory article, C compiler) came through a summarizing fetch tool. Short quoted phrases were returned as quotes, but the surrounding paraphrase may lose nuance. The platform-docs and Claude Code docs quotes were read from full page text and are verbatim.
5. **Pages read only in part**: the subagent docs (truncated at about 100k characters) and the skills docs (truncated before the troubleshooting sections). Agent teams docs were not read.
6. **Model names.** The live docs name models (Fable 5.x, Mythos 5.x, Opus 5.5, and others) and measured figures that are reported here as the docs state them. These figures were not checked against independent sources.

---

## 10. 15 concrete implications for a coding-agent protocol

1. **Cut always-loaded text to what the repo cannot show.** Put build, test, and lint commands, misleading spots, off-repo decisions, and twice-corrected mistakes in the entrypoint. Keep it under 200 lines. Move procedures into on-demand skills. Delete architecture prose.
   Cite: code.claude.com/docs/en/best-practices ("Only write down what Claude can't find by reading the repo"), code.claude.com/docs/en/memory ("target under 200 lines… Longer files… reduce adherence"), Components of agent memory, Nov 6, 2026 ("longer instruction files reduce adherence").

2. **Remove CAPS, MUST, NEVER and CRITICAL from policies. Rewrite each absolute rule with its scope and reason.** Current models over-apply emphatic rules and treat "never" as absolute.
   Cite: Prompting best practices ("soften any aggressive language"), Claude Code best practices ("piling on emphasis mostly makes Claude over-apply the rule"), Fable 5.2 guide ("rewrite absolute rules with their scope and reason").

3. **Move every zero-exception rule into hooks, deny rules or CI. Keep that enforced set small.** Prose rules are suggestions the model may judge inapplicable. Preferences that are hooks should go back to prose.
   Cite: Claude Code best practices ("If something has to happen every time, make it a hook…"; "If you ever find yourself at forty of them, most are probably preferences"), Steering Claude Code, Jun 18, 2026.

4. **Make "done" a runnable check, not a review ritual.** Each effort should name the command (test, typecheck, screenshot diff) that returns pass or fail. Enforce it with a `Stop` hook or `/goal` for unattended runs. Ask for evidence (command plus output) in the return.
   Cite: Claude Code best practices, "Give Claude a check to run". C compiler, Feb 5, 2026 ("the task verifier is nearly perfect, otherwise Claude will solve the wrong problem").

5. **Default to one agent per effort. Delegate only for genuinely independent, sizeable, parallel work, or for noisy output.** Do not split a coherent change into many implementer tickets that each re-gather context. Coding is less parallel than research, and multi-agent use costs about 15x chat tokens.
   Cite: Multi-agent research system, Jun 13, 2025 ("most coding tasks involve fewer truly parallelizable tasks"; "about 15× more tokens"), Claude Code best practices ("a fresh subagent… can end up *slower*… not a smarter answer"), Opus 5 guide ("Do not delegate work you can finish yourself in a handful of tool calls").

6. **Strip standing "delegate" lines from skills and agent files, and set deterministic caps.** Current Opus and Fable models already over-delegate. Use `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`, `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, and `max_budget_usd`.
   Cite: Fable 5.2 guide ("Standing instructions to delegate… remove the lines you no longer need"), Opus 5 guide, Controlling subagent spawning.

7. **Collapse the two reviewers into one fresh, read-only reviewer, briefed against the spec, focused on correctness, skipping style.** Standards checks that can be mechanical belong in linters and hooks. A reviewer asked to find problems "will always find *something*", and fixing everything adds needless abstraction.
   Cite: Claude Code best practices ("review… against SPEC.md… report gaps that affect correctness and skip style"; "Don't drop the `skip style` part"), Code Review docs ("By default, Code Review focuses on correctness").

8. **If the protocol keeps a find-then-filter review, tell the finder to report everything with confidence and severity. Filter in a separate verify step.** "Be conservative" or "only high-severity" prompts silently cut recall on Opus 4.8 and later.
   Cite: Opus 4.8 guide, "Code review harnesses". Opus 5 guide ("ask it to report everything and filter in a separate pass"). Code Review docs (find, verify, rank).

9. **Delete explicit "verify your work" and "double-check" steps, and verifier subagents for routine work.** Opus 5 and later self-verify. Extra steps over-verify at a token cost with no quality gain. Keep an independent evaluator only for work at the edge of the model's ability, or for subjective quality such as design.
   Cite: Opus 5 guide ("remove them: instructions like these cause over-verification… The same applies to legacy harness scaffolding"), Harness design, Mar 24, 2026 ("the evaluator became unnecessary overhead" within the model's boundary).

10. **Replace the mandatory spec, plan, tasks, implement chain with "spec (definition of done) then build in a fresh session". Make planning a judgment call.** Give the complete task up front and let the model run. Plan mode is for changes the human wants to review before they touch disk, not a required phase.
    Cite: Claude Code best practices ("Interview me… write it to SPEC.md… start a fresh session to build from it"), Opus 5 guide ("performs best when given the complete task specification up front and left to run"), Opus 4.8 guide ("underspecified prompts conveyed progressively… reduce token efficiency"), Common workflows (plan mode "for changes you want to review").

11. **Drop hard numeric writing limits (word caps, one idea per sentence, length limits) from agent-facing and in-loop text.** Keep at most a short readability brief for human-facing final reports. A ≤25-word / ≤100-word limit cost about 3% on coding evals and was reverted. Hard style limits make prose choppy.
    Cite: April 23, 2026 postmortem ("caused an outsized effect on intelligence… a 3% drop for both Opus 4.6 and 4.7"), Fable 5.2 guide ("a hard limit such as 'one instruction per sentence, in 20 words or fewer' can make its prose choppy"; its recommended report block uses ASD-STE100 as a style aim, not a hard rule).

12. **Use effort, not prompt words, to set thoroughness.** Run implementers at the default (`medium` on Opus 5.5). Use `low` for simple subagents (or a Haiku-class model). Raise to `high`/`xhigh` only for hard bugs, unfamiliar code, or schema changes, and remove "be thorough" and "think hard" lines.
    Cite: Claude Code best practices ("Effort is the main control… replaces most of what people used to do with prompt wording"), Opus 5.5 guide ("medium… matched or beat Claude Opus 5 at high"), Effort docs (`low`: "such as subagents").

13. **Write skills to the skill authoring standard, and prove each one earns its place.** Each SKILL.md should be under 500 lines, with a third-person what-and-when description, references one level deep, and scripts for deterministic steps. Give user-only skills `disable-model-invocation`. Run a with-and-without baseline eval before keeping a skill. Assume Claude already knows general engineering.
    Cite: Skill authoring best practices ("Claude is already very smart"; "Build evaluations first"; "under 500 lines"), Claude Code skills docs ("Every skill in the skill listing adds to your context on every turn"; baseline comparison; 25k-token re-attach budget after compaction).

14. **Keep durable state in files the next session reads, and keep history append-only.** Use a JSON feature or test list, a freeform progress note, git commits, and an `init.sh`. Hand subagent output back by file reference. Do not rewrite system text or tools mid-session: it breaks cache and preserved thinking. Treat a text-only end of turn as a report, not completion, and cap auto-continues at two or three.
    Cite: Effective harnesses, Nov 26, 2025 (JSON feature list; progress file; one feature at a time), Prompting best practices (state management; append-only history), Multi-agent research system ("pass lightweight references back"), Opus 5.5 guide (unattended runs).

15. **Re-audit the protocol at each model step and prune accumulated cautions.** Every harness component encodes an assumption that goes stale. Run `/doctor prompt-audit`, remove "never retry" and "stop at first error" notes whose reason no longer holds, and name the steps that need no approval. Fetch version-specific library facts live (llms.txt, `--help`, docs MCP) rather than storing them in long-lived notes.
    Cite: Harness design, Mar 24, 2026 ("Every component in a harness encodes an assumption about what the model can't do on its own"), Harnessing Claude's intelligence, Apr 2, 2026 ("what can I stop doing?"), Fable 5.2 guide ("Keep caution from piling up"), memory docs (`/doctor prompt-audit`), Components of agent memory ("Memory can also drift").
