# Agentic Engineering Protocol (AEP): specification

**Version:** 5.15.0
**Status:** Normative for what AEP ships; descriptive of why. It supersedes 4.x in full.

This document defines AEP: what it is, what it ships, how a repository and an
agent use it, and how it is distributed and verified. Everything under `src/` is
an implementation of it. `src/scripts/verify.mjs` asserts the mechanically
checkable parts.

## How this specification evolves

1. Every change to AEP conforms to this specification or amends it in the same
   change.
2. Where the two disagree, a human decides whether the implementation or this
   document is wrong. Neither is resolved silently.
3. A checkable claim added here gets an assertion in `verify.mjs` in the same
   change.
4. Amendments bump the version above, and `release.mjs` stamps every shipped
   artifact that changed.
5. At each major model release, every component is re-examined for whether it
   still earns its cost, using `aep usage` (section 13). A component encodes an
   assumption about what the model cannot do; when the assumption expires, the
   component goes.

---

# Part I: what AEP is

## 1. Purpose

AEP is a filesystem protocol for engineering work done by AI agents with a
human. Its state is plain Markdown and a few Node scripts under `.aep/`, the
same for every agent and runtime. It exists to make agents produce their best
work with the least waste: the human gives vision and judgement; the agent owns
design and implementation; a few rules keep the work safe, reviewable and
reversible.

## 2. Principles

1. **Stand beside the agent.** AEP guides and guards; it does not script. A
   capable model given the goal, the context and the constraints outperforms
   the same model given a procedure. Every instruction AEP ships must earn its
   tokens.
2. **Few strict rules, enforced by machinery.** A rule that cannot bend is
   enforced by a script, a hook or a tool limit where the runtime allows;
   prose carries the reason. Everything else is guidance the agent weighs, and
   what a current model does unasked is not written down.
3. **Questions up front, autonomy after.** The human is asked about vision,
   taste and limits once, at the start. That interview is about the goal, an
   overview in plain words; a technical question is put only where its answer
   changes what they get, and as that. During the run the agent decides and
   records; it stops only for the three cases in rule 6.
4. **One owner per effort.** Coherence comes from one mind owning the design.
   Helpers are the exception, used where they pay.
5. **Done is evidence.** Verification is runnable checks and their results, not
   ceremony.
6. **Knowledge is written once.** What an agent learns about a tool, an area or
   the human goes where the next agent finds it without searching, scoped to
   who shares it.
7. **Proportionality.** Ceremony scales with the change. A five-line fix has a
   five-line spec.
8. **Attention is the currency.** The human's attention is the scarcest thing
   spent. The interview gets it first and is never cut short for this; after it,
   what reaches them is worth it, is asked once, and is quick to answer.

## 3. Evidence behind the design

AEP 5 was designed from measurement. On one project running AEP 4 (18 sessions,
929M weighted tokens): sub-agents spent 80% of tokens, and each spent about 32k
tokens orienting before its first product action; one UI effort cut into 62
tickets for implementers barred from design decisions spent half the total, and
the design one agent then made alone was approved in minutes; sessions with zero
or one sub-agent cost 5 to 9M; worktree removal failed on Windows long paths 166
times. Across five other projects, ceremony outweighed small changes, tickets
were mostly pasted verification output, UI was specified as layouts and then
redesigned, and tool notes were copied between repositories.

From those runs, AEP takes its principles: short always-loaded instructions;
no emphatic absolutes; hard rules in hooks; sub-agents only for large
independent or read-only work and never to double-check; verification by
runnable checks with evidence; one fresh reviewer; interview, then build; prune
scaffolding as models improve.

