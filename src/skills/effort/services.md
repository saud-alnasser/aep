---
use-when: "a test, a tool or a check needs a service outside this machine: a paid API, a model, email, SMS, payments, cloud, or anything with a quota"
---

# Services that cost something

A call to an outside service can spend the human's money, use up a quota others
share, or reach a real person. So no test calls one on a guess.

## The manual first

Each service has one page, `.aep/references/<service>.md`, or `~/.aep/references/`
where it is the same in every project. It says how to use the service from here,
what a call costs, the limit the human set, and what never to do. Read it before
the first call.

No page, or a page with no limit? Do not call the service. Read its public
pricing and quota pages, fill `[[templates/service.template]]` as far as they go,
and ask the human once for what only they know:

- which account and which key, by the name of the variable that holds it, never its
  value;
- the most to spend or call, a day and in all;
- which acts are never for a test: a real payment, a message to a real person,
  live data.

Write their answer down at once, so nobody asks again. Where nobody is there to
ask, build and test against a stand-in, and put the question under `# Needs you`.

## Spend the least that proves it

1. **A stand-in** for every run that repeats: a fake, the service's own sandbox, or
   real answers recorded once and replayed. Unit and automated tests, and CI, use
   nothing else.
2. **A few real calls** for what only the real service can show, once, late, with
   the smallest input and the cheapest plan or model that answers the question.
3. **Count them in code.** The kit's one client for the service keeps the day's
   count, shared by every worktree, and refuses past the limit. Two agents
   testing at once would each stay under it and pass it together.

Before a run, say what it will cost at most. After it, put the calls made and the
cost in the check's evidence. A limit reached stops that test, not the effort:
carry on with the stand-in and ask. Never raise the limit yourself, make a second
account, or retry a failing paid call in a loop.

The same holds when a service says the account is out of credit, or blocked over a
bill: hosting, a registry, a model, a database, the forge. Finish what does not
need it and prove the rest against the stand-in. Where this effort cannot finish without it, ask
once, in your last message: which service, what it said, and what waits on it. Otherwise
`aep later slowed` keeps it (`[[skills/effort/later]]`), and the report leaves it out.
