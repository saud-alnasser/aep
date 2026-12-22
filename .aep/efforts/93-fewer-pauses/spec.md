---
status: implemented
title: AEP 5.8.4, one yes keeps work going
effort: high
build: 1
merge: human
bypass: never
allow: []
time: "2h (five scripts and hooks with tests, two review rounds since the guard is touched, the suite twice at nine minutes; the last three efforts took about 1h 15m each and this one is larger)"
reviewed: fc550beb6e064f6e8a8c0c080a090aa349be23d2
rounds: 2
review: "two rounds, the second adversarial: 13 Important and 10 Nit found, all fixed with tests; none open"
took: 1h 23m
---

# Outcome
A person answers once what an effort or a vision may do, and the work goes on to
its merge without coming back for what that answer covers. It holds for a vision
and all its efforts, and for a single effort alike. Agents judge; scripts only
state facts and hold the few yes-or-no conditions that guard a merge.

# Context
The human: "find the best way to increase automation regarding permission pauses
for both a vision and it's efforts or a single effort, not only that also
approvals; i want to increase autonomy of agents in the best way and things that
get's it stuck are checked and passed mechanically", and of the hook on ending a
turn: "agents are better than scripts in working so be careful there".

Counted by matching words in 111 sessions since 2026-12-12: about 100 turns ended
on a yes-or-no question, 15 asked for a permission in a dialog, 12 calls were
refused by auto mode, and 12 by the runtime's check on deletes. Efforts opened by
a vision's own threads without `vision:` had none of its grants.

# Constraints
- The guard lets nothing through that it refuses today, and no agent writes its own grant.
- A hook on the end of a turn states facts and asks; it never orders a step, sends
  back at most once a turn, and only where the human's yes is on file.
- A check that ran and failed is never passed over.
- A question already printed by a 5.8.3 installation is still understood.
- Nothing private from another repository in this one.

# Checks
- [x] One question grants merging, passing a check that cannot run, and small product decisions, for a vision and for a single effort, and the hook writes all of it from the pick; the 5.8.3 wording is still recorded: `grants` section: the pick writes merge, bypass and product; 5.8.3's wording is recorded too
- [x] The same answer can be kept as the usual one for a project's new efforts, never for more than one project; `aep open` puts it into the spec, naming where it came from, and a spec's own answer wins: `standing` section; `strayAnswers` names a usual answer in any other file
- [x] One effort of a vision can have its own answer, stricter or wider, which wins over the vision's in the guard and in `aep`: `grants` section: guard and `aep` agree on stricter, wider and given back
- [x] A vision's efforts can be started all now, later or one by one; one started by itself asks nothing; an effort that ran by itself joins a vision, gains its yes, and is told how to fit it: `belongs` section: joined, committed, told what it may do and what is left to fit; start.md and orchestrating.md say the three ways
- [x] The last message of a vision or an effort asks what needs the human, each with what it is for, and lists the small decisions made: the report and landing pages, read by the `launch` and `effort` sections
- [x] An answer given in one repository's session for an effort in another is written there; `aep land` waits for the forge to see its own push: `grants` (`--elsewhere`) and `no-credit` (the forge late by a few answers) sections
- [x] An effort opened from a session that runs a vision, or that was started for one, gets `vision: <slug>` from the script; `--vision none` keeps it out; where a vision runs here and the effort has no link, open says so: `belongs` section
- [x] A session in an effort's worktree, and `aep open`, say what it may do without asking and where that came from: `belongs` section, the session hook and open's own words
- [x] A turn that ends on a question under the human's yes is sent back once with the facts and may still end; without a yes, or after being sent back, or with work in the background, it is left alone. This holds in a vision's own session too: `think-again` section
- [x] A check only the human can run does not hold up a merge under their yes for it, stays unticked, and is listed as waiting for them after the merge: `to-try` section: merged under the yes, listed after, gone once tried
- [x] `aep land` passes a required check that never started for want of credit, only under `bypass: allowed`, only where the repository's own gate passed on that head, and records why; any other failing check comes back in its service's own words, for the agent to judge: `no-credit` section: paid, failed, reviewed, unreported and other-rule cases; other services' words come back
- [x] `heartbeat:` in the human's `.aep/settings.local.md` wins over the vision's, and `vision-threads:` there limits what a beat launches, naming what it holds back: `catchup` section
- [x] A vision's heartbeat names its efforts that lack a yes they will need, in one place: `catchup` section
- [x] The pages say it: decide what can be undone and record it, ask once for what cannot; a fresh stronger agent tries once after three failures; edits and deletes are written so the runtime's check can read them: grants.md, verify.md, runtimes.md, claude-code.md
- [x] `specs.md`, the changelog and `verify.mjs` cover all of it, the whole suite passes, and `aep check` has no failure: 60 of 60 sections, `aep check` 0 failures

# Out of scope
Switching off or steering the runtime's own safety check. Showing screens after a
merge instead of before. Changing the other repositories.

# Decisions
- No yes for AEP upgrades in every project, though it was built: the human said "aep is general and can be in many projects i don't own".
- A script proves only GitHub's own unpaid check; for any other service the agent reads it, since each words it differently ("billing is not just github").
- An effort that joins a vision keeps a yes it already had and gains the vision's; `--own` changes that.
- Another repository's question names its main checkout's path, so the human sees where the answer goes.
- The human's "Ask me each time" for one effort holds when it joins a vision that says yes; the review showed it lost.
- `aep land` passes an unpaid check by itself only where nothing else holds the merge, since `--admin` passes every rule at once.
- Heartbeat and thread limit are the human's: "in the local settings of aep that is gitignored". No limit by default, as before.
- Leaving a vision keeps an answer the effort has of its own, and `--ask` is written down: the second review showed both lost.
- The two faults found by the thread that upgraded the other projects are fixed here, as the human prefers.

# Needs you