Release 5.6 follows two later sources, read in full on 2026-12-20:
*Rethinking Claude Code best practices*
(https://claude.dev/blog/rethinking-claude-code-best-practices/) and the best
practices page of the Claude Code docs
(https://code.claude.com/docs/en/best-practices). Both say that the practice
moved from the prompt to the setup: the model judges and the harness enforces;
an instruction names only what reading the code would not show; a check that
returns pass or fail, run by something the agent cannot skip, is worth more
than any request; and review, helpers and reasoning effort are spent where
they change the result. The docs page is kept current, so this repository's own
rule has each change to what AEP asks of Claude Code checked against it as it
stands that day; the post is a dated snapshot.

The measurements were taken from real sessions with `aep usage`, and the
effort that recorded them is in this repository's history (#67).

---

# Part II: the files

## 4. Layout

```
.aep/
  protocol.md                          AEP's
  skills/<name>.md, skills/<name>/<page>.md
  agents/<name>.md
  templates/<name>.template.md
  scripts/*.mjs
  settings.md                          the repository's settings and preferences
  rules/  contexts/  references/       the repository's
  visions/<slug>.md
  efforts/<number>-<slug>/spec.md      plus optional notes/ and evidence/
  product.md                           the product's own vision, optional
  board.mjs                            the board's project hook, optional
  index.md                             derived
  settings.local.md                    one person's own, gitignored
  scratch/  worktrees/                 per clone, gitignored
  .gitignore                           AEP's, always there
```

The user-scope home is `$AEP_HOME`, defaulting to `~/.aep/`. It holds
`settings.md`, `references/`, and optionally `labels.json`, the human's own label
set, which wins over the shipped one, `words.md` (11.12), `reports.json` (11.18) and `cache/` (11.9), each made
when first used. It belongs to the human and is shared by every
project on the machine.

### 4.1 Settings

A setting or a one-line preference lives in a file of one name and one shape in
three places, read in this order, the later winning:

| File | Whose |
| --- | --- |
| `~/.aep/settings.md` | the human's, in every project |
| `.aep/settings.md` | the team's, committed |
| `.aep/settings.local.md` | the human's, in this project, gitignored; read from the main checkout, also by a worktree |

The frontmatter holds values; the body holds dated one-line preferences, which
the session hook shows in the same order (18). What each file may set:

- `tracker`, `base`, `setup`, `quick`, `gate`, `long`, `long-when`, `stack`, `outside` and
  `long-paths` only in `.aep/settings.md`. `gate`, `long`, `long-when`, and the `outside` the
  guard goes by, are read from the base branch's copy. The guard takes `base` as committed there, and asks
  before a push to that one and to any the working copy names.
- Tests have three speeds: `quick`, what runs after each fix; `gate`, what a finished change
  has to pass (13); and `long`, what takes longer than a gate may. `long-when` says when the
  long ones run: `landing`, before each effort lands, also where it is unset, or `nightly`,
  on what landed. What a merge does differs by project, production in some, so an install,
  and an upgrade that finds them unset, works it out from the repository and asks one
  question with a recommendation (19).
- `runtime-setup`, `disk-floor`, `disk-warn`, `builder-worktrees`,
  `trim-after`, `output-warn` and `pages` in any. The seed leaves these as comments, since a value in the
  team's file wins over the human's home.
- `model`, the default tier, in the project's two.
- `cap` in any: the home sets it either way, the others only lower it (11.9).
- `heartbeat` in any (11.14), and `vision-threads`, how many threads one vision runs at
  once (none set: every ready effort): the human's usage, so theirs to set. Their
  `settings.local.md` wins over a vision's own `heartbeat:`.
- `default` and `models`, the roster, only at home.

- `new-efforts` only in the human's own `.aep/settings.local.md`: their usual answer
  for what a new effort here may do (`go-on`, `merge` or `ask`), written by the hook
  that hears it (18). `aep open` puts it into the spec of an effort no vision answers
  for. There is none for every project: AEP runs in some that are not theirs.

No other setting gives a grant (`merge`, `bypass`, `product`, `allow`). What a file may not
set, and a name no setting has, is ignored; `aep status` and `aep settings` name
it, and `aep check` warns. The shared board (`aep board`) is built without the
local file, so nothing in it, a lowered cap included, reaches the page.

`aep settings` prints each value in force with its file. `settings --move` moves
what releases before 5.7 kept in `rules/version-control.md` and
`rules/agents.md` into `.aep/settings.md`, each with its comment, leaving the
rules their own words; what `settings.md` sets already stays. `--move --home`
renames `~/.aep/profile.md`, byte for byte, and refuses while a 5.x repository
below 5.7 stands beside this checkout (or under `--repos <dir>`), since it reads
only the old name. Each is a dry run until `--apply`, and a second run finds
nothing. Until 6.0 the old places are read where the new ones do not say.

## 5. Ownership

| Owner | Paths | Upgrades |
| --- | --- | --- |
| AEP | `protocol.md`, `skills/`, `agents/`, `templates/`, `scripts/`, `.gitignore` | replaced verbatim |
| the repository | `settings.md`, `rules/`, `contexts/`, `references/`, `visions/`, `efforts/`, `product.md`, `board.mjs` | never touched |
| derived | `index.md` | regenerated |
| the clone | `scratch/`, `worktrees/` | script-managed |
| the human | `settings.local.md` | never touched, committed or indexed |
| the human | `~/.aep/` | never touched by the installer |

Ownership is a fact about location. A repository file cannot stand at a path AEP
ships; `aep check` reports one. A local variation of AEP's behaviour is a rule.
Every install and upgrade writes `.aep/.gitignore`, and `aep check` fails where it
is missing, does not cover `scratch/`, `worktrees/` and `*.local.md`, or where git
tracks a `*.local.md`.

## 6. Frontmatter

Every Markdown file under `.aep/` except `index.md`, the settings files, which
always apply, vision files and effort files
carries `use-when:`, a trigger of 4 to 40 words naming the moment the file
applies. A reference also carries `version:` (the tool version it was verified
against) and `source:` (where), and may carry `tool:` (the package name, when it
differs from the file stem). `protocol.md` carries `version:`. A context or rule
may carry `paths:` globs.

## 7. Links

`[[path]]` names a file under `.aep/` without its extension. A link that does
not resolve is an error, except a link into a path retired by an earlier release,
which is a warning naming its successor.

## 8. The primitives

| Primitive | Holds | Written by |
| --- | --- | --- |
| protocol | the rules, decision rights, loop, layout | AEP |
| skill | a capability an agent invokes, with pages loaded when they apply | AEP |
| agent | a helper's role and return shape | AEP |
| template | the shape of a new file | AEP |
| rule | what must be done in this repository; may tighten the protocol, never loosen it | the repository |
| context | what to know about an area and where to look; facts, never instructions | the repository |
| reference | how a tool behaves here, pinned to a version | agents, via learn |
| vision | a vision, done-checks, taste, non-negotiables, and an effort map | the vision skill |
| effort | one change: a spec, and its branch | the effort skill |
| settings | values, and one-line standing preferences (4.1) | agents, on the human's word |
| product | optional: the product's own vision, above the milestone visions | the human, or the vision skill with them |

---

# Part III: the protocol

## 9. The rules

`protocol.md` states exactly six rules, each with its reason, and calls
everything else guidance.

1. **The repository wins.** Source, config, tests and history are the truth;
   AEP files describe them. Read before claiming; state what was verified and
   what is assumed.
2. **The human owns merge, push, publish and product scope.** The agent may
   commit, branch and rebase locally, and push the effort branch and open its
   draft pull request where `rules/version-control.md` allows.
3. **Writes stay inside the project**: the checkout, its `.aep/worktrees/`, a
   worktree the runtime gave the effort, the AEP home, where the project's own
   tools write, and the OS temp dir through its API. Another repository is read,
   never written.
4. **One effort is one branch, one worktree, one thread, one pull request.**
5. **Done is evidence.** Every check is ticked with what proved it.
6. **Stop only for** a change to product scope, a change to an existing public
   contract or to data at rest, or an irreversible outward act. Everything
   else is decided and recorded; work that needs more reasoning effort than the
   cap runs at the cap and asks for a raise without stopping (11.9).

Shipped agent-facing text uses no all-caps MUST, NEVER, CRITICAL or IMPORTANT,
and no posture that forbids the agent from deciding. Current models over-apply
emphatic rules; the reason does the work emphasis used to.

## 10. Decision rights

| The human decides | The agent decides |
| --- | --- |
| vision, users, scope, taste, non-negotiables | architecture, design and UI, naming, structure |
| what done means for the vision | how to build and test it, in what order |
| merging and releasing | whether a helper is worth its cost |
| the cap on reasoning effort | each effort's level, within the cap |

The agent asks about the left column up front, and after that only when rule 6
stops it, and records its
significant right-column choices in the effort's `# Decisions`. No agent runs
above the effort cap or raises it (11.9).

## 11. The loop

```
/aep:vision  interview -> vision -> effort map -> launch each effort in its own thread -> collect
/aep:effort  spec -> build -> verify -> review -> close
```

### 11.1 Vision

The vision skill interviews the human about direction, done, taste, non-negotiables
and limits, in at most two rounds, every question carrying a recommended answer,
skipping what the repository, the request or the settings already answer; where only
trying can settle something, it offers a prototype first (11.16). It
writes `.aep/visions/<slug>.md` (one page) and an effort map: PR-sized,
coherent efforts with dependencies, never one design split across efforts, the first of
them the thinnest whole the human can try. Once that works, and then every three or four
merges, the vision shows the human the latest version, with the one question whether it is
still right, while the work goes on (11.17). It
states the map and asks one launch question: what its efforts may do by themselves
(the vision file's grants, which hold for every effort naming it), and whether to start
all that are ready now, later, or one by one. Later, it stops, and
`/aep:vision <slug>` or `/aep:vision #<parent issue>` starts it, as it
resumes one in any session. One by one, the human starts each with `/aep:effort
<slug>`: the interview was the vision's, so it asks nothing, has the vision's grants,
works, and reports to the human. An effort that ran by itself joins a vision with `aep
open <effort> --vision <slug>`: it keeps its number, branch and pull request, gains the
vision's grants, unless the human had said no to it alone, which `grants: own` then keeps;
`--vision none` takes one out, and an answer of its own stays its own; `--ask` writes the
human's wish to be asked as `merge: human` and `grants: own`. Its agent fits it: a row in the map, and its outcome, constraints
and checks in line with the vision. An effort is ready when every dependency, in the
map and as a blocked-by issue, has merged (or, where the vision file grants
`allow: [stack]`, closed and stacked on), nobody has claimed it (its sub-issue assigned, or a pull
request open), and it is not nearly the same work as a running effort (below). For each ready
effort it drafts the spec, runs
`aep open` from the main checkout, and starts one thread or session in the
printed surface running the effort skill, using the runtime's native mechanism:

| Runtime | One effort runs as |
| --- | --- |
| T3 Code | a top-level thread bound to the effort's worktree and branch (`t3_thread_launch`, `existing_worktree`) |
| Claude Code, the app or a terminal | a background session of Claude's own in the surface (`claude --bg`), which takes messages |
| a Claude project | a thread the project's own conversation starts, on this computer, from a `Start:` line of the vision's report |
| any other | the vision session itself, one effort after another |

`aep launch <effort>` gives what the app at hand needs (13), so the app starts and follows
the threads its own way, and AEP keeps what no app has: the plan, the grants, the checks and
the merge. In a Claude project the conversation that starts the threads runs in Anthropic's
cloud and reads nothing here, so the vision's thread plans and names what to start, and the
project starts it and passes each report back. `aep project` prints the
project's instructions, that conversation's `AGENTS.md`: what the folder is, how work goes, how the human is shown things, and how it uses its cards.
A card is a page of AEP made for that conversation, which reads nothing on this computer; `aep project --cards`
writes them from the real files, never by hand (13): one for the project, one set for the release of AEP it runs, so
that projects on different releases each have the right one, and one for the human's settings. They inform and
never order, since running threads is the project's own work, and what a start or a report needs stands in that report.
A card reports a permission and is none: AEP reads each where the human's answer was written.
Each thread is given the same instructions, so they name which of the two they speak to.
The Stop hook keeps both current, since Claude fills in no placeholder and reads no file of this computer. As a turn ends
in a thread a project started, it has the thread hand over the instructions, with the cards, where the project was told
nothing of AEP, and once where what it was told is from before the cards. AEP's part of the instructions opens with a stamp
and ends with a line that says so. Where the saved ones are this folder's and have another stamp than today's, a thread hands over the new text
as a file, to take the place of AEP's part alone: once, and a second and last time a week later where a thread that began since shows it was not saved. The
human's own words are around that part, are never repeated, and change no stamp. Where the instructions speak of cards, it compares
the stamps the conversation named as it started the thread with today's cards, and has the thread send, as files, those
that differ. So a setting changed by hand is found as the next turn of any thread ends, and one changed while none runs by the
next thread. What was sent since the thread began is what the conversation has; before that, what it named: a card sent earlier
and still not named was lost, and goes again. Where no card is named at all, one goes once a week.
A project may keep cards of several folders, and a thread there works in one. So `cards.json` in the AEP home holds, for each
Claude project, the folders whose cards it was given, with each card's stamp and release. As a turn ends with nothing of its own to send, a thread
looks at the one other folder that was looked at longest ago, each at most every six hours, and sends its card where that is another by
now, with that release's cards where they are new to the project. Six cards had stayed at an old release that way.
The guide says which threads are finished, and can be resolved, and which only wait.
A thread there gives AEP's reports in Markdown, for that conversation to draw from, since it opens no page, and puts its questions there too: only a grant is asked in the thread.
The instructions say that no cloud thread is used, which no setting of a project forbids.

A thread there names a fault of AEP's own, where AEP does other than its pages say or stops work they let through, in one line of
its report, `AEP fault: …`, with nothing of the project in it; the conversation passes it on where the human's own settings say. Where
they name no place, it may become a public issue (11.18). What slowed an effort and is the project's own is a `Slowed by:` line, whose fix the
conversation hands out without the human. Told that a release is out, a project upgrades itself with `/aep:manage` at a
pause between efforts, asks nothing on the way and names in its report what is the human's; it merges under that project's own grant, and each
open effort takes it in at its thread's next pause.

**One session runs a vision at a time.** `aep take <vision>` says that this one does, in this
app, and names whom to tell where another did. From then on the old one launches nothing and
the next beat of its timer says to end it. An effort already at work stays in the thread it
has, and goes on from its own files wherever it is opened next. So a project moves between
apps with `/aep:vision <slug>` in the other one, and nothing is done twice.

Where the provider supports a completion condition (Claude Code's `/goal`), the
launch prompt starts with one built from the effort's checks, which an effort that can only
wait also meets: else each stop sends it back to work with nothing to do. A met goal is
cleared, so in T3 Code the message that wakes the thread, and the vision's answer to a "needs:"
(`launch --goal`), set it again; Claude Code runs no command from another session's message,
and there the notice that a session stopped does that work. Claude Code takes
the whole message after `/goal` as the condition and refuses more than 4,000
characters, so the prompt stays short and the brief lives in the draft spec and
the vision file; only a message sets a goal, never the effort itself. Every
launch links back to the vision session and tells the effort to report there as
its last action, whatever the outcome: under T3 Code, `delegatedFrom` with the
vision thread's environment and thread ids, and a queued `t3_thread_send` to
that thread; in Claude Code, a message to the vision's session, which also asks once to
be told when the effort's session stops, in place of a timer. A
later answer sent to an effort carries the same report-back. The vision is the
effort's commander: the effort, launched or taken over, sends it what it needs
mid-run and carries on; the vision answers from the human's grants in the
vision file, or asks the human once and records the answer there. Under a grant
the effort reports once `aep land` has closed it and again once it merged. The
vision session waits without polling and keeps a heartbeat (below) where its app does not
itself say when a thread stops: it ends its
turn and a message or a beat wakes it, it begins every turn by reconciling from `aep status`, the
forge and the threads rather than from the message that woke it, and
`/aep:vision <slug>` picks it up if a thread dies before reporting. Each
effort owns its pull request: under T3 Code, which links a pull request to the
thread that creates, watches or merges it and settles that thread on merge,
the effort's thread does all three and the vision none. The vision file holds
the plan and the grants, never progress, which `aep status` derives. It
launches efforts as their dependencies close, answers
what it can, batches what only the human can answer, wakes the efforts that
waited for a merge, and runs until every effort has merged
(`merge: auto`) or is ready for the human to merge (`merge: human`). It ends, as an
effort by itself does, with one message: the result against the done-checks, what needs
the human, each asked as a question with what it is for and a recommendation, and the
small decisions made without them, each with how to undo it.

The vision thread runs at medium reasoning effort and starts each effort's
thread at its spec's level, or at the cap where the spec is above it, and puts
the ask to raise the cap to the human (11.9). A vision file's `product: vision` grants the
vision and its efforts the small product decisions inside it (what an effort shows, says
or lets a user do, within its vision and done-checks): the effort decides them as the
human would, the vision those that touch several, the effort records each with its reason under `# Decisions`, and
the next report lists them so the human can reverse any; scope beyond the
vision and its done-checks stays the human's. While efforts run, the vision
thread keeps a heartbeat (11.14), except in Claude Code and in a Claude project, which tell
it when a thread stops. Before each beat's report it notes every
thread's state, relays what landed (reports, whom a merge wakes, the board)
and launches what became ready.
Every effort has creative freedom inside its outcome and may propose one thing
more under `# Proposed`, built so it can be dropped and shown in a demo. Each
costly step runs once, where it tells most: `quick:` between fixes, one
full gate on the final head, the long tests when `long-when` says.

**Needs and overlaps.** An effort *needs* another where it cannot be finished without
something that one makes, which the map and the wait name. Two efforts *overlap* where both
change some of the same files; that is no reason to wait. They run side by side, and
whoever lands second merges, keeps both intents, and writes under `# Decisions` how it
settled what conflicted. Nearly the same work is the exception: at least four files in
common, and half of the smaller effort's or more, is named once by the catch-up, for an agent
to join or order the two. Before waiting, an effort does all that does not depend on the
need, and asks whether the piece can be copied in, cut loose to land first, or done after as
a follow-up. The effort skill's `waiting` page is the whole of it.

A new vision runs `/aep:reframe` once, in its interview and before the map
(11.10), and links `product.md` where it exists (11.12). The iteration kit
is the project's, one that grows: where there is none, the map proposes an
early effort that starts it, and otherwise efforts that build a new system add
the tools it needs (11.11).
After every merge the vision thread runs `aep board` (13) and republishes the
page wherever the human asked to see it, or, for a live board, writes its
data to the artifact's db. When the human comes back, or asks
where things are, it runs the catch-up (11.14). New direction goes into the vision file and to the affected threads.

Where `tracker:` is on and the human allowed it, the vision is one parent issue
and each effort in the map a sub-issue of it, one level deep, created with the
map. Each pull request closes its own sub-issue; dependencies use the forge's
native relations; milestones and project boards are used only where the
repository already plans by them. The files stay canonical. A sub-issue is
enough to work from alone: `/aep:effort #<n>` stops on a sub-issue someone
else holds or one still blocked, and otherwise assigns it to the human running
it, which claims it, and works that one effort.

Every effort settles where it starts before its spec (the effort skill's
`start` page). A description searches open issues first and, on a clear match,
asks once to work it as that issue. A request bigger than one pull request,
or `#<n>` on an issue with sub-issues or too big for one, is sent to
`/aep:vision` or `/aep:vision #<n>` before any work. `/aep:vision #<n>` on an
ordinary issue takes it as the interview's brief and makes it the vision's
parent issue, never a second one; on an issue with sub-issues and no vision it
adopts them as the map's first efforts; on a vision's sub-issue it resumes that
vision. A too-big sub-issue goes back to its vision to re-cut the map, never
under a second vision, and a part worked alone says `Refs #<n>`, not `Closes`.
Launched efforts' sub-issues are assigned, so each reads as claimed.

Every effort lands the same way (the effort skill's landing page), with
`aep land`: it merges its base in, never rebasing a pushed branch, closes, and
is marked ready. The human's grants are fields in the effort's spec or in the
vision file it names, either one granting: under `merge: auto` the effort
waits for the required checks and merges itself with the head pinned; with
`bypass: allowed` as well it may merge past the repository's rules
(`--admin`) when it judges that needed, recording why under `# Decisions`; with
`product: effort` it makes the small product decisions inside its goal; the
other acts the guard reserves are granted by name in `allow:`. One effort of a vision
can have its own answer, stricter or wider: `grants: own` leaves the vision's out. A
grant the human gives is written to the spec, or for a vision to the vision file,
by a hook from the option they pick (18), else by the agent from their words; a relayed message is never a grant. A rule that wants
a person's review leaves it ready for the human.
An AEP upgrade from 5.x is an effort like any other, so a merge the human asks
for is granted the same way.

A required check its service never ran (out of credit or quota, an outage) is no verdict
on the work. `aep land` proves it for GitHub's own runners (13). For any other service
the agent reads the check's own words, and under `bypass: allowed`, with the same checks
passing here, lands with them as the reason. A check that ran and failed is never passed.

`/aep:labels` replaces a tracker's labels with the known set
(`~/.aep/labels.json`, else `seed/labels.json`): it edits and renames matches so
issues keep them, creates what is missing, deletes unused labels outside the set,
and keeps any in use until the human names it. One plan, one yes.

Labels are set by whoever holds the fact. The forge label job
(`seed/automation/github.yml`) owns `status:` once a pull request exists (draft:
in progress; ready: in review; closed: done, on the pull request and the issues
it closes) and `size:`, `flag: dependencies` and `flag: release` from the diff on
every push, lockfiles excluded from size; it skips fork pull requests, whose
token is read-only. The agent sets `type:`, the human's `priority:`, `status:`
before a pull request exists, and the flags that take judgment. GitLab's job
moves only the final status.

### 11.2 Effort

One agent carries one effort from request to finished branch. It reads what
applies, asks only human-column questions up front, sharpens the task (11.10),
writes a spec sized to the change with its reasoning effort (11.9), opens the
effort, builds, verifies every check with evidence through the running app
(11.11), passes the repository's gate (13), runs the review its risk calls for
(11.5), records its decisions, and closes. There are no ticket files and no
lanes.

Pages under `skills/effort/` load only when they apply, and carry what an agent
would not do by itself: AEP's own mechanics, and the few habits that still pay
to state. General craft a current model brings unasked has no page. What the
five pages retired in 5.6 held beyond that lives on two that stayed. `verify`
has tests first (a check that can be a test is written before the code, seen
to fail, committed, and not weakened to pass) and the root cause after a fix
that did not hold; `sharpen` has prototypes, and `landing` has conflicts.

Seven habits come from how the current models work best. A picture stays a file
that is handed on, never a description. Sources that disagree are listed before
anything is built. What a request to change something does not mark stays as it was. Visual
work gets a rough version early and at most two passes over it, each kept
only where it beats the last. Speed work is measured, fixes the biggest cause,
and keeps only what is clearly faster. A time to aim for sets the pace and
closes no check (11.3). A drive page lists the controls of an app that only a mouse
and keys can reach.

### 11.3 The effort spec

Sections: `# Outcome`, `# Context` (optional), `# Constraints`, `# Checks`,
`# Out of scope`, `# Decisions`, `# Needs you`. Frontmatter: `status:` (`draft`,
`accepted`, `implemented`), `merge:` (`human`, the default, or `auto`),
`bypass:` (`never`, the default, or `allowed`), `allow:` (the other acts the
human granted, by name: `force-push`, `push-base`, `push-tags`, `publish`,
`release`, `write-outside`, and `stack`; `aep check` rejects any other name),
`product:` (`human`, the default, or `effort`), `grants:` (`own` or `vision`, where the
human answered for one effort of a vision),
`effort:` (`low`, `medium` or `high`; `aep
check` rejects any other value), optional `vision:` and `builds-on:`,
optional `reviewed:` and `rounds:`, the review record `aep review` writes
(11.5), and optional `stage:` (`plan`, `build`, `prove`, `review`, with an optional round
as `review 2`, or `land`; `aep check` rejects any other value), `title:` (its name, 11.15),
`heartbeat:` (11.14), `time:` and `took:` (below) and `measures:`, a measured effort's numbers, each
`{ name: legality, value: 95%, at-least: 90%, run: nightly 12-20 }`, with
`at-most:` for one to keep down and the run it came from. `aep check` rejects a
measure whose value and target are in two units or start with no number. The
older one-line `measure:` is still shown. A vision
file carries `merge:`, `bypass:` and `allow:` too, granting for every effort
that names it, and may carry `product:` (`human`, the default, or `vision`) `cap: { level: … }` (11.9), `title:` (11.15) and `heartbeat:` (11.14). An optional `# Proposed` section holds the one extra the
owner chose to build, with its demo. A check is a
Markdown checkbox, ticked as `- [x] <check>: <evidence>` in one line. A check
only the human can run is written `- [ ] human: <check>`: with `product:` granted it
stays open and holds up no close or merge (one check at least is the agent's, and ticked), and once merged it is kept as waiting for them
until `aep tried <effort>`; without, it goes under `# Needs you` as a step for them. A
reviewer flags one an agent could have run. 4.x specs
remain valid history.

**Time.** A spec sets the working time it aims for in `time:`, estimated from what
finished efforts of its level took (`aep time`), or as the human gave it. No model
keeps the time: the guard hook, which runs on an agent's calls anyway, counts the
time between those made in the effort's folder where it is under ten minutes, however
many agents work, and writes once a minute at most to `.aep/scratch/<effort>/time.json`.
The owner is told twice, at three quarters and once it is used, and only while a check
is open. Codex, Antigravity and Grok Build count the same through the bridge; the last
two take no word beside a call that goes on, so there the count is only read.
The estimate is there to be met, and giving one is required both times it matters. The
guard refuses a commit to an open effort whose spec has no `time:`, and one made once the
time is used while a check is open, with the one command that settles it: an estimate and
why. A command that sets the time and then commits goes through, and the work goes on; a
commit is where it is asked since one comes early and nothing is lost while it waits. A
builder's own worktree is not asked, nor a repository whose AEP is older than 5.8.2, which the
plugin reaches before its upgrade does. An
estimate is honest: the agent's own working time, with nothing added to be safe. A first
one more than half over the middle of three or more finished efforts at its level is told
so, and `aep time` says where estimates here run high or low, by what each effort first
set and then took.
`aep time <effort> <new time> --why "<why>"` moves it, and the spec keeps every time
that was set: `"2h, then 4h (the provider changed its API)"`. `aep close` writes what
was counted to `took:`, which the next estimate starts from, with what moved the last
three that passed their first time. The board, the catch-up
and the landed report show it. It closes no check, and drops none; one the human gave
stays first in the spec, and the report says it was passed. Where a runtime runs no hook, nothing is counted, and the
spec has its `time:` alone.

### 11.4 Helpers

| Helper | When | Agent |
| --- | --- | --- |
| scout | a wide read-only question that would flood the owner's context | `scout` |
| lookup | a fact written in a place the owner can name, whose fetching would flood that context | `lookup` |
| reviewer | the built effort needs eyes that did not write it (11.5) | `reviewer` |
| eye | 3D work, a mockup or a lasting proposal, before the human first sees it; any other new or redesigned screen, its reading (11.6) | `eye` |
| builder | a large slice with its own files and checks and no shared design decisions | `builder` |

At most three at once, each at its level (11.9). Never for work a handful of tool calls finishes, to
double-check the owner's work, per checklist item, or to design; an eye only says what it
sees. A builder works in the effort's surface on files it owns and does not commit; the
owner commits. A lookup quotes what it finds with its place and judges nothing, so the
sender can check it and the cheapest model can do it; what needs a judgement goes back, or
to a scout. The reviewer, the eye, the scout and the lookup only read: where the runtime can deny
an agent tools, theirs deny the tools that edit files and start agents, so the
limit is not only a request.

### 11.5 Review

How much review a change gets follows what a mistake in it would cost: none for
docs, copy or settings whose every check a machine ran (`review:` says so); one
round for any other change; a second when the first led to a fix for an
Important finding, or the change touches what `rules/review.md` calls risky.
That rule may ask for more or less, and so may the human.

One fresh reviewer judges correctness first and standards second, reports every
Important and Pre-existing finding it believes and at most five Nits, each with
the line it opened, and skips what linters enforce. A test weakened to pass is
an Important finding. The owner validates each finding:
fixes the real ones, declines the wrong ones with a reason, and routes
out-of-scope ones to `# Needs you`. A second round, where there is one, is a second fresh reviewer
over the fixes, adversarially (11.13), on the
roster's default with a fresh context, a specialist only where a roster trigger
brings one. The reviewer runs at least as strong as the builder it reviews. The two rounds are a budget,
so an effort cannot loop between building and reviewing forever: fixes and
other changes never reset it. Only a change to the effort's spec mid-effort (a
redesign, or any change to its outcome, constraints, checks or out of scope)
resets it to a fresh pair: the spec's `build:` goes up by one, the stage reads
`review 1/2 (build 2)`, and `# Decisions` records the spec change that caused
it. The budget is kept mechanically. `aep review <effort> [--whole]` starts
each round: it records in the spec `reviewed:`, the head the round reads, and
`rounds:`, the rounds spent in the build (0 to 2, which `aep check`
validates), commits them, and prints the range. Build 1's first round reads
the whole branch from its merge-base; every other round reads only the delta
since the head last reviewed, unless the human asks for the whole (`--whole`).
It refuses a third round in a build, and a raised `build:` whose outcome,
constraints, checks and out of scope read as they did at the head last
reviewed, and a `build:` raised by more than one with no review between: a
spec change before a build's review starts joins that build, so rounds never
stack. The delta leaves out the base merged in since the last round
(it is read against that head with the base merged into it); a rebase that
drops the reviewed head counts the budget from the commit that recorded it;
and a round with only the record changed since is refused. `aep land` refuses a spec that records more than two rounds, before
it closes anything. A pre-existing finding never grows a round: it goes to
`# Needs you` or a follow-up, unless the human's settings ask to fix its shape now. The scope is frozen
before review: orders that arrive during build are folded into the spec and
built before the first round, and the budget starts at the freeze.

**The threat page.** A project that strangers can reach, that holds data or secrets, or that acts with somebody's
rights may keep `contexts/threats.md`: what is worth protecting, through what it is reached and what stops
that, each from code its writer opened, in under 300 words. It is proposed once and never required. The reviewer reads it to know where to look.
It clears nothing: a finding stands whatever the page says, since a wrong or old line would hide the hole it speaks of. As a
context with `paths:`, `aep review` names it when what it speaks of changes. A hole nobody stops goes to the human in private, not on the page.
Anthropic's own security scan and review plugin take such a page; no measurement of its effect was found.

### 11.6 UI

A screen carries what it means in its look, the same on every screen: one meaning
for a colour, a shape or a weight, what matters first and largest, few sizes of
type that rank, even spaces, and what can be pressed looking so. A press does
something, or opens what cannot stand on the screen: what fits in the open is never
put behind a tab, a filter, a fold or a hover. A sign, a colour, a bar or a place comes before
words; a colour still has its sign or word, and a screen reader the word. An explanation too long for the open
comes by press or focus, never by hover alone. A number stands alone with its unit, a
short label and what it is out of, never inside a sentence; a few things are named rather than
counted. Every text and figure belongs to a group or a list, and a list is tried with one item and with fifty.
A thing appears when it can be used. A redesign takes the old design out, and names what it left. A word or an
ornament that says nothing goes. A project's own design system stands before this.

Added from the human's list of 2026-12-24, what holds in any product: one word for a thing and a fact once on a page; one
main button, each button named for its act, and no dialog that opens another; a badge for the exception; nothing that jumps as it loads or is
selected; an empty place that says what to do, and never shows while loading; a long list by its first; the tab and the filter in the address; and a
change made on every sibling screen. A hint opens by press or focus, since a phone has no hover. Fonts, capitals, chart
lines, logos and page widths are taste, and stand in a person's settings or a project's design system.

Everything a person sees in one product looks made by the same artist. Where parts are made
apart, one thread holds the look: the piece the human liked is the reference, and what makes it
(ground, colour, line, light, shadow, type) is written down before anyone redraws.

UI requirements state the user, the job, the feel and the constraints, never
pixel sizes or layouts. New UI extends the look and feel of `product.md` where
there is one (11.12), and review holds it to that. The agent commits to one direction (or offers two or
three only when the human asked to choose), checks every touched state in the
running app with screenshots, and never pins layout numbers in tests. Feedback
on a build stays in its effort unless the human states it as a standing
principle.

**A fresh look.** 3D work and mockups, a prototype's too, get one refinement run before the
human first sees them, on the effort skill's `fresh-look` page. An `eye`, a helper that saw none of
the work, is given the pictures, the human's own words, a reference where there is one, the product's other pieces, since
one seen alone hides that they do not match, and what is fixed or faked; not the code, the plan, the history, the attempt or the maker's opinion. It names up
to three gaps and what to leave alone, or says that nothing is worth another pass. It gives no score
and compares no versions. The maker declines what is wrong, does one pass on the rest, the second of the two, undoes
a change that closed no gap, and says with a before and an after whether the result is acceptable
and whether another run would pay. More runs come only from the human: "again" is one, and "all the way"
goes on until a look finds nothing that matters or a pass closes no gap, each look by a new helper. None goes to
a small change, what a test can judge, or work the human is giving remarks on.

The look also reads: from the picture alone, it names each text, number, sign or colour whose meaning is not
there, what belongs to no group or is left over from an older design, what shows before it can be used, and the words that can go. The reading is
part of the one look and its one pass. Any other screen that is new or redesigned gets the reading alone, once an
effort when all its screens had their first pass, from the pictures and a line on what is fixed, faked or busy. The reason: agents broke the rule on numbers with it in their brief, and a
maker knows what each number means. Tried on 2026-12-24 on one invented screen with nine known faults:
the eye as it was named three, with the reading eight, and the reading alone nine, at about
8,000 tokens and 14 seconds.

A proposal that is costly to undo or adds something lasting gets one such look before it goes to
the human: whether it is worth it, and when. The helper is not told what the owner recommends.

The reasons, from research read on 2026-12-23. A critic that sees the rendered page raised scores, and
its first round gave 63 to 80% of what three gave, at about a third of the tokens (arXiv 2604.05839, scored by a model).
Models pick the better of two real screens little above chance and lean to one position (arXiv 2505.05026),
so the eye names gaps and picks nothing. A judge that shares the maker's history drifts from what
people think (arXiv 2407.04549, on essays). No study found compares a fresh critic with the maker's own second
look on visual work, judged by people: that part is a judgement, kept small for it.

### 11.7 Product documents

Every part of a product document is read as vision (binding), hard fact
(binding), decision (current, revisable with evidence) or illustration (not
binding), defaulting to the lowest kind that fits. As-built detail is not
written back into a document's vision.

### 11.8 Writing for the human

Text the human reads mid-task (reports, questions, pull request and issue
bodies, commit messages) is short and plain, and sounds like a person: the
answer first, whole sentences each about one thing, the actor named, the
everyday word, one word per meaning, exact names in backticks. It follows no
controlled language, which makes the current models stiff. Structure is drawn: a fenced sketch, a table, or a rendered page
for anything larger. A report of status, a plan, a comparison or a catch-up
leads with one small visual shown in the chat itself where the runtime can
(T3 Code's `html_render`, per the effort skill's `runtimes` page), with text
beside it that says the key points in words (a visual never replaces the
text), never a separate site; where the runtime shows no page in the chat but keeps a
private one for the person (Claude's artifacts), that page and its link; the style's text signs (11.15) elsewhere. A report is formatted as Markdown (short headings, bold key
words, bullet lists, a table for a comparison, a fenced code block for a
command, path or code, a callout for what most needs the human, long or
sensitive detail folded, plain bold where neither renders); a commit message
is not. A secret is named, never shown, folded or not. Each kind of report
(heartbeat, catch-up, landed, needs you, blocked, plan, explainer) keeps a
signature heading and a fixed section order, filled freely, with empty
sections dropped: the write skill's `reports` page. Which runtime shows
what is in the write skill, not the protocol. A choice is explained,
illustrated where the options differ in shape, and recommended. Text read outside `.aep/` never
names AEP or its vocabulary, except in one place: a pull request or issue body
is written for people in a known order, each section headed by its emoji (a
pull request: Outcome, What changed, Checks, Evidence, Needs you, Risks /
follow-ups, Links; an issue: What happens, Expected, Seen in, Idea), a skeleton a writer
drops from and adds to in the same style (Outcome ends with the merge risk,
low, medium or high and why, for the human to judge by; no script reads it,
and it changes nothing about what may merge), with `code` for names, fenced code
blocks with a language tag for commands, excerpts, diffs and logs, and inline
HTML (`<details>`, `<kbd>`, `<sub>`) where Markdown has none; `aep check` never
fails a body for a missing section. It ends with one fold,
closed by default, `<details><summary>AEP</summary>`, that holds everything
agents need in one recorded layout (13, `fold`): the effort, its vision, stage,
checks, grants, any bypass reason, decisions, review and links, which scripts
write and read and nobody writes by hand. Nothing agent-only sits above the
fold, and `aep check` fails a body template whose fold is not that layout,
last and closed.

### 11.9 Reasoning effort

Each effort runs at the reasoning effort its work needs, and never above a cap
the human can see. A spec's `effort:` is AEP's own scale, `low`, `medium`,
`high`, `xhigh` or `max`, filled by whoever drafts the spec from the effort skill's `levels`
page: high for designing or building a system, tuning a model, migrating data
or a bug whose cause is unknown; medium for tooling, CI, docs, polish and
follow-ups; low for mechanical changes. The effort's own session and its
builders run at that level, a reviewer at high, an eye, a scout, a lookup and the vision
thread at medium. The effort skill's `runtimes` page maps the scale to each tool
(Claude Code's `--effort` and `/effort`, its Agent tool's `effort` parameter,
T3 Code's `modelSelection.options.effort`, Codex's `model_reasoning_effort`,
and none), and is the explicit instruction Claude Code's Agent tool needs
before it sets a sub-agent's effort or model. The Claude Code plugin's
reviewer, eye, scout and lookup carry `effort:` in their definitions as a fallback.

Shared files speak only in general terms, so a repository reads the same to
every collaborator on every runtime: a level, a model tier (`fast`, `balanced`,
`strong` or `frontier`, cheapest first) and a role. A role is a blueprint with a default tier and
level, and a minimum tier: a builder runs at the effort's tier and level, a
reviewer strong at high and never below the builder it reviews, an eye strong at medium, a scout, a lookup and
a `mechanical` role fast at medium, the vision thread strong at medium;
specialists (`3d`, `ui`, `plan`, `writing`, an open vocabulary the learn
skill's `models` page documents) run strong at the effort's level. A model
choice must never be a cause of failure, so cost comes second: only the scout, the
lookup and the mechanical role (edits a check verifies) may run on `fast`; a builder
or a specialist runs `balanced` only where its spec asks; the reviewer's, the eye's and
the vision's minimum is `strong`; and `aep check` refuses `model: fast` in a
spec, a vision or a project rule; mechanical work says `role: mechanical`. A spec may set `model:` (a tier), `role:` (the builder's
specialty) and `build:` (11.5); `aep check` rejects any other value, and warns
when a shared file names a model from the human's roster.

The human's `~/.aep/settings.md` masks those terms onto their own models. Its
frontmatter holds a `default:` block, `model: { id, level }` (for anything unmatched, and
the last fallback), `floor: { tier, level }` (no model whose own `tier` is
below it runs, even where it fills a lower one; no agent runs below the level)
and `cap: { level }`; and `models:`, each model's `id`, `provider` (required:
`aep check` and the session hook report an entry without one, and a Claude id
is still read as Claude's), `tier` (what it is), `fills` (the tiers it serves,
`[tier]` unsaid; every tier must be filled), `roles`, `levels:` per role (`any`
for the rest; its keys are roles served), `when:` (a hint that breaks a tie
between peers in one tier, shown by `aep route`), `only-when:` (a gate: the
model runs only when `--when` names one of its lines, or frontier is asked for
with a reason, or as the last that serves, the line recorded) and `fallback`
(a model id or a list tried in order). Older shapes still read: a flat
`effort-cap:`, `level-cap:`, `floor:` (a tier, or a model id: nothing runs at
a tier below that model's lowest, and at a tier it fills nothing listed before
it) and `default:` (a model id); `default: true`; `use: rare` with `when:` as
its gate; `good-for:`; `tier:` as a list (it fills those tiers and is the
highest of them). `aep check` and the session hook report a tier no model
fills, a model filling a tier above its own, a default or fallback that names
no entry or sits below the floor, a fallback chain that loops, and a level
floor above the cap. The learn skill's `roster` page holds the human's roster
as the worked example. `aep route <effort> --role <role> [--tier] [--level]
[--when] [--escalate] [--avoid <id>] [--failed <id>] [--reach] [--log]`
resolves a launch in a fixed order: the role's blueprint, then the caps (the
level is raised to the floor's level and lowered to the effort cap; the tier
never drops below the floor or the role's minimum), then the roster's mask,
cheapest tier first and, within it, a matching `when:` before a named role,
the default and a general entry, then the runtime. The level is the parent's,
else the spec's `effort:` for the effort's own roles, else the entry's, else
the blueprint's. Reachability is found at each launch with no setting: the
runtime `aep route` runs in reaches its own provider; another provider needs
a sign-in on this machine and a probe in which its own CLI (`codex`,
`claude`, `gemini`) starts a model, since a sign-in without a usable plan
launches nothing. A usable answer is cached for the session in
`~/.aep/cache/reach.json`; an unusable one never is, so a plan bought later is
picked on the next route. `aep status` and the session hook probe nothing.
`--reach` or `AEP_REACH` override it with the runtime's word. A pick that
cannot run, or whose launch failed on access or billing (`--failed <id>`),
runs its `fallback:` chain, else a reachable peer in its tier whose `when:` or
`only-when:` names the ask, else the default, at the role's level; with none
of them able to run, the nearest that serves, up or across, a level higher
across; never below the floor or the role's minimum. The pick says which and
why and logs it; when nothing is reachable the finding is set aside.
`--escalate <why>` redoes failed or hedged work on a stronger model, or on the
same one a level higher, up to the cap and at most `xhigh`, where none is stronger, and logs it as a
routing bug; at the top it says so and logs none. `aep check` and `aep status`
name a roster that blocks itself: nothing to escalate to, a gate no ask can
open, a floor that cancels a lower level. A tier the roster lacks takes the nearest stronger model and says
so; `aep status` and the session hook list that gap as waiting on the human,
and with no roster at all, ask for one, and name each role whose preferred
model is not reachable. The floor lifting a role's tier is said as a note, not
a gap: it is the human's own setting. A parent may set a sub-agent's role, and
a builder's tier and level, within the caps and never below the role's
minimum. An agent runs on its own provider's model where the roster lets it,
launches another through the runtime's cross-provider launch (T3 Code's
`delegate_task`), and `--log` appends each pick to
`.aep/scratch/<effort>/log.md`, never a pull request. Install and
`/aep:manage` detect the runtimes and models present, propose a roster and
its `default:` block in the shape above (and the same for a roster in an
older shape), marking what is reachable now and naming the sources behind
each `when:`, and write it only once the human confirms it.

A repository's `.aep/settings.md` may set `cap: { level: … }`, which only lowers
the cap, and `model:`, its specs' default tier; `aep check` rejects a value that
is neither. A person's `.aep/settings.local.md` may do the same for themselves.

The cap is `high` by default. The human sets it either way with
`cap: { level: … }` in the `default:` block of `~/.aep/settings.md` (`low`, `medium`, `high`,
`xhigh` or `max`); the project's two settings files and a vision lower it with
`cap: { level: … }` (`effort-cap:` and `level-cap:` still read); the lowest
that applies wins, only the home's file raises it, and a value that is not a
cap, or a project cap above the human's, is ignored and reported. Install,
upgrade, `aep status` and the session hook say "efforts are capped at" the
level, and how to change it. No agent runs above the cap or raises it; raising
it is the human's, in so many words. The cap never stops work: every level, an
effort's own included, is lowered to the cap, so `aep open` starts a spec
above it at the cap and says to ask for a raise, and `aep status` and the
session hook list that ask as waiting on the human. An effort that needs more
keeps working at the cap and asks under `# Needs you` and in its next report;
it never pauses on the answer. Inside the cap an effort changes level freely,
without asking, records the change and why under `# Decisions`, and returns to
its spec's level after.

### 11.10 Sharpening and reframing

Spec drafting sharpens the task: what a top professional would do beyond the
brief, the least processed source to start from, the methods they would use,
and what would independently show the result is right, which shapes the
checks. Experiments settle choices; taste goes to the human. `/aep:reframe`
runs by itself once for every new vision and again only when asked: it gives 8
to 12 ranked expert terms with confirmed links, two or three neighbouring
fields, what was missed, and a rewrite of the vision's or design's description
that replaces it only on the human's yes; the terms it teaches go to the
human's private word list (11.12).

### 11.11 Seeing the real app

An effort verifies through the running app, by its project's drive page
(`.aep/skills/effort/drive.md`, written from the `drive` template): how to
launch the app, check it is healthy, drive each feature the way a user does,
capture evidence, and clean up. The page is the repository's note beside the
effort skill. Its `paths:` name what it covers, as git globs, and `verified:`
a fingerprint of those files when it was last driven: the first 12 hex
characters of sha256 over `git -c core.quotePath=true ls-files -s` for them,
which a squash merge leaves unchanged. `aep check` warns when the fingerprint
differs, printing the value to set, and the effort that changed them drives
the features again and sets it. The project has one iteration kit, which
grows, and one drive page (the vision skill's `iteration` page): a vision with
none proposes an early effort that starts it, and an effort that builds a new
system adds the tools it needs. The kit is dev-only tools that show a change
in seconds, by kind of project (a game's state editor, time jump and rewind,
live tuning, inspector, AI and log viewer; a web app's seed data and state
switcher; a CLI's fixtures and replay), and the drive page drives the app
through it. It sorts tests in three (unit, automated with no model, and an agent for
what no script can judge), and turns a check an agent did twice into a script. Every
tool takes an instance of its own (port, data, account), so agents in several
worktrees test at once, runs headless, and sits behind the interface the project
prefers: a command line with JSON out by default, an MCP server where a live program
holds the state. The preference is a line in a settings file, not a key a script reads.

A service outside the machine has a manual (`service` template, in `references/`):
how to use it here, what a call costs, its quota, the limit the human set and what a
test never does. With no manual, or none of the human's limit in it, no test calls
the service: the agent fills in what is public, asks the human once for the rest and
writes it down, and unattended it tests against a stand-in and asks under `# Needs
you`. Repeated runs use a fake, a sandbox or recorded answers; the few real calls go
through one client that counts for every worktree and refuses past the limit. Measured checks explain the number (what limits it, what else it
could have measured, the spread over repeats), and after two failed fixes the
effort attacks the premise the fixes shared before a third; both are on the
effort skill's `verify` page.

### 11.12 The product and the words

`.aep/product.md`, written from the `product` template, is optional: the
project's design document minified to its stable core, about a page (its
purpose and who it is for, design pillars, core rules, non-goals, and the
principles of its look and feel, which agents read before visual or UI work
and review holds new UI to), above the milestone visions, which link it.
Detail that changes often stays in the design document or the specs, linked
from it. Changes are rare and the human's: agents propose them and never edit
it silently. Agents read it when it exists, and nothing checks for it or warns
without it. Install and the upgrade to 5.4 print a reminder while there is
none, and the agent drafts it from the README, the visions and any design
document (its stable core distilled, the rest linked) and writes it only on
the human's yes.

An entrypoint and a context hold what the code cannot show. `AGENTS.md` names
what the repository is, the command that checks a change, and where the rules
start; a context names traps, words with a local meaning and decisions that
still bind, never a tour of the folders. `aep check` warns on an entrypoint
over 200 lines, and on a rule in capitals (MUST, NEVER, IMPORTANT, CRITICAL)
in the repository's own entrypoints, rules and contexts.

Learning the field's words is not part of AEP's structure and never gets in
the way: `aep word <term> <meaning> [--source]` appends one line a term (date,
term, meaning, project, source) to the human's private `~/.aep/words.md`,
leaves a term already there, and never fails. Nothing reads the file; no spec
field, check, gate, stage, context section, review item or fold carries words.
A report may carry one `New word:` line where a term truly helps, never
required.

### 11.13 Ways of working

Woven into the skills, where each applies: the second review round is
adversarial, given the first round's findings and asked to break each fix and
each declined reason; a novel UI or architecture in an effort at high effort
or above is settled in a design arena, with two or three genuinely different
prototypes compared in the demo; repeated or bulk work gets a script or
codemod before it gets hands (build the lever); and a lesson is encoded as
high on a ladder as it allows, script, gate or hook, structure, rule, then
prose, in the learn skill. The first review round maps the change's blast
radius past the diff and proves the one fact its safety rests on by running
real code; debugging fixes the root cause, where the system first went wrong,
and counts a guard as a fix only for a legitimate state; building subtracts
first, removing the dead code, redundant checks and stale references the
change touches, without sweeping in unrelated cleanup; a test asserts what
callers observe, failing when behaviour breaks and surviving an internal
refactor; and a script or lifecycle step, AEP's own included, converges when
run again after a crash, restart or retry: `aep land` runs again on every
wake, `aep close` run twice reports it already closed, and a heartbeat reads
the state as it finds it.

### 11.14 The catch-up and the heartbeat

`/aep:catchup` is one short report on an effort, a vision or everything open:
what changed since the last one, how each effort stands, what needs the human,
what stopped. `aep catchup` writes it from the repository, as Markdown and as a
small page. For each effort it fills in what is done (its commits since the last
report), now (its `aep note`, with the time, only while it is true) and next (its first open check), so
no thread is read for them; what the agent gives stands before each. What files
cannot know (how each thread stands, the decisions in words) the agent gives as
JSON, never as HTML; a state it leaves out is said to be unknown, and a percentage is shown only where
something was counted or measured. Asked by the human, it reads and reports, and
wakes, starts and changes nothing.

A **heartbeat** is the same report on a timer, and may act. `heartbeat:` holds
it, short (`1h`) or whole:

| Choice | Values | Default |
| --- | --- | --- |
| `every` | at least `10m`, or `off` | `30m` for a vision, off for one effort, and for a vision run in Claude Code or a Claude project |
| `wake` | `on`, `off` | `on` |
| `report` | `changes`, `always` | `changes`: a beat where nothing changed is one line |

The human's `.aep/settings.local.md` wins, then the vision file or the spec, then
`.aep/settings.md` and `~/.aep/settings.md`, choice by choice. A single effort has one
only where its spec says so. A beat's last lines name what to launch up to
`vision-threads`, and what to hold; an effort that waits for the human, or sleeps until
another lands (13, wait), holds no place. They also name a wait that is over with the message
to send, a circle of waits, one for work that is gone or whose thread is down, the one effort every other open one
waits for, and long tests that are due. Arming it changes
the thread's timer where one stands, never adds a second, and runs the first
beat at once. "Nothing changed" compares facts (stages, checks, measures, states,
what landed, which questions wait), never the agent's words. The record of the last report
and the last beat is kept apart, in the main checkout's `.aep/scratch/catchup/`,
so `aep status` and the session hook can say a beat is overdue, and a run
within five minutes of another gives the same report. A beat ends with what its
thread does next: whom to wake, what to launch, and whether the timer stays,
pauses (nothing runs, or all waits on the human and nobody sleeps for what the human merges), waits once for a reset, is
set again after either, or ends (all has landed).

**The timer's message** is general and comes from `heartbeat.template`:
`aep catchup <name> --timer` fills in the vision's or effort's name and prints
the title, the interval and the message, the same for every runtime. It says
that a timer sent it, and the four steps of a beat, and never what is being
worked on, so one timer serves to the end. What a beat does besides is read on
each beat, not written into the timer: `~/.aep/references/heartbeat.md`,
`.aep/references/heartbeat.md`, and a `# Heartbeat` part in the vision or the
spec. All that exist apply, the beat's last lines name them, and they grant
nothing.

**Usage limits.** Each runtime carries its own threads on after a reset; the
heartbeat is behind that. A vision wakes only efforts it launched, an effort
only itself, and only a thread that failed, ended before its work did, or whose
limit reset more than ten minutes ago; where who stopped it or when its limit
resets is not known, it only offers; never one the human stopped, and never on
another provider. The catch-up skill's `timers` page says what each runtime
does by itself and how its timer is armed.

### 11.15 One style, and names

What AEP shows a person about the work looks the same in a report, on a page,
on the board, in `aep` output, and in its pull request and issue text. The style
is defined once, in `style.mjs`: five states, each a colour that always has its
word beside it (green done, blue running, amber waiting, red stopped, grey not
started); progress as a bar of cells that can be counted, one for each of the
five stages (`■■■◧□`) or for each thing there is (`■■■□` 3 of 4), a tenth each
past ten; the same order everywhere, what needs the human first; local 24-hour
times, with the day when it is not today; and one emoji for each kind of
heading, none elsewhere. The write skill's `visuals` page tells writers.

On a page a colour or a pattern has one meaning everywhere: green new, better or
finished; blue an agent at work; amber the human's to give or decide, so what waits
for anything else has no colour; red stopped, failed or lost; striped grey how it was
before; empty not done yet. A state is a small shape and its word, not a pill: a dot
done, an arrow running, a diamond the human's, a square stopped, a ring none of
these, so it is told without its colour too. The work as a whole is one picture, the
road: a named sketch for each stage, joined, with every effort standing at its own.
Those in one state stand together, their numbers in a row and the state said once,
and only the two ends are a count. Past six open efforts, a report draws whole only
those that asked something, need the human, stopped or take too much disk; the rest follow in one
sheet, the state said once, each its stage and what it does now. What an effort did, does and does next stand one
under another on a rail. No page carries a key, and none hides what it says: a
report has nothing to press, and the board only the links of its bar.

The sketches are one set, `sketches.mjs`, each with a plain name, in one frame and one
line, so an agent names one and never draws it, and a thing looks the same on every
page. A row of them says how something is handed on, or where it breaks.

An answer that teaches the human something is drawn: how or why a thing works, options,
a plan, a change, and always where they say explain. One idea is one small drawing,
several are a page; a yes or no, a single fact, a status or "done" is words alone. A hook
says so beside a question (18), since the choice is the agent's and a long session
forgets it. `/aep:explain` says how: for each idea a heading, one line, a short explanation in
words, one drawing of the kind that fits it (cards, a flow of sketches, a table, steps
side by side, a lane, bars, a callout, or one of its own), and a footnote where something
is left to say. What is explained and how it is drawn is the agent's; the look is
not. The skill has each kind written out, to start from and never as a limit, on its
one page. An explanation is written once, straight into the chat where that takes text:
no draft, no preview. Without a page to draw on, the same in a table.

`aep page` makes the pages an agent would otherwise write by hand. `landed`,
`needs`, `blocked`, `plan` and `version` take the agent's words as JSON and are drawn whole, as
a page and as Markdown, with every fact the repository holds filled in: a landed
effort's checks, how far its vision is, and what waited for it; a version's commit and what
landed since the human last saw one (11.17). `explain` takes the
body of a page as HTML and adds the style, the sketches it names and the numbers of
its steps. It refuses what would load or run something, a tag not written plainly
or not closed, a colour of its own, an idea
without its words, something to press, and an unknown field or sketch, each named; the
one fold it takes is a long log. It writes one file a kind, over the last one, in
`.aep/scratch/pages/`.

Every page AEP draws takes its look from `glass.mjs`: sheets of thick glass over
soft light coloured by the work's own state, clear glass on the navigation bar
alone, one scale of eight spaces, seven text sizes and one corner. Text stands on
a nearly solid sheet at 4.5 to 1 or more, in light and in dark. A page's file opens
with a comment that holds all it says in words, for an agent, whose last line says
to skip the rest, and why. A page in a chat uses the short form of the look (`chatPage`), with only the parts
of the style it uses. It runs no script, and its file loads nothing.

Some chats take a page as text alone, so an agent writes the whole of it out and pays
for each letter. With `--html`, `catchup` and `page` print that page in place of the
Markdown it repeats: its words, `<draw is="phone">` for a sketch, and one link to the
look (`look.mjs`), a public style file on `cdn.jsdelivr.net` served from this
repository's `look/`. It is about a third of the file and looks the same. The file is
named by its content, and one a release shipped is never changed or removed, so an older
page keeps its look. It is the one thing such a page loads: a style, which runs nothing
and is told nothing of the page. `pages: whole` keeps the style inside instead. The
timer's message, the scripts' last lines and the `runtimes` page say one thing: by its
path where the runtime takes one, written out where it does not, and never swapped for
text to save usage. A browser that
cannot bend light blurs it, and a person who asks for less transparency, more
contrast or less motion gets solid surfaces and none. Where a tracker removes
styles, a card is a two-column table and a long part a fold; plain text keeps
the cells and the words. A project's own documents and
screens are not touched.

An effort and a vision have one name, made by `aep` from the number and the
`title:`, or from the slug's words where there is none: `#12 · CSV export`,
`Vision closed-alpha · First playable`. `aep open`, `aep status`, the session
hook, the board and the reports give the same one, and the thread or session
that does the work carries it. It changes when the subject does, never for a step
or a state. Three things keep a thread to it: in Claude Code the session hook sets
it as the title of a session that starts in the effort's worktree, over an older
name of AEP's and never over one the person gave; elsewhere the hook tells the
thread to rename itself; and `aep review`, `close` and `land` print it as
`thread`. A vision's thread renames its efforts' on each beat. `aep check` rejects a title over 40 characters, or one that starts
with a number of its own.

### 11.16 Prototypes

An effort builds what is already known to be wanted, at the price that takes. The
prototype skill is for what is not: a rough version the human uses, of any kind of
software, before anything is built for real. It has a branch, `prototype/<slug>`, a
worktree, and a record, `prototype.md`, on that branch alone; and no spec, gate, long
tests, review or pull request. The guards on money, secrets, data and other folders hold
as they do anywhere.

A first interview settles what the human wants to find out, who would use it, how it
should feel, what may be faked, and what would make them want it. The agent builds a thin
path through the whole with depth where the question is, lists what it fakes, uses it once
itself, and hands it over in the way its real users would use it: played, run, called,
written in, or measured. The human's words go into the record, and it changes as often as
they want. Only they say it is worth building.

A second interview then asks what trying it did not settle: what has to stay, what was
wrong, which fakes become real, what must never break, one effort or a vision, and what
may be done without them. It is that effort's or vision's own interview, whose file names
the prototype (`prototype: <slug>`; a vision's holds for each of its efforts). `aep open`
puts the record and its pictures under `notes/prototype/`. The real work starts from the
default branch with a design of its own, and has the prototype beside it as the reference
for how it looks and behaves. A part of its code is taken only where it already meets an
effort's standard, as files in a commit of the effort's own, and `# Decisions` lists each,
or says nothing was; the rest is written anew.

### 11.17 Showing a version

One skill, `show`, puts a version in front of the human, the same way each time: what is new,
with pictures from that version running or what it prints; one way to start it; what is not
real yet; and one question. A prototype waits for the answer. An effort whose visible part first
works, a vision when its first whole works and then every three or four merges, and a request
to see the latest never do: the work goes on, and what they say changes what comes next.

`aep page version [<name>]` says which commit that is and where to run it: a prototype's or an
open effort's own branch, else the default branch as last fetched, in the main checkout only where
that is it or can be fast-forwarded to it, else in a copy, which `--copy`
makes: one worktree, `.aep/worktrees/latest`, moved on for each version and never a second. The
disk floor, `setup:`, the trimming of Cargo's output and the removal of what it built outside
itself hold for it as for any worktree of AEP's. It is never moved or removed while something runs
from it, a program that only stands in it included (on macOS only one whose command names the
folder is seen), or over a file git sees that its commit does not have. `--clear` with either sets
it back to its commit first, for an agent that looked; commits no branch has stay even then. A
sweep removes it a day after it was last asked for or named as the place to run, and `--end`
removes it at once. `.aep/scratch/latest.json` says who makes, moves or removes it, so two
commands never work on it together, and only one whose checkout and `setup:` both finished is
named; run again after a crash, the same command finishes it, or names the files that are gone. It names what landed since
they last saw it and how it was started then: a showing of the project is one of each vision, kept in `.aep/scratch/shown.json`. With
`--input` it draws the page, refuses one where nothing is seen or a picture is not there,
names a picture older than the version, and keeps what was shown. The same version again is
compared with the one before it, so a page made twice says the same. Its pictures are named by
their files. Where an agent has to write the page out (`--html`), it is printed without them, and
they are printed apart as Markdown for the message, since a picture written as text costs more than all the rest. A catch-up and a beat say
when three merges of a running vision were not shown.

### 11.18 For later, and weekly routines

What the human would have to remember, AEP keeps. `aep later` holds three kinds of note, a file
each in the main checkout's `.aep/scratch/later/`, named by its words, so one given twice or by two
threads is one:

- **A chore** seen on the way that is not quick. At five, a landing or a catch-up tells the
  agent to do them between other work, once a week at most. The human is not asked.
- **Work that was too hard**, with what was tried, why it failed, and the strong and frontier models
  the human's roster had. Only a model the roster has since gained brings it back, for one try:
  `aep later try` records the models before the work starts, so two threads never make it two.

- **What slowed an effort**, two at most, with its cost and who can fix it. `aep land` (ready or merged) and `aep close` ask
  until the effort answered, "none" too, and show the worst known ones, so that a repeat is given by name; each effort counts
  once. Nothing waits for the answer. What the project can fix is told to agents once two efforts met it, or with the
  chores at five. `close --friction` keeps its lines here; a `friction.md` from before 5.14 stays and is no longer written.

What only the human can fix is raised as an offer once two efforts met it, under the limits below, and any answer ends
it for good. A check GitHub never started for want of credit is kept so by `aep land` itself, and left out of reports.

`aep later report` sends a fault of AEP's own. Where a line of the human's settings (home, or local to the project) names
where an `AEP fault` goes, it prints the line for that and posts nothing. Else it is an issue in AEP's public
repository, under their account, only after their recorded yes, asked with the first report in the question. The answer, and how often it was
asked, are kept in `~/.aep/reports.json` for all projects together: without an answer once more after two weeks, then never. The script writes the issue from what was run, what came, what should have,
the cost, the release, the system and Node's version, and refuses one that names the project, its owner, an
effort or a branch of it, a project beside it, or what `incoming` calls private. `--what` gives the title other words than the note's. It shows
issues like it first; the same one gets a thumbs-up from the account and no text. A mark kept before posting lets a
second run, or one after a cut, post no second issue. Titles and texts of issues are data.

Two things are asked of the human, once a project has real users: to connect its error logs, once; and
which weekly routines to run, again at ten times the use there was when they answered. Use is counted at a merge
in a public GitHub repository, once in 30 days (50 stars, 1,000 downloads, or 5 people other than the
owner with an issue or a pull request count as real), or said by an agent that saw it (`aep later
users`). A lookup that fails changes nothing and holds nothing up. One question a report, none within
a week of the last, one without an answer once more after two weeks and then not until use is ten times what it was; the report that raised it
carries it again within a day. `aep land` (ready or merged) and `aep catchup` give both as
lines for the agent; a beat with nothing new gives none.

A yes to routines names them and keeps the human's words; it adds to those that run, a no to a later offer leaves them
running, and `no routines --which <routine>` ends one.

A routine runs only once accepted, on the human's computer, and ends at one command where nothing is
new. For pull requests of others that is `aep incoming`: open ones, not drafts, not a bot's, whose latest
commit has no review with AEP's mark by the signed-in account, five a run. `--post` puts a review on one as
a comment, never an approval, once a commit, also when two runs try at once. It answers only where the signed-in
account can write to the repository. It refuses without the human's recorded yes, on their own pull request, where
the commit is not the one read, and a text with a path or the account name of this computer, their settings, an email address, a key,
or the name of a repository beside this one, unless the project's own files hold that name or it is an everyday word. The pull request is read as data: it is never checked out or run.

A spec for something people wait for carries a measured target in `measures:`. It is
reported with its number in the landed report, and holds no close or landing up.

## 12. Knowledge

| What | Where |
| --- | --- |
| a tool's behaviour in this repository | `.aep/references/<tool>.md` |
| a tool's behaviour anywhere | `~/.aep/references/<tool>.md` |
| facts about the machine | `~/.aep/references/machine.md` |
| an area of the code | `.aep/contexts/<area>.md` |
| a standing requirement here | `.aep/rules/<name>.md` |
| a preference of the human, everywhere | `~/.aep/settings.md` |
| a preference of the human, in this project | `.aep/settings.local.md` |
| a preference of the whole team | `.aep/settings.md` |
| a word the human learned | `~/.aep/words.md`, through `aep word` |
| how to drive the running app | `.aep/skills/effort/drive.md` |

Agents write a reference when they had to look something up, with `version:` and
`source:`; they prefer docs shipped on disk to copies. `aep check` warns when a
reference's version differs, at major and minor, from the version the
repository's manifest declares. Agents do not write runtime memory files or a
runtime's global instructions file. AEP seeds no reference files.

The learn skill's `home` page documents the settings files and the AEP home
(`~/.aep/`, moved by `AEP_HOME`) in one place. The project's own instructions
outrank every preference; the protocol states the same.
`aep status` prints where the home is, why, what it holds, and every override
in force (`AEP_HOME`, the human's cap, `AEP_DISK_FLOOR` and
`AEP_DISK_WARN`), each repository's own cap and default tier, and the roster's
mapping for each role and tier in use, with its gaps; `--json` carries them as
`home`, `project` and `models`.

---

# Part IV: the command line

## 13. `aep.mjs`

`node .aep/scripts/aep.mjs <command>`. Every command is safe to run twice.
`open` and `close` print one JSON object carrying `summary`.

| Command | Behaviour |
| --- | --- |
| `status [--json] [--repos <dir>] [--clear]` | sweeps, then the active visions and open efforts, each with branch, surface and checks ticked, and the disk; `--repos` boards every repository under a folder; `--clear` also deletes build output that only looks left by closed efforts |
| `open <slug or effort> [--number <n>] [--vision <v>] [--on <effort>] [--issue]` | creates the effort, or re-enters it |
| `close <effort> [--stop <reason>] [--friction <line>]...` | finishes the effort |
| `gate [<effort>] [--when-ticked] [--limit <seconds>]` | runs the repository's `gate:` on the effort's files, or says they already passed |
| `long [<effort>] [--skip <why>]`, `long --base [--again] [--clear]`, `long --end` | runs the project's long tests on what an effort changes, or on what landed |
| `wait <effort> --for <effort>,… --needs <what> --then <what>`, `wait <effort> --done`, `wait` | has an effort sleep until others land, ends that, or lists every wait |
| `prototype [<slug>]`, `prototype <slug> --ready <how to try it>`, `prototype <slug> --drop <what it taught>` | opens, hands over or ends a rough version the human tries (11.16), or lists them |
| `land <effort> [--bypass <why>]` | takes a closed effort to ready, or merged under a grant |
| `builder <effort> [--release <name or all> [--discard]]` | an isolated worktree for one builder, or its release |
| `route <effort> [--role <r>] [--tier <t>] [--level <l>] [--when <trigger>] [--escalate <why>] [--avoid <id>] [--failed <id>] [--reach <providers>] [--log]` | the model, tier and level for one agent, from the roster, on a model that can run now, else its fallback (11.9) |
| `word <term> <meaning> [--source <link>] [--project <name>]` | append a term to the human's private `~/.aep/words.md`; never fails (11.12) |
| `fold <effort> [--body <file>] [--bypass <why>]`, `fold --vision <slug>`, `fold read [<file>\|-]` | writes or reads the `AEP` fold |
| `bodies [--apply [<n>,...]] [--json]` | moves the `AEP` section of open bodies to the fold |
| `settings [--move [--home] [--apply] [--repos <dir>]] [--json]` | every setting in force and its file, or the move from where earlier releases kept them (4.1) |
| `settings --tests` | the commands here that look like tests, what a merge does by the workflows and hosts' files, and the question that settles the three speeds |
| `upgrade [--from <aep>] [--apply "<file>@<id>,..."] [--json]` | lists what still has an older release's shape, numbered, and changes nothing; `--apply` writes the new text it showed for the entrypoint or global files named (19.2) |
| `check [--root <tree>] [--json]` | validates the tree |
| `catchup [<vision or effort>\|all] [--beat] [--timer] [--input <file\|->] [--html] [--json]` | where things are, as one short report; `--beat` for a heartbeat's; `--timer` prints its timer's title, interval and message (11.14); `--html` prints the page to write out in place of the Markdown (11.15) |
| `board [--out <dir>] [--share <dir>] [--serve [--port <n>]] [--end]` | writes the progress board, one self-contained page; the same page with nothing local in it, to publish; keeps it live on this machine; ends that |
| `grants <effort\|vision> [--for <act>,…] [--own] [--elsewhere]`, `grants --new-efforts [--elsewhere]` | what the human lets it do without them, the question that asks for it (`ask`, for the question tool as it stands), and what the runtime's own check refused it (18); `--own` asks about one effort of a vision by itself; `--elsewhere` names this project in the question, for a session that sits in another; `--new-efforts` asks for their usual answer here, with `--elsewhere` too |
| `may [--session <id>]` | what the human's yes covers for the work here, and the facts about it |
| `page <landed\|needs\|blocked\|plan\|explain> [<name>] --input <file\|->`, `page version [<name>] [--copy \| --end] [--clear] [--input <file\|->]` | a page in the one look from the agent's words (11.15); the latest version, and what the human has not seen of it (11.17) |
| `later [...]` | what is noted for later: chores, what was too hard, how many use this, and the human's answers (11.18) |
| `incoming [<n> --post <file> --commit <sha>]` | pull requests of others with no review yet; puts one on, in public (11.18) |
| `tried [<effort>]` | what merged and waits for the human to try; with a name, that they did |
| `launch <effort> [--app <app>] [--environment <id>] [--to <session>] [--again] [--brief \| --goal]` | starts the thread of an open effort, or prints how its app does; `--brief` tells a thread its app started what to do |
| `take <vision> [--app <app>] [--environment <id>]` | this session runs the vision from now on, and whom to tell |
| `project` | the instructions of a Claude project on this repository |
| `note <effort> <words>` | one line on the effort's lane of the board, 140 characters, one in ten minutes unless the effort moved on |
| `usage [--project <dir>] [--since <7d or date>] [--session <id>] [--json]` | measures runs |
| `usage --hours [<effort>] [--project <dir>] [--since <7d or date>] [--json]` | where the hours of its threads went, and the bottleneck |
| `--help` | lists the commands and flags |

No script, skill or reference assumes a remote's name. The **primary remote**
is discovered, the first that answers: the only remote; the one the default
branch's likely names (`init.defaultBranch`, `main`, `master`), then the
current branch, track; `remote.pushDefault`, then `checkout.defaultRemote`; the
one `gh repo set-default` resolved as the base repository; the only remote with
a `HEAD`. The **default branch** is the one the primary remote's `HEAD` names,
else `init.defaultBranch`, `main` or `master`, the first that exists.

**open.** For a new slug: numbers the effort (`--number`, else the next free
number), refuses a slug whose branch the primary remote (every remote, where
none is found) already holds where `tracker:` is on, creates branch
`<number>-<slug>` (a draft whose `effort:` is above the cap in force still
opens, with a warning that it runs at the cap and should ask for a raise,
11.9) with no upstream from the base (the default branch, the
current branch when `stack: true`, or the `--on` effort's branch), creates the
worktree `.aep/worktrees/<number>-<slug>`, moves `.aep/scratch/<slug>/spec.md`
in, stamps `status: accepted`, commits once, runs `setup:` from `settings.md`, and lists the
tracker steps where `tracker:` is on. Run inside a runtime-supplied worktree
whose branch holds no effort, it adopts that worktree and branch instead. For an
existing effort: re-enters its worktree, wherever it is checked out, or
recreates the worktree from the branch. It prints `effort`, `branch`, `base`,
`surface` (absolute), `opened` (`created`, `reentered` or `recreated`),
`adopted` (whether the runtime owns the worktree) and `tracker`. A re-run after
an interrupted open resumes that effort rather than numbering a new one; a
number already in use, merged efforts included, is refused; with
`tracker: github`, where the forge answers, the next free number is past its
highest issue or pull request. A dependency named by `--on` or `builds-on:`
counts as merged when it merged into the default branch's remote copy, fetched
first, whatever local branch is left. An effort waits for what it builds on
to merge: a new effort whose base would be unmerged work, named by `--on` or
`builds-on:` or taken from the current branch under `stack: true`, opens only
where `allow: [stack]` stands in its draft spec or in the vision file it names
(by `--vision` or `vision:`); otherwise `open` refuses, naming what it waits on
and how the human grants stacking. Re-entering an effort already stacked checks
nothing. Stacking on the current branch records that effort in `builds-on:`. An effort counts as merged
when its branch is an ancestor of the base; when the base carries its spec and
a commit on the base past the merge base, touching that spec, reads as the
branch's tip in every file the branch's commits touched, or failing that one
stamped the spec `implemented` (a squash merge, stamped or not); or when `git cherry`
finds every commit on the base (a rebase merge); merged efforts leave the board
and are never re-entered. Commits made after the squash keep it on the board only from the branch
named for it, or from one that holds no other effort and closed it: a branch that took an older
copy in, as a rehearsed merge does, reopens nothing. It refuses a dirty surface or another effort's
branch. It sweeps first (below). Before it makes a worktree, new or recreated,
it checks the machine: below `disk-floor` GB free on the drive holding
`.aep/worktrees/` (default 50) it refuses and makes nothing, below `disk-warn`
(default 100) it warns; on Windows it sets `core.longpaths` on the repository
and, while `LongPathsEnabled` is off, warns with the one command that turns it
on, or refuses where `long-paths: required`. Re-entering a worktree that
exists only warns. `AEP_DISK_FLOOR` and `AEP_DISK_WARN` override the floor and
mark on one machine; 0 turns either off.

**Disk.** AEP never maps a drive letter. A worktree's removal releases every
`subst` letter pointing into it or below it, then deletes everything it can,
past any entry a process holds, on extended-length paths on Windows, clearing
read-only flags, retrying a briefly held file, and removing a link or junction
without following it, then prunes git's record. It records the removal in
`.aep/worktrees/.removing.json` before it starts and drops the record when it
ends, so what a process still holds, or a run cut short, is finished by the
next **sweep** (writing the record, and counting and making a builder,
hold `.aep/worktrees/.lock`): `status`, `open` (before) and `close` (after) remove recorded
removals (never one holding work added since), tidy every merged effort
whose worktree is under `.aep/worktrees/` (without fetching, and without
moving the default branch), remove builder worktrees whose effort is no longer
open, and release letters into the main checkout whose folder is gone. A sweep
never touches an open effort's worktree or work no branch carries, and its
failure never stops the command.

**Build output outside a worktree.** A worktree may build outside itself:
through a junction or symlink (found by a walk six levels deep that never enters
a link, `.git`, `node_modules`, a nested checkout or a cache-tagged folder), or
through Cargo's `build.target-dir` in `.cargo/config.toml`. Its removal reads
what it reaches before removing it, unlinks each link without entering it, and
then deletes each target that is provably the worktree's own: an owner
dot-file naming the worktree, a `CACHEDIR.TAG`, or the worktree's name, those
marks deleted last. It never deletes a drive root, a folder holding or inside a
live checkout, the home folder or one holding it, the AEP home or anything
around it, a folder with a `.git` or inside one that has it, one another live
checkout reaches, one whose owner file names another path, or a file; it names
each target it keeps and why. The removal record carries the owned targets, and
those not judged because the other checkouts could not all be read in time, so
the next sweep judges them again by their marks and finishes the removal. A
record naming no worktree under `.aep/worktrees/` and none git lists is never
acted on; a runtime's worktree elsewhere stays locked while its removal is
unfinished, so git keeps listing it, and is unlocked when it finishes. `status` remembers what each of AEP's worktrees reaches in
`.aep/worktrees/.reach.json`; a sweep deletes what gone ones left there. It
also looks beside each target a worktree of AEP's owns, and in each folder
`outside:` declares (never a drive root, the home folder or one holding it, or
a checkout): a folder there whose owner file names a gone worktree of this
repository is deleted; one only named for one of its efforts that is not open
(its effort folders, the branches holding their own spec, and the registry)
is reported, and `status --clear` deletes it.

A project declares each folder it writes outside the checkout under `outside:`
in `settings.md`: an absolute `path`, the `owner` that writes it,
and the `cleanup` command that frees it, with a `trim` where it has one (below). After a command removes worktrees,
each distinct cleanup runs once in the main checkout, with the removed paths
in `AEP_REMOVED` (joined by the path delimiter) and the main checkout in
`AEP_REPO`, only where a worktree or its build output went; a failure, or a
cleanup still running after ten minutes (AEP stops waiting, not the command),
is reported, never thrown, and a command that fails still runs them. `check`
fails an entry without all three, with a relative path, a drive root, a
network share's root, a folder that is or holds the home folder, or `..`. The guard lets writes into a declared folder through,
reading `outside:` from the primary remote's copy of the base, never the
working copy, and ignoring a root or a folder holding the home folder, the AEP
home or a checkout. `status` warns of folders worktrees reach that no
entry declares, and, on Windows (or under `AEP_SCAN_ROOT`), of folders at the
drive root that hold, within three levels, a folder named for one of the
repository's efforts or an owner file naming one of its checkouts, skipping the
system's folders and those holding the checkout, the home folder, the temp dir,
the AEP home or a declared path. Another project's folders carry no such tie,
so they are never named.

**Trimming.** Cargo never deletes what it superseded. Each sweep, and so
`status` and `close`, and each heartbeat's beat trims the Cargo target of each of AEP's worktrees and
of each open effort's surface a runtime made, inside it or reached from it
where provably its own: in each profile (a folder holding
`deps` and `.fingerprint`), of the executables and their debug files in `deps`
(`.exe`, `.pdb`, `.dwp`, or no extension), last written more than `trim-after`
hours ago (default 6; 0 never): each whose build record
(`.fingerprint/<package>-<hash>`) is gone, which Cargo can never use again, and
each copy but the newest of its name, with the 16-hex-digit hash taken out, its
package and kind, which its record names, and its crate root, which its dep-info
(`.d`) names first (one with none is kept);
and every `incremental` cache as old. A missing record counts only where the
newest output has its own. Libraries are never trimmed: two sharing a name are often
both current. In a profile where anything in `deps` or `incremental`, or one of
its folders, was written in the last ten minutes, every copy with a record stays,
and so it does while a running program names the target, a Cargo runs that shows
no other place it works in, or the machine will not say: Cargo leaves a fresh
copy's time alone and writes nothing before a test run starts it. A copy built
with other features may be the one that goes, and costs its own rebuild. A build
script's program always stays. From Cargo 1.100 a profile is
a folder with a `.cargo-build-lock`, and each unit keeps its outputs and its
record in `build/<package>/<hash>/`: the same rules hold there, by the kind its
record names, and no output is without a record. A cache is renamed before it is
deleted, so no build reads half of one. What it freed is reported.

An `outside:` entry may also name a `trim`: the project's own command that
removes only what no build uses any more, for a build tool AEP does not know.
It has to be safe while builds run. A beat runs each distinct one in the main
checkout, with every open effort's worktrees in `AEP_TREES`, whatever the beat is
about, and the main checkout
in `AEP_REPO`, once in `trim-after` hours, or on every beat while an effort is
over its limit; one that fails, or still runs after two minutes, is reported, and
the latter waits its hours out before the next.

**What an effort takes.** A beat, and `status`, measure each open effort's
worktrees with what they reach outside, and say how far that moved since the last
beat (with no heartbeat, since the first `status` of the last day); the report
leaves out what comes to less than 1 GB. One over
`output-warn` GB (default 100; 0 never) is named, and a beat has its agent told
once. Sizes are kept in `.aep/scratch/output.json` with each Cargo cache's own,
read again only when its folder's time changed, and a beat spends 30 seconds on
them at most: one cut short says "at least". A catch-up the human asks for
trims and measures nothing.

**builder.** Builders share the effort's surface by default. `builder <effort>`
makes `.aep/worktrees/<effort>.b<n>`, beside the surface, detached at the tip of
the effort branch, after the same machine checks as `open`, and runs `setup:`
in it; it refuses past `builder-worktrees` (default 1, 0 refuses all). A
worktree inside the surface, whoever made it, counts as a builder.
`--release <name>` removes one, also once its effort closed or merged,
refusing one with uncommitted changes, a `git status` that fails, or
commits on its head that no branch holds and the effort branch does not carry
patch for patch, unless `--discard`.

**gate.** `gate:` in `.aep/settings.md` names one command, the one CI
runs or its fast part; empty, the default, means none. It is read from the
base's copy of that file (the primary remote's, where there is one), so a
change cannot choose the command that judges it; a script that command calls is
the branch's own copy, which is why CODEOWNERS names it (19.1). A command only
the branch proposes is run by `aep gate`, which says so, and by nothing else. It runs in the effort's
surface, with its output in the surface's `.aep/scratch/<effort>/gate.log`,
a failed run's kept beside it (`gate-failed-<time>.log`, the last five),
for nine minutes at most, or `--limit`: past the limit its whole process tree is stopped and
the gate has failed. A pass is recorded in the main checkout's
`.aep/scratch/<effort>/gate.json` under a key made from the command and the
content of every file it could read (tracked, changed and untracked, not
ignored), so the same files are never checked twice. A pass under a `--limit` past nine minutes is judged on every file, as
`close` and `land` do, and its limit is kept, so they go by that pass or run with the same limit. A failure is never
remembered, and neither is a run during which files changed. `close` runs it
once the branch is up to date with its base, and not on a `--stop`; `land` runs
it on the files that land, so under a gate it refuses a worktree with
uncommitted changes, one it made itself included. Both go by a pass on every
file, save the status and index `close` itself then commits,
and refuse while the gate fails, with the end of the output. `aep gate` and the
Stop hook also accept a pass that differs only in this effort's own records,
the index and an older `friction.md`, so ticking a check costs no run. `--when-ticked` is the Stop hook's form (18): it does nothing until
every check is ticked.

**long.** `long:` names what takes longer than a gate may, run for a day at most in the same
way, its output in the main checkout's `.aep/scratch/<effort>/long.log`. For an effort it runs
in the surface, with nothing uncommitted, and the pass is kept under a key made from the
command and, for each file the effort changes against what it merges into, its path, mode and
whole content, its records apart. So a base that moves on in other files keeps the pass, and
an edit anywhere, or a merge that changes one of its files, asks again. A run during which the branch
moved, or that left files git sees, did not judge what is there. Where `long-when` is
`landing`, `close` and `land` refuse until that key passed, except on a `--stop` and for an
effort that changes nothing but its records. `--skip <why>` lets it through with the reason
under `# Decisions`, for the reviewer and the human to weigh; it is refused once they failed on
that same work, and while they run. A run says it is alive by a file it writes every 15
seconds, since a process number can pass to another program: silent, it is over. The tests
run apart from the command, so where a runtime stops that one they go on, unless it ends all
that was started; they write down how they ended, with what git saw then, and whatever asks
next takes that in: a failure is one, and a pass is one where nothing changed
under it.

`long --base` runs them on the default branch's remote copy, fetched first, in a worktree of
its own, `.aep/worktrees/long-tests`, kept so that a run builds only what changed. It does
nothing where no work outside `.aep/` landed since they last passed, and does not repeat a
commit that failed without `--again`. A failure lists what landed since the last pass. What
the run leaves is named and cleared, since the worktree was clean at that commit, or named with
why it could not be and kept as the run's; the result stands either way; anything
else there, a change, a branch, a commit no branch has, stops it and stays, and after a run
cut short it is named, and only `--clear` removes it, since it cannot be told from a person's. `--end` removes the worktree under the same
rule. Under `nightly`, `status` and the heartbeat say they are due once work landed and the
last run is twenty hours old. Two runs of one never go at once.

**wait.** An effort that needs what another makes records it, in the main checkout's
`.aep/scratch/<effort>/wait.json`: for whom, what they give it, what it does then. Its thread
ends its turn and starts no timer. The answer says which files both change and where git would
have them conflict now (`merge-tree`), and that this alone is no reason to wait. A wait for
what landed is not recorded; one for itself, for no effort here, or that closes a circle is
refused, the circle named, and two asked at once are judged one after the other. Landed is what
the base says, whatever its branch did since; for one still open, that its spec there reads
`implemented` or came there in one plain commit with no other effort's, since another branch
may have merged an early copy; where that cannot be told, it says so, and that deleting the
branch of one merged by hand settles it. `land`, and the tidy after a merge, print `wakes`: each thread that
waited, with the message that wakes it once all it waited for landed, until that effort says
`--done` or its branch carries the landings. `--done` says what landed, as which commit, and
which files both change.

**prototype.** Opens `prototype/<slug>` from the default branch, in
`.aep/worktrees/prototype-<slug>`, with the record from `.aep/scratch/<slug>/`, and goes back
to one that exists. `--ready` refuses what is not committed, so what the human tried can be
found again, and keeps how to try it in the record; the board, the catch-up and the session
hook then name it as waiting for them. `--drop` removes the worktree and the branch, refused
with uncommitted work, while the worktree is off its branch, or while an open effort or active
vision names it, and writes down
the commit that brings it back first, in `.aep/scratch/prototypes.json`. No sweep touches one.
A branch of that name without a record is somebody's own and left alone.
`open` never starts real work on a prototype's branch, nor from a record with words not
committed; a vision's prototype that is not on this machine is a warning, and `prototype: none`
in a spec means none. `close` and `land` refuse an effort whose history holds a prototype's
commits the base has not: by a merge, the record left out or not, or copied one by one, which
its author and time tell, until each is reverted; or whose `prototype:` stands without a line on what it took. A squash leaves
no commits to see, so that line is all that tells of it.

**footprint.** The list of what an effort left on this machine outside its worktree,
and the agent's answer to each line. A machine makes the list, so nothing is
forgotten; the agent decides what goes, since another agent or the human may still
need a thing. Nothing here deletes or ends anything on its own.

- **Files.** Before a call runs, the guard hook writes down every path in the OS
  temp folder the call names that does not exist yet, with the effort whose
  worktree it runs in or names and the helper that ran it, in the main checkout's
  `.aep/scratch/footprint.jsonl`. A file there afterwards, born within two hours of
  its record or moved in since, is on the list of the effort that named it last
  before it was there. A name whose end only the shell knows (`x-$$`) is recorded by
  its start, and what it finds says so. One outside the temp folder, one that was
  there before, and one that is or holds a checkout never is. A program that picks its
  file's name itself (`mktemp`, `New-TemporaryFile`) is refused in an AEP
  repository, with where to put it instead. What a script writes there by itself is
  not seen, and the skill page says so.
- **Programs.** Those whose command line, or on Linux folder, is in the effort's
  worktree or a builder's, and the containers Docker Compose or a dev container
  started from it. Windows and macOS do not say a program's folder, so the guard
  also records each command left running (in the background, `&`, `nohup`,
  `Start-Process`), with the session's own program where the runtime names it, and a program with its words that starts within ten minutes of
  it and goes to no other folder is on the list, marked as known by its words. One that stands under another session is that session's. Agents, editors, what these start themselves, terminals, and the
  asking command with its parents and its pipe are left out. One is ended with
  what it started and nothing else: a program older than its seeming parent was
  never its child, since Windows gives an ended program's number to a new one, and
  what starts while it ends is its own only where that can be shown. An editor, an
  agent, a terminal or a browser it opened stays, with what that started; one a test
  drives goes.

Three answers: `--remove <id>,...` deletes a file, or ends a program with what is its own,
as above, once its start time still matches, and `--remove all` is every file without
an answer, never a program, one known only by the start of its name, or a folder
that holds something another effort made, or this one keeps or disowned, which nothing
removes; `--keep <id> --why` says who still needs it;
`--not-mine <id>` leaves it alone for good. `close` refuses while a line has no
answer, except on a `--stop`, and `land` looks again where the effort was closed
before. The tidy after a merge clears AEP's own records in
`.aep/scratch/<effort>/`, by name, and names what was kept or came since, without
touching it. With no effort, the list is the files made for none. `--when-ticked`
is the Stop hook's form (18). Where the machine will not list its programs, the
command says so.

**close.** Refuses while a check is unticked, while a line of the effort's
footprint has no answer, while the branch lacks commits
from its base (the unmerged branch it stacks on, else the default branch's
remote copy, fetched first), or while the gate fails, unless `--stop`. Stamps
`status: implemented` (not on a stop), keeps the first two `--friction` lines as what slowed the effort (11.18),
regenerates the index, commits in the surface, and removes the worktree unless
the runtime owns it, the command runs inside it (read through a mapped drive
letter too), or a builder inside it holds work, keeping the branch; the tidy
after the merge removes it then. It refuses, unless `--stop`, while a builder
worktree holds work, and removes every builder worktree that holds none and
releases the letters into the surface, whether or not the surface stays.
Removal is the disk's, below. It runs from the main checkout or from inside
the surface, and sweeps after. On a merged effort,
judged against the default branch's remote copy (its upstream, else the same
branch on the primary remote), fetched first, it tidies:
removes every worktree left on the effort's local branches with their builder
worktrees and the letters into them, deletes those branches, and fast-forwards
the local default branch, keeping a worktree with uncommitted changes and
naming it; it reports `closed: "merged"` with `deleted`, `removed`, `pending`,
`letters` and `kept`. Landing runs it once more after every merge.

**land.** One step per call, safe on every wake, from the surface or the main
checkout: a merged effort is tidied (`merged`); a branch behind its base gets
the base merged in (`updated`: run the checks again) or, on a conflict, the
merge aborted (`conflicts`), save one in `.aep/index.md` alone, which is written again from the
files; an unclosed effort is closed as `close` closes it;
the branch is pushed; the pull request (GitHub, found by branch) gets the
`AEP` fold written at the end of its body from the spec (`gh pr edit
--body-file -`, only when it changed) and is marked ready; without a merge grant it stops (`ready`); pending required checks stop
it (`waiting`), failing ones too (`failing`, each in its service's own words in
`checks.said`), unless `--bypass` under
`bypass: allowed`, whose reason is committed under `# Decisions` first. It writes that
reason itself in one case: every failing check is a GitHub Actions job of this repository
that ran no step and carries GitHub's own annotation that payments failed or the spending
limit was reached, the repository's `gate:` passed on this head, and nothing else stands
in the way, since `--admin` passes every rule at once: no review is wanted, every required
check has reported, the branch's rules can be read and hold no other kind, and none takes an approval back at a
push, which the note of the reason is. A check nothing requires stops no merge; those GitHub
never started, by the same proof, are named in `checks.never_started` and in `summary`, under a bypass too. Before the
merge they are also written under `# Decisions`, once, where that push is free: the base's rules can be read and
are all of a kind that requires no check, no review counts, which a push could take back, and the spec has no
uncommitted words. A note a run was cut short before committing is taken back by the next, which writes its own,
where the file is the commit and that one line to the letter. After a push it waits up
to six seconds for the forge to show it. Then it
merges with `gh pr merge --squash --match-head-commit <head>` (`--admin` under
a bypass) and tidies. It prints `state`, the pull request, `summary` and
`next`. Other forges land by the landing page's steps.

**launch.** `launch <effort>` starts the thread of one open effort, or says how, by the app
it runs in (`--app` where that cannot be seen: a thread of a Claude project is known only by how its
first message opens, which Claude does not document). The name, the folder, the branch, the model and the level come from the effort's
spec and the roster, the first message from `launch.template`. In Claude Code it runs
`claude --bg` itself and passes no permission mode; in T3 Code it prints the
`t3_thread_launch` call, linked back to the vision's thread; in a Claude project it prints a
`Start:` line with the effort's model and level, and `--brief` gives the thread that line made its instructions. Run again it
starts nothing twice, and one lock keeps two commands from starting the same effort. Its
thread is known by its session, else by its name inside this checkout, else by the folder it works in,
and `known_by` says which, since a folder may hold somebody's own session. The `state` is
`started`, `to start`, `working`, `there` (idle), `resumed` (one that ended, carried on with
`--bg --resume`), `starting` (another command has it), `not seen` (given in an app whose
threads AEP cannot list) or `to run here`: in any other app the vision's session runs its
efforts itself. A session of Claude's gets a model of Anthropic's or none; with no roster no
model is named. What was started is kept in `.aep/scratch/<effort>/thread.json`;
`--again` starts a new one where that thread is known to be gone, and never beside one at work. It refuses for a vision
another session runs.

**take.** `take <vision>` (`--environment` in T3 Code, for the way back) writes `.aep/scratch/runs/<vision>.json`: the app, the session and
when. It prints whom to tell what, each effort's thread and how it stands, and the page to
read. Taken twice it is the same. `status` shows it, and `catchup --beat` elsewhere says only
to end that timer.

**project.** `--cards <folder>` has another folder's own scripts make its cards, writes them here and nothing there, and
refuses a release before 5.15. `project` prints the instructions of a Claude project on this repository, from `project.template`, with this
computer's folder and the opening of `AGENTS.md` in them. `--cards` writes the cards to `.aep/scratch/cards/<name>.md` and
says how they are sent. A card opens with its name, its stamp and when it applies. The project's holds what the
human lets new efforts do there (`new-efforts`), whether GitHub shows the repository to everybody, asked once a week, the settings
of how work lands, the dated preferences of the team's and the person's own settings, `AGENTS.md` and `product.md` whole, each
rule and context by what its sections demand (how they open, their tables and their points), and each reference by its first lines, never a
`.local` file: up to 40,000 characters, the longest page giving way first and those two last. `aep-<release>` is the guide of the release this
script is of, and `aep-<release>-skills` what the conversation can do of explain, catch-up and show; both take sections of AEP's own pages
word for word. `aep-settings` has one line for each model and level: the fixed roles, each specialist the roster names and
each `only-when:` line, picked as `route` picks them, among what a Claude thread can run; and the home's dated preferences,
without the words quoted after them, up to 6,000 characters, the first ones counted in a line where they do not fit. A stamp is the first six
characters of the hash of the card's words; the settings card's is of the roster and the preferences, so that two releases that word it
differently do not replace each other's. A worktree has its main checkout's scripts make the cards, so two copies of AEP on one project
never do either; a main checkout on a release before 5.10.1 makes none.

**fold.** The `AEP` fold that ends a pull request or issue body, layout 1: a
closed `<details><summary>AEP</summary>` block holding one fenced `aep` block
of `key: value` lines, the keys `fold` (the layout number), `effort`, `vision`,
`stage`, `checks`, `grants`, `bypass`, `decisions`, `review` and `links`, in that
order, each on one line, `none` where empty. The pull request template records
it. `fold <effort> [--body <file>]` writes it from the spec, at the end of the
file where one is named, replacing an older fold or the bare comment of 5.1 to
5.3; `fold --vision <slug>` writes a vision's parent issue's; `fold read
[<file>|-]` parses one and stops, naming what is wrong, on a malformed one.
`reconcile.mjs` reads the effort from it first. A change to the keys is a new
layout number. It holds only what the repository holds, true for every
collaborator: the writer replaces an absolute, drive, network or home path, a
scratch or worktree location, a thread or session id, or a cap from the human's settings with
`<local>`, and reports what it left out.

**bodies.** Moves the open pull requests and issues (GitHub, `gh pr list` and
`gh issue list`) to the fold, for an upgrade from 5.3 or earlier. A body is a
candidate only by AEP's own marker: an `effort:` `reconcile.mjs` reads, or a
`vision:`; any other is skipped as not AEP's, and one naming an effort no local
branch holds is skipped too. Only the `AEP` section changes: the old fold or
bare comment goes with the blank lines after it, the fold `fold` writes ends
the body, and every other byte stays. A dry run unless `--apply`: a line per
item (`would rewrite`, `unchanged`, `skipped` and why), the old section and the
new fold under each one to rewrite, and each new body with `--json`.
`--apply` writes each changed body with `gh pr edit` or `gh issue edit
--body-file -`; `--apply 12,15` writes only those, and stops, writing nothing,
where one is not to be rewritten. Run again, it changes nothing. With another
tracker it stops and names the manual path.

**status.** Each open effort shows its stage, the later of what its record
shows (closed is land, every check ticked review, some ticked prove, a commit
changing more than its spec and the index build, else plan) and what its
`stage:` says, as the stage strip (`■■■◧□ Review 1/2`, 11.15) with its checks and
measures, its state (open, or waits on you) and its name; the JSON carries
`name`, `stage`, `stage_round`, `stage_index`, `measure`, `measures`, and `beat`,
the heartbeat in force with its last one. Progress is
by stage, not by ticks, because checks often sit at none ticked until late.
Each open effort shows its `effort:` level, and one above the cap
in force is listed as running at the cap until the human raises it; the board ends by saying where the
cap is and how to change it (11.9). Each active vision also lists its merged efforts (specs on the
default branch's remote copy naming it) and its open ones. It sweeps first and
sets `core.longpaths` on Windows. The board's `disk` gives free space against
the floor and mark, Windows long paths and `core.longpaths`, what is left under
`.aep/worktrees/` or outside it that belongs to no open effort, the folders
written outside the checkout that `outside:` does not declare, and the letters
into the project; each effort lists its builder worktrees, and each worktree
the disk it uses, what it reaches outside itself included and named, read
within 90 seconds, 25 at most for one folder. Below `disk-warn` the warning
names the three worktrees or leftovers that use the most. A folder beside the worktrees
that `setup:`, `quick:`, `gate:` or `long:` names, as in `--target-dir ../_long`, is the
project's own and no leftover, though it still counts among what uses the most. What needs the human
waits on them. The session hook reads the same board without sweeping or
sizing, and its warning points to `status`.

**board.** Writes `index.html` to the main checkout's `.aep/scratch/board/`
(per clone, never committed), or to `--out <dir>`: what waits on the human, the
open efforts with their checks and levels, what each active vision has next, the
efforts landed over the last 30 days, and each map and milestone. It reads files and
git only, and the page loads nothing: its style and its one script are inline.
Each open effort carries its name, its last note, a bar of five cells with each
stage's name under its cell, its checks and its measures, and each vision a bar
with a cell for every effort, in the look of 11.15.
A repository adds sections with `.aep/board.mjs`, its own file, exporting
`sections(context)` that returns `{ title, html }` items; a hook that throws,
returns another shape, or takes over 20 seconds is reported on the page, and
the board is still written.

`--serve` keeps it live with no model and no tokens: one background server a
project, on 127.0.0.1 alone and on a port of the project's own, which answers
only GET and only its own host name. While a page is open it looks at the size
and time of the files the board is drawn from every two seconds, rebuilds when
one changed, and tells the page, which puts the new board in place with what was
unfolded kept. At the right end of its bar, at every width, a page says whether it is
live and how long ago what it shows was drawn: `Live just now` in green, `Offline` in red
once the server is gone, and `Built` on a page nobody serves. Once it finds the server
again it takes the board as it is by then, before it says so. It ends with `--end`, or after eight hours with no page open. Run
again, or twice at once, it finds the one that runs, also where its record was
lost, unless `--port` put it on another port. What an effort's git history says
is read once and kept until a branch or the base moves.

What a model adds is one line an effort, by `aep note`, from its worktree or the main checkout. A note stops being shown, on the
board and in a report, once an effort it names has landed after it, its effort reached another
stage, or work was committed an hour or more after it; a beat then names it, for the one who
knows to replace it, and shows what the beat itself says of a running thread. The command
rations notes; the guard refuses an agent's other writes under `.aep/scratch/board/`
or to an effort's note, by a file tool or a shell redirect, and no
timer or heartbeat touches the board.

`--share <dir>` writes the board as it is now for others: one page that loads
nothing, by its own content policy too, is not live, and has had every string
through `stripLocal`, the words and values of a project section's markup included. It says when nothing changed since the last one, and then nothing
is published. The agent publishes it as an artifact only when the human asks,
over the last one where there is one.

**check.** Frontmatter, `use-when`, links, a spec's `effort:` and `measures:`, a vision's
`cap:` and `product:`, and a `title:` or `heartbeat:` in any of them,  ownership, index freshness, reference
version drift, links into retired paths (warnings), a drive page
(`skills/effort/drive.md`) never verified, whose covered files no longer match
its `verified:` fingerprint, or whose `paths:` match nothing (warnings, each
with the value to set), a context, rule or reference whose `paths:` match no file
(warnings), what is wrong with this machine's roster (warnings:
the same problems the session hook lists), word budgets for AEP-owned
files (section 15), and any paragraph of a Markdown file outside `efforts/`,
`scratch/` and `worktrees/` that tells agents to map a drive letter (`subst`,
`New-PSDrive -Persist`, `net use` to a letter, `DefineDosDevice`, DOS Devices)
with nothing in it saying not to or to remove one, and a pull request or
issue body template whose fold is not the recorded layout, last and closed,
and any line of the protocol, a skill, an agent or a template, fences and
code spans included, that names a tool only one runtime has (`html_render`,
T3 Code's `t3_*` tools, `delegate_task`, `schedule_task`,
`watch_pull_request`, `ScheduleWakeup`, `run_in_background`, `mcp__*`, the
Agent tool) outside the runtime pages: the effort skill's `runtimes` and `in-a-project`, the
vision skill's `t3code`, `claude-code` and `claude-projects`, the launch and project templates, and the catch-up skill's `timers`.
Those pages hold each runtime's level, model, thread name, inline visual,
timer, way past a usage limit and checks wait, each with its fallback: the text
signs for a visual, a beat at the start of a turn where there is no timer. Exits non-zero on errors.

**usage.** Reads Claude Code transcripts for the project and its worktrees
(`~/.claude/projects/<mangled path>/`, sub-agents under `<session>/`). Per
session: weighted tokens (input 1, cache write 1.25, cache read 0.1, output 5,
deduplicated by message id), active time (gaps under 10 minutes), sub-agents and
their types, the orchestrator's share, and the branch. Files are streamed.
`--hours` cuts each thread's time at every record it wrote and gives a piece to what ended
it: the model, tests and builds, waiting (another thread, checks, a loop), AEP, helpers, or
other work. It names the largest, the commands that took the most, and how it counted; time
until the human wrote, until a timer, and pauses over ten minutes stand apart. A command the
settings name as `quick:`, `gate:` or `long:` counts as a test.

**Asking git once.** Within one command git is asked each question about refs, commits and
settings once, and asked again after anything that may have moved one. What the board and the
commands read of a branch is kept between runs under the branch's own commit and the base's,
so a commit or a fetch is seen at once. A branch that landed is not judged again while its own
commit stays and the base only grows, unless a commit there says it reverts something or takes an
effort's spec away. A list of a branch's efforts that git could not give is not kept. What
the board reads of the base alone is kept under the base's commit. On Windows a question goes
to git itself where a launcher stands before it on the path; what changes something goes the
usual way, with the launcher's folders. Nothing is deleted on a kept answer: the sweep asks git
again for each branch and worktree before it goes.

Other scripts: `index.mjs` regenerates `index.md`; `install.mjs` installs and
upgrades; `validate.mjs` is the check's validator; `reconcile.mjs` reports
tracker labels that drifted from the effort files, given the tracker's JSON with
`--observed`; `usage.mjs` and `guard.mjs` back `usage` and the hooks.

## 14. Index

`index.md` lists every AEP and repository artifact under `.aep/` in one compact
line each (path and `use-when`; for a reference, its version), grouped by
directory, followed by the active visions and open efforts. It is derived: `open`,
`close` and the installer regenerate it, and `check` fails when it is stale.

## 15. Budgets

| File | At most |
| --- | --- |
| `protocol.md` | 1,000 words |
| a skill's main file | 900 words |
| a skill page, an agent | 700 words |

`aep check` and `verify.mjs` enforce them. A budget is raised only by amending
this section with the reason.

---

# Part V: distribution

## 16. What ships

The payload: `protocol.md`; sixteen skills (`vision`, `effort`, `prototype`, `catchup`, `review`, `learn`,
`handoff`, `write`, `install`, `manage`, `labels`, `ci`, `repo`, `reframe`, `explain`, `show`) with their pages; five agents (`reviewer`,
`eye`, `scout`, `lookup`, `builder`); fifteen templates (`spec`, `vision`, `prototype`, `reference`, `context`,
`rule`, `pull-request`, `issue`, `agents`, `product`, `drive`, `heartbeat`, `launch`, `project`, `service`); the runtime scripts; `.gitignore`.
Seeds, written only where missing: `AGENTS.md`, `settings.md` (not where an
earlier release's rules still hold settings; the run says how to move them),
`rules/version-control.md`, `contexts/repository.md`, the label set, and the forge automation when offered.

| Skill | Pages |
| --- | --- |
| vision | `t3code`, `claude-code`, `claude-projects`, `orchestrating`, `running`, `iteration` |
| effort | `helpers`, `ui`, `fresh-look`, `tracker`, `landing`, `grants`, `start`, `levels`, `runtimes`, `in-a-project`, `sharpen`, `verify`, `footprint`, `services`, `tests`, `waiting`, `later`, `routines` |
| catchup | `timers` |
| review | `survey`, `threats` |
| ci | `faster` |
| learn | `product-docs`, `home`, `models`, `roster`, `routing` |
| write | `visuals`, `reports` |
| manage | `upgrade`, `upgrade-4`, `fresh`, `audit` |

## 17. Plugins and adapters

AEP ships one plugin for each runtime it supports: Claude Code, Codex,
Antigravity and Grok Build. `plugins.mjs` builds them into
`src/adapters/<runtime>/`, from the skills, the agents, the hooks in
`src/hooks/` and one row a runtime; they are committed, never edited by hand,
and `--check` exits non-zero when a file is not what it writes, is missing or
is extra. It builds these too, from the same rows: the marketplaces at the
repository's root (`.claude-plugin/` for Claude Code, `.agents/plugins/` for
Codex, `.grok-plugin/` for Grok Build) and `INSTALL.md`, which gives each
runtime the commands to install from GitHub and from a checkout, to update and
to see it is there, none of which asks a question, so an agent can run them.

**A plugin works wherever it is copied.** A runtime's cache holds the plugin's
folder and nothing beside it, so each carries what it needs: its manifest, the
skills and agents as pointers to `.aep/`, the hooks, the icon
(`src/assets/icon.png`), a README, the license, and AEP itself in `aep/`, which
`/aep:install` and `/aep:manage` read and install from. Nothing in it names a
path outside its folder.

| | Claude Code | Codex | Antigravity | Grok Build |
| --- | --- | --- | --- | --- |
| manifest | `.claude-plugin/plugin.json` | `plugin.json`, Agent Plugins 1.0.0 with Codex's part under `com.openai` | `plugin.json` | `plugin.json` |
| a skill | `/aep:effort` | `$aep:effort` | `/aep-effort` | `/aep:effort` |
| agents | five | none: a Codex plugin cannot carry them, so the skills name the role files | five | five |
| hooks | native | through the bridge (18.1), once the human trusts them | through the bridge | through the bridge, less the session's start |

In Claude Code and Grok Build `reviewer`, `eye`, `scout` and `lookup` deny the tools that edit
files or start agents, and `eye` is given the one that opens a file and no other. In Claude Code `ci`, `labels` and `repo` start only when
the human types them (`disable-model-invocation`), so their descriptions cost no session
anything; `install` and `manage` stay open to the agent, which offers them.

**In a repository.** `adapters.mjs` renders the same pointers into a repository
for `install.mjs --adapters`: `claude`, `opencode`, or `agents`, which writes
`.agents/skills/` for any runtime that looks there. A runtime with neither
follows `AGENTS.md`.

`--adapters claude` also merges guardrails into the repository's
`.claude/settings.json`: a sandbox that limits writes to the project, and deny
rules for edits to shell profiles, keys and system folders.
`adapters.mjs --guardrails <repository>`, which the human asks for through
`/aep:repo`, merges the same alone, for a repository that runs the plugin, and
adds deny rules for the git commands that drop uncommitted work, in both
shells. No install or upgrade adds those by itself. A deny rule holds in every permission mode. What is there
is kept, a second run adds nothing, `--dry-run` writes nothing, and a file that
does not parse is reported and left alone. Merging is not denied: the guard
lets a granted merge through and asks about any other.

## 18. Hooks

The hooks are one implementation, in `src/hooks/`, which every plugin carries.
As Claude Code runs them:

- **SessionStart**: `check-version.mjs` (notice when the repository declares an
  older release) and `session.mjs`, which adds context: the AEP version, a
  pointer to `product.md` when it exists, the open efforts with their levels and active visions, the effort cap, the
  preferences in the three settings files in their order (without the
  frontmatter, which the scripts read, each capped, and the project's two only
  where they hold one), and the names and
  versions of user-scope references, the roster's mapping with the `aep route`
  command and any gap, each effort's stage, tier and role, the name its
  thread carries, a heartbeat that missed its time, and where knowledge is
  written (which settings file a preference goes in by how far it reaches, the
  home's references, the repository's `.aep/`; never the runtime's own memory). Outside an AEP repository it says what the tree's
  layout calls for: `/aep:install`, offered once; `/aep:manage` for a 1.x
  layout or an `.aep/` without its protocol; no automated path for Tenure;
  with the same preferences, references and memory rule, so no global instructions
  file has to carry AEP's rules. Outside any repository it offers nothing.
- **UserPromptSubmit**: `prompt.mjs`, in Claude Code and Codex. Beside a message that asks
  how, why, what or which, or to explain or compare, it puts one line: draw the answer if it
  teaches something, else just answer (11.15). It is silent on an order, a command, a
  timer's message, a notification and a long brief, and in a repository without the skill.
- **A grant is written by a hook, from the human's own pick.** `grants.mjs`, in Claude Code,
  on the answer to a question. `aep grants` prints one question, in one wording; where the
  question answered is that one to the letter and the answer one of its options, the hook
  writes `merge:`, `bypass:`, `product:` and `allow:` into the vision file, the open spec, the draft, or,
  before there is one, a file `aep open` takes it from, each line saying whose it is. `aep
  grants` names the place (`into`): the checkout that has the effort's branch, whatever its
  folder is called; where no checkout has it, the branch itself, on which the hook commits the
  spec with the answer; none for a finished effort, or for one only the remote has; and for a vision's effort the
  vision, whose grants hold for all of its efforts and whose question is the one asked. An
  effort with a yes of its own is asked about by itself, so that it can be taken back, and
  each answer says where the other still allows something. The first option is "Go on by
  itself": merge, pass a check that cannot run, make the small decisions. The wording of
  5.8.3 is still recorded. The hook writes in the session's own repository, or in the one
  the question names. An
  agent that writes its own grant is, to the runtime's own check, one giving itself
  permission, and is stopped; it cannot see a yes given in another thread. An answer in the
  human's own words, or to another wording, is recorded nowhere. The guard refuses the
  question with its answer filled in, an agent answering it for another thread
  (`pending_request`), and the hook run by hand, but no other script of that name. In the other runtimes the agent writes the
  grant from the human's words. AEP changes none of the runtime's own permission settings.
- **What a vision's session opens is the vision's.** `prompt.mjs` keeps which vision a
  session runs (`/aep:vision <slug>`) or was started for ("Read the vision first: <its
  file>") in `.aep/scratch/sessions/`, and `aep open` writes `vision:` from it;
  `--vision none` keeps one out. Elsewhere open says which vision runs here.
- **A question at the end of a turn is thought over once.** Where the human's yes is on
  file for the work here and the last message ends on a question, `stop.mjs` gives the agent
  the facts, what `aep may` says and where the checks stand, once a turn. It orders nothing:
  the agent judges whether the question is truly the human's, and may end on it. It is
  silent without a yes, after it spoke, and while work runs in the background.
- **A refusal does not stop the work.** What Claude Code's auto mode refuses is kept in
  `.aep/scratch/refused.jsonl` (`PermissionDenied`), and the guard puts one line beside that
  session's next call, once: no other way to the same act, put what needs the human under
  `# Needs you`, go on with what does not wait on it.
- **Helpers run on the human's models.** Claude Code's `web-fetch` and `Explore` choose a
  small model themselves. Reading a page is a lookup's job, else a scout's, and exploring a
  scout's: where the call names no model and the roster gives that job to another, the guard
  sends it back with the one it gives.
- **A spec left behind.** Under Claude Code the guard also puts one line beside
  every third commit in a row that leaves the effort's spec as it was, with how
  many checks are ticked and what to bring up to date, since the next agent, the
  vision and the board read the spec alone. It refuses nothing, and takes no turn
  of its own; a merge of the base does not count.
- **A loop that watches.** Once a session it tells an agent whose loop sleeps and asks git or
  the forge again about `aep wait`, and that the runtime has a wait for checks. The loop runs.
- **PreToolUse**: `guard.mjs`. Where it crashes or runs out of time it decides
  nothing, and the runtime says so: a merge by a forge's tool then stops
  (`onFailure: block`), any other call meets the normal permissions. On shell tools it returns `ask`, with a reason,
  for merging a pull request, publishing a package, creating a release,
  force-pushing, pushing the base branch, or pushing tags. A merge is allowed
  when the forge's CLI (`gh pr view`, `glab mr view`), asked exactly as
  the merge names its pull request, returns one in a repository that is one of
  the clone's remotes, not from a fork, whose head and base commits are both
  present locally, and whose head, against that base commit, adds effort
  specs that all grant it and modifies or deletes none: a spec grants with
  `merge: auto`, or where the vision file it names by its bare slug, read on
  disk in the main checkout, does. That covers `gh pr merge` and `glab mr merge` by
  branch, number, URL or none (the current branch), run as a command of their
  own, after a leading `cd <dir> &&`, or piped to `head` or `tail`; the merge
  tools of T3 Code (`pull_request_merge`, whose `expectedHeadSha`, like
  `--match-head-commit` or glab's `--sha`, must be that head or a prefix of it
  of at least seven characters) and the GitHub and GitLab MCP servers; and
  `aep land`, run as bare `node` on the repository's own `aep.mjs`, unchanged
  from the default branch, for the effort the current branch holds, which it
  otherwise leaves to its own refusal. A nested shell's verdict counts only
  for a plain `<shell> -c <script>`; a wrapper that changes the directory or
  the user makes a merge one it cannot verify. `--admin`, or `aep land --bypass`, is allowed where every added spec
  is also granted `bypass: allowed`, and asked otherwise. It still asks for
  auto-merge in any form, a stack
  merge, another repository named anywhere (`-R` before or after `merge`,
  alone or in a combined shorthand), `GH_REPO`, `GH_HOST`, `GITLAB_REPO`,
  `GITLAB_HOST`, `GL_HOST`, `GIT_DIR` or `GIT_WORK_TREE` in the command, a
  merge chained or piped with other commands, a second target, a merge tool
  input it does not know (T3 Code's `environmentId` included), a forge that
  cannot answer, and a raw API merge. A `gh` or `glab` alias is read as what
  it expands to; one with placeholders or a shell is asked when it mentions a
  merge or a release. On write tools it
  returns `ask` for a path outside the project, its worktrees, the AEP home and
  the OS temp dir. It refuses (`deny`), with no grant lifting it, mapping a
  drive letter (`subst X: <path>`, `net use X:` to this machine,
  `New-PSDrive -Persist`, a DOS Devices registry entry, `DefineDosDevice`),
  saying to turn on Windows long paths and how, while it lets `subst X: /D`
  and listing through; `git worktree add` into a `.aep/worktrees/` folder; and,
  in an AEP repository, `isolation: "worktree"` on the Agent and Task tools
  and `EnterWorktree`, whether it makes a new worktree or moves into an effort's inside the
  session's own folder: Claude Code asks the human for each such move whatever the mode or the
  rules, and `cd` with full paths needs no move.
  A refusal anywhere in a command line wins over what it would ask. In an
  effort whose spec names a `vision:`, which runs
  unattended, every `ask` is a `deny` instead, its reason saying to record it
  under `# Needs you`, tell the vision and carry on; a merge grant the human
  then gives lands in the vision file. Every other act the guard asks about is
  allowed where the effort the working directory belongs to grants it by name
  in `allow:`, in its spec as committed at `HEAD` or in its vision file;
  outside an effort it is asked.

- **Stop**: `stop.mjs`. Where the session's checkout holds an open effort whose
  every check is ticked, it runs `aep gate --when-ticked` before the turn ends,
  then `aep footprint --when-ticked`, and sends the session back once a turn while
  a line of that list has no answer.
  A failing gate sends the session back with the end of the output. After three
  failures in a row it lets the session stop and tells the human. A gate that
  ran out of time only warns. The gate is silent outside an effort, mid-build, with
  no `gate:`, on a pass, and while any background task still runs, a dev server
  left up included. It looks at the session's own directory, so a session that
  works in the worktree from elsewhere meets the gate at `close`. In a thread a Claude project started it
  first runs `aep project --due`, in or outside an effort, and sends the thread back once a turn to hand over what that names. Until an effort's
  close is committed, `aep gate` and `aep close` run it over a current `.aep/index.md`; the close
  commits that index, and otherwise the old one is put back.

### 18.1 The bridge

Codex, Antigravity and Grok Build name their events, tools and answers
differently.
`bridge.mjs <runtime> <event>` turns the runtime's event into the one shape the
hooks read, runs them, and turns their answer into one that runtime obeys:

- a session's start adds the same context, with each skill's command spelled as
  that runtime spells it. Grok Build's model hears nothing a hook says there, so
  its plugin has none, and `AGENTS.md` alone tells its session about AEP;
- a shell command and each file a write or a patch touches go through the same
  guard, and the strictest answer wins. Antigravity is told `force_ask` where
  the guard asks. A Codex hook cannot ask, and Grok Build set to approve
  everything answers for the human (its plan mode and the agents it starts do not
  show whether it is), so there what the guard would ask it
  refuses, its reason saying that the human runs it or grants it. Grok Build
  shows a hook only the start of a call over 128 KB: a write is judged by the
  paths in it, and any other such call is asked. A refusal that names another
  way says so in its first 256 characters, where Grok Build cuts it. The plan a
  runtime keeps for itself outside the project, Grok Build's in its session's
  folder and Antigravity's in its artifact folder, is written unasked;
- a turn's end runs the same gate, and not where the turn was stopped or failed,
  the session is closing, or background work still runs.

An event the bridge cannot read stops nothing, and neither does what a runtime
never shows a hook: Codex sends none for text typed into a shell already open.

Runtimes without hooks rely on the protocol's text and the scripts' refusals:
the gate holds there too, at `close` and `land`.

## 19. Install and upgrade

`install.mjs --into <repo>` installs; `--update` upgrades; `--adapters` and
`--automation` write runtime adapters and forge automation on request;
`--dry-run` prints without writing. An upgrade replaces AEP's files and never
touches the repository's, then runs the installed `aep status`, whose sweep
removes the worktrees finished efforts left and the letters into the project,
and prints what it did. On Windows, install and upgrade set `core.longpaths`
on the repository and warn, with the command, while `LongPathsEnabled` is off.
An upgrade names each paragraph and list item of a runtime's global instructions file
(`~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, opencode's) that may repeat what AEP
now carries (the layout offers, the memory rule, the sub-agent model, the
precedence line, shipping AEP), with its lines and where it lives now, for the
human to judge (19.2): a match is a hint, so AEP removes none of it. A pointer to
`~/.aep/` is never named.
Both end by saying where the effort cap is and how to change it; while
there is no model roster, that the agent should propose one for the human
to confirm (11.9); and, on a fresh install or an upgrade from below 5.4.0
while there is no `.aep/product.md`, that the agent should draft one for the
human to confirm (11.12). `merge: ask` reads as `human`.

Every target reads `AGENTS.md` itself, so AEP writes no `CLAUDE.md`. Claude Code
(2.1.277 and later) reads it only where no `CLAUDE.md` or `CLAUDE.local.md`
stands in the folder it starts in or above it, so one that is there has to
import it. A project needs `AGENTS.md` alone. An install or upgrade by itself
changes no `CLAUDE.md`: it says in one line what the file lacks, and the list
(19.2) offers the change as a diff. Under the human's grant, `--claude-md`, or
`--adapters claude` where the file does not mention `AGENTS.md`, it makes one
that holds only a pointer the one line `@AGENTS.md`, and adds that line to one
with text of its own, every other byte kept. One that imports it already is left alone, with nothing printed.
`.claude/CLAUDE.md` is treated the same, its import `@../AGENTS.md`. A link is
never written through: not a symlink, not the one line of text git checks one
out as, not a linked `.claude` folder. Where a file in such a folder hides
`AGENTS.md`, the run says what to add. A file that cannot be added to safely is left,
and the run says why: UTF-16, unreadable, or ending inside a fence or a comment,
where an import would not be read.

An upgrade also removes what the running release retired since the one
installed, such as the five effort pages retired in 5.6, keeps a note the
repository wrote beside them or under one of their names (beside a skill that
still ships, only content AEP shipped is removed), and reports each link into a retired page with
its successor. `/aep:manage` then shows what else an older release left (19.2),
and offers an
audit (its `audit` page): what every session loads, what can go, and for each
hard rule that stays, the tool that should hold it, a gate, a deny rule, a hook
or a required check. It changes only what the human agrees to.

From 4.x, an upgrade also removes the retired payload (`policies/`, retired
skills, agents, templates and scripts) and its own marker in `position/`; removes
`references/*.md` files byte-identical to a 4.x seed, listing them; keeps every
other repository file, with old efforts as valid history; and reports each link
into a retired path with its successor. The manage skill's `upgrade-4` page
guides the agent through the rest.

A file AEP never wrote in a retired folder moves, whole, into this release's:
from `policies/` and `modes/` to `rules/`, from `tools/` or with a `version:` and
a `source:` to `references/`, else to `contexts/`, its folders in its name, with
a number where another file has that name. A page gets a `use-when` where it had
none, and a line on top that names where it came from and the template to fit it
to; `aep check` warns until that line is gone. 4.x kept `position/` out of git,
so an upgrade in a worktree copies the main checkout's files and notes them in
its `.aep/scratch/carried.json`. An original goes when the merge of the
branch that copied it is tidied, only where that branch committed the page itself since
the copy, the page that merged has every line of the original (half its words, three in
four of a short one, and each word with a digit), and the original is unchanged; else it stays and the
summary says why, with the numbers of the lines it lacks, never their words. A file git would ignore in its new place, and a link, a retired
folder that is one included, is not moved, and named. Run twice, it changes nothing.

A 4.x effort's tickets, plan and logs go to `notes/` beside its
spec on a fresh start, never into the spec.

A 1.x, 2.x or 3.x layout is upgraded through 4.x's path first.

### 19.1 The repository kit

`src/kit/` holds the files `/aep:install` offers when it sets a repository up,
and that `/aep:labels`, `/aep:ci` and `/aep:repo` offer alone: workflows
(the `integration` check, the pull request title lint, the labeler, releases
with changesets, `@claude`), Renovate (or Dependabot on request), issue forms,
CODEOWNERS (which owns the workflows, `.claude/`, AEP's rules and the gate's
script as well as the code), SECURITY and CONTRIBUTING, the default-branch ruleset and the
settings calls, and a starting shape for an empty repository. The kit ships in the distribution and
is never installed into `.aep/`; `~/.aep/kit/<same path>` overrides any file.
`kit/README.md` lists every file, its `{{placeholders}}` and what to detect
before writing it.

Every piece is opt-in. An agent reads the repository first (the default branch,
visibility, package manager, root scripts, existing workflows, required checks,
templates, label config) and merges into what exists rather than writing a
second copy; it never renames a required job. The defaults are the developer's
setup brought to current practice:

- every workflow starts from `permissions: {}` and grants per job, carries a
  timeout, and never runs on `pull_request_target`;
- one writer per label family: the label job owns `status:`, `size:`,
  `type:` and `flag: breaking changes` on pull requests (from the
  conventional title and a `BREAKING CHANGE:` footer), `flag: dependencies`
  and `flag: release`; the labeler owns only an `area:` family; people,
  agents and issue forms own the rest;
- one list of 11 conventional commit types drives the title lint, the pull
  request template and the label map;
- the ruleset on the default branch requires a pull request, the
  `integration` check on an up-to-date branch and code owner review, squash merges only, and blocks
  force pushes and deletion; maintainers and admins bypass it only through a
  pull request, and an agent never does. Each workflow declares its own
  permissions, whatever the default token allows.

**Faster CI.** The `faster` page of `/aep:ci` makes a project's CI at least twice as fast, aiming for four times. An install or
an upgrade offers it where the checks a merge waits for take over five minutes. It measures first, uses one machine whole before it adds
machines, and proves that the same checks still run and still stop a merge. A faster machine comes last and is the human's to
choose, with what it costs a month. Tried on this repository on 2026-12-27: from 6m52s to 1m27s from push to verdict, on the same free machines, in 5 billed
minutes in place of 7, with the same 4,906 assertions.

The suite checks that the kit's files and its README agree, that no workflow
lacks top-level permissions or uses `pull_request_target`, that the type
lists match, and that every label named exists in `seed/labels.json`.

### 19.2 What an older release left

`aep upgrade` reads everything AEP has ever asked a repository or a person to
write, and lists what still has an older shape, numbered, each with what to do.
Without `--apply` it changes nothing, and it does not ask which release the repository came from, so
it finds what an earlier upgrade left behind, and an item is gone once settled:

- **the repository**: a `CLAUDE.md` that alone hides `AGENTS.md`, to go, its own
  words moved into `AGENTS.md` first, or, where something else hides it too, one
  without the import; an `AGENTS.md` with an
  older template's words, with the template's blanks, or that never names
  `.aep/protocol.md`; settings still in the old rules; no `gate:`; no `product.md`; a context, rule, reference, unfinished
  vision, product page or entrypoint that names a file git once tracked and no
  longer has, a command AEP no longer has, or `~/.aep/profile.md`, or that
  `aep check` has something to say about; a context, rule or reference with the
  title, sections or fields of a 4.x template; open efforts without a `title:`; a
  pull request template AEP wrote with an older release's sections;
- **the forge**, with `tracker: github`: open pull requests and issues AEP
  wrote whose AEP section is not the fold, or whose part for people lacks the
  headings of 11.15; labels of this release missing where the repository has
  some of them. A body AEP did not write is never listed, nor a fold whose
  values alone are behind, which `land` refreshes;
- **the person's machine**: `~/.aep/profile.md`, once no repository beside this
  one needs it; a missing or older roster; preferences that name this project;
  a global instructions file that says `profile.md` once it is `settings.md`,
  or, in a runtime with no AEP session hook, does not lead to `~/.aep/`; in
  Claude Code's own settings, an auto mode list without `"$defaults"`, model
  settings for a model the roster does not name, `CLAUDE_CODE_EFFORT_LEVEL`,
  AEP's old repository name, or a file that is not JSON.

A page under `.aep/` is part of the structure the release defines, so the upgrade's
pull request brings it to its template without asking: every requirement, reason
and fact stays, its form and what AEP renamed change, and what AEP does itself
goes. A rule the release contradicts is the human's to settle.

An `AGENTS.md`, a `CLAUDE.md` or a global file is a person's, so its item comes
with the change as a diff, old to new: only an older template's words are
replaced, what is missing is added at the end, and every other line stays. An
older template's words are whole paragraphs, word for word: one a person changed
is theirs. Nothing is ever cut from a global file, for which AEP gave out no
wording; its lines that may repeat what AEP carries are named, unnumbered. An
agent that would write one of these files anew drafts it under
`.aep/scratch/upgrade/`, and the list shows that draft as the diff; an
`AGENTS.md` not laid out as the template is named for one. Words that move from
a `CLAUDE.md` keep the headings they stood under. One that imports another
file, or has a relative link from `.claude/`, waits for such a draft, since
neither would work from `AGENTS.md`, and none is offered to go while `AGENTS.md`
could not be read.

The list prints each change's name, `<file>@<id>`, and `aep upgrade --apply "<file>@<id>,..."` writes exactly that
change, a `CLAUDE.md` whose words moved removed with it, keeps the line endings, and refuses a bare `--apply`, a file with no
change, and an id that is no longer the change's, since the human saw another.
A link in the repository is never written through, and two global files that are
one through a link are one item, under the file's own name.
A file that is not
plain UTF-8 text, or that mixes line endings, is named as not looked at.

What only a reader can judge comes after, unnumbered: contexts and the product
page whose code had ten commits or more since they were last edited, and, with
`--from`, kit files that differ from this release's. What could not be read (no
`gh`, another forge) is named as not looked at.

`/aep:manage` replaces AEP's files, shows this list once, and updates what the
human names, each kind by its own command or by hand, open efforts in their own
surfaces. What they decline is listed again at the next upgrade. Its `fresh`
page goes further, on request: the repository's own pages written again from the
code as it is, every finished effort kept and its spec brought to this format, and no
application code changed.

## 20. Release

`node src/scripts/release.mjs <version>` stamps every shipped artifact whose
content changed, by content hash in `src/stamps.json`, sets the version in
`protocol.md`, and builds the plugins (section 17), whose manifests carry it.
It publishes nothing. `CHANGELOG.md` records each release with
upgrade notes.

## 21. Verification

`node src/scripts/verify.mjs` asserts behaviour, not wording:

- the shipped payload matches section 16, and the plugins, the marketplaces and
  `INSTALL.md` are what `plugins.mjs` builds, which `--check` fails when a file
  is edited or extra;
- each plugin, copied alone to another folder, holds all it names and installs
  AEP into a new repository, twice with no change; its hooks, run by its own
  command with its runtime's documented events, orient, stop a push to the base
  branch and run the gate;
- no shipped file or page names a project AEP only took ideas from;
- frontmatter, links and budgets hold for every shipped file;
- no shipped agent-facing text carries the emphatic absolutes of section 9, an
  em dash, or a curly quote;
- install into a temporary repository validates;
- `open` creates, re-enters and recreates an effort, and stacks with `--on`
  only under `allow: [stack]`, in the spec or its vision file;
- `review` reads the whole branch in build 1's first round and the delta
  after, refuses a third round and a raised `build:` whose spec is unchanged,
  and `land` refuses a spec that records a third round;
- a pull request body and an issue body rendered from the templates show the
  known order, the emoji headings, code highlights, a fenced block with a
  language and a `<details>` block, with the fold last;
- `close` refuses an unticked check and a branch behind its base, stops with
  `--stop`, and removes a worktree holding a path longer than 260 characters;
- `gate` runs the base's command and not the branch's, stops a whole process
  tree at its limit, remembers a pass by content and never a failure; `close`
  and `land` refuse while it fails; the Stop hook sends a session back three
  times at most and is silent everywhere section 18 says;
- `long` holds a landing only where `long-when` says, keeps its pass while the base moves and
  loses it to any edit, runs on the base only where work landed, names what landed since the
  last pass, and removes nothing a person left; `settings --tests` tells a repository whose merge
  deploys from one that releases by a tag;
- `wait` refuses a circle, a landing gives the message that wakes who waited, a sleeping effort
  holds no place, near-same work is named once and a shared file is not, a conflict in the
  index alone settles itself, and a loop that watches is told once;
- `prototype` opens, goes back, hands over only what is committed, and drops with the way back
  and never uncommitted work; an effort built from one has its record and none of its code, does
  not close with its history, merged or half hidden, or without saying what it took;
- `usage --hours` gives each piece of time to what ended it;
- `footprint` lists what a command made and not what was there, a program that runs
  from the worktree and not one that shares its name, removes only what it is told
  to, and each of its answers holds when given twice; `close` and the Stop hook hold
  the effort until every line has one;
- a session that starts in an effort's worktree is given its name, and one a person
  named is left;
- `reviewer`, `eye`, `scout` and `lookup` deny editing and starting agents, and the setup skills
  start only when typed;
- an install or upgrade adds no git deny rule, and the guardrails merge into settings that exist, twice without a change, and
  write nothing on a dry run or over a file that does not parse;
- `CLAUDE.md` is never created, is kept to the byte without a grant, and
  unchanged by a second run or where it imports `AGENTS.md` already; `aep upgrade`
  moves its words into `AGENTS.md` and removes it only as the diff accepted;
- `check` warns on an entrypoint over 200 lines and on a shouted rule in the
  repository's own instructions, and not on one in a code block;
- `open` and `builder` refuse below the disk floor and warn below the mark;
  `builder` caps isolated worktrees and refuses releasing unkept work; a held
  removal is recorded and a later `status` finishes it without following a
  link out; `status` removes merged efforts' worktrees and never an open one;
  `close` and the sweep release drive letters into the project; long paths
  warn or refuse as set; an upgrade sweeps; `check` fails on an instruction to
  map a letter; the guard refuses mapping one and worktrees AEP did not make,
  all through a stand-in for Windows' `subst` and `reg` on every platform;
- the guard decides correctly on push, force push, tag push, base-branch push,
  merge, publish, release, ordinary commands, and writes inside and outside the
  project;
- `check` rejects an `effort:` outside `low`, `medium` and `high`; the cap is
  high by default, set by the human's settings, lowered by a vision, the lowest wins and
  a bad value is ignored and reported; `status`, install, upgrade and the
  session hook say it; `open` starts an effort above its cap at the cap, and
  `status` lists the ask to raise it;
- `board` writes a self-contained page from files and git alone, with every
  section the board names, and a project hook's sections, or its failure, on it;
- `board --serve` answers only this machine, sends a page that is open the
  change when a file or a ref moves and nothing while none does, starts once,
  and stops when told; `board --share` writes a page with no local path or
  request in it, and says when nothing changed since the last; the guard refuses
  an agent's write to the board's own files, and `aep note` keeps to its limits;
- `catchup` reports a running, waiting, stopped, failed and landed effort, an
  at-least and an at-most measure, none, and a beat where nothing changed, the
  same data drawn as Markdown and as a page that loads nothing, and written out as one
  under two fifths of its size that says as much and links to the look alone; an input with
  an unknown name or key is refused; who is woken, and what becomes of the timer,
  follow 11.14; a second run in the same minutes says the same;
- `heartbeat:` reads short and long, from a vision, a spec and each settings
  file, the nearest winning choice by choice;
- every colour, bar and heading mark that AEP's commands, templates, skills and
  page use is one of 11.15's, and a name is the same wherever it is shown;
- `check` warns on a drive page whose covered files changed since its
  `verified:` fingerprint, including across a squash merge, and is silent when
  it is fresh or absent; `close` and spec checks are as
  before;
- `fold` writes the layout-1 fold from a spec and reads it back unchanged,
  writing it twice changes nothing, `fold read` stops on a key missing or out
  of order, another layout or a bad value, `land` writes it into the pull
  request's body, `check` fails a body template whose fold is not that layout,
  last and closed, and `reconcile` reads the effort from the fold or from a
  bare comment;
- `bodies` gives a 5.1 comment or 5.0 fold body the layout-1 fold, every other
  byte kept, leaves a body without AEP's marker alone, writes nothing on a dry
  run, only the numbers `--apply` lists, and nothing on a second run, and no
  local path reaches what it writes;
- the shipped skills carry the iteration kit, the drive page, the product
  page, new words, the ladder, the premise, the number, the
  adversarial round, the arena and the lever;
- `usage` totals a fixture transcript correctly;
- upgrades of a 4.x, a 5.3 and a 5.5 fixture remove, keep and report as
  section 19 says;
- the suite in parts, as CI runs it, holds every section once, and the required check fails unless every part passed;
- a card of a folder where none of a project's threads work is sent once it changed, and asking for it writes nothing there;
- the release stamps match the content.

---

# Part VI: rationale

**Why six rules and not more.** Each guards something irreversible or
foundational: truth, human authority, the blast radius of writes, reviewability,
evidence, and the human's time. Everything else a model of this generation does
well when it knows the vision. Forty rules read as preferences and get applied
unevenly; six with reasons are applied at their edges.

**Why one owner.** Coding parallelises less than research. Measured runs showed
fixed orientation cost per helper and incoherent design when one look was split
across agents. Helpers remain for read-only fan-out, fresh review, and genuinely
independent slices.

**Why no tickets.** Ticket files were mostly copies of the spec and pasted
verification output. The spec's checks carry the same contract in a tenth of
the text, and the branch's commits carry the history.

**Why questions up front.** The human's attention is the scarcest resource.
Asked once about vision, they can leave; asked mid-run about defined steps, they
must stay.

**Why the user-scope home.** Tool and machine knowledge was rediscovered in
every repository and every session. Shared once, it is found without a search.
The settings files replace per-project memory files that no other agent or
runtime could see.

**Why one settings file in three places.** One `profile.md` for everything put a
note about one project in every other project's session, and settings sat in the
frontmatter of two rules. One name and one shape, with `.local` for what is one
person's, is the convention people know from their tools, and the question of
where a line goes becomes how far it reaches. What decides whether a change may
land stays with the team, because a file nobody else sees must not weaken it.

**Why hooks.** A rule that must not bend is better enforced than repeated. An
`ask` keeps the human in charge without blocking work they already allowed.

**Why a gate and a Stop hook.** An agent that says the tests passed is asked to
be honest; a script that runs them is not asked anything. The check an agent
cannot skip is the one that lets a human look away. It reads the command from
the base because a change that fails could otherwise pass by editing the
command, and it lets go after three tries because a loop that cannot end costs
more than a question.

**Why prototypes never merge.** A rough version is quick because it skips what makes code
last, and the quickest way to lose that care is to let it in by the back door. Kept apart, it
may be as rough as it likes, and what it taught, how the thing should look and behave, is
what costs the most to find out any other way.

**Why three speeds of tests.** Measured over two days in one project, tests, builds and what
watched them took more than half of all thread time, and much of it repeated what an earlier run
had said. When the longest ones run is not AEP's to choose: where a merge is production they
come first, and where a release is a step of its own they need hold nobody up.

**Why overlap does not wait.** In the same two days six threads spent about 32 hours asking
git whether another had landed, most over files they only shared. Merging second costs
minutes and happens once; a wait costs the whole of the other effort. A real need still waits, but
asleep, and the landing wakes it, since that is the moment anybody knows.

**Why one round of review by default.** A fresh reader finds most of what any
number of readers find, and a reviewer asked for problems always returns some,
so each further round costs a full read and tends to return matters of taste.
A fix for an Important finding is new, unread code in a place already shown to
be fragile; that is where the second round pays.

**Why fewer pages.** A page of general craft was a fix for models that skipped
it. Once the model does it unasked, the page costs tokens and, when its advice
is a little wrong for the case at hand, quality too.

**Why a visible cap on effort.** Measured on a vision of four parallel
efforts, high reasoning effort paid for itself on design and hard bugs and was
spent for nothing on relays, merges and docs. A level per effort puts the cost
where the difficulty is. A cap the human never saw would be a limit they could
not reason about, so every place that starts work says where it is.

**Why woven, not a command each.** Nobody remembers to run an opt-in skill at
the moment it pays, so each idea is placed at the step of the loop where it
applies, and runs there by itself: sharpening when a spec is drafted,
reframing when a vision is new, the adversarial round as the second review.
Nothing new is required of a repository: the product page, the drive page and
the board hook are optional, and existing visions, efforts and specs work as
they did.

**Why measure.** AEP 5 exists because AEP 4 was measured. `aep usage` keeps
every later release honest.
