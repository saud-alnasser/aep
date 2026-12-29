---
when: a service that costs money or has a quota is about to be used, or the person names a limit for one
---
# A service that costs

**How sure:** written from sources and practice; no test job has used this page yet.

No page for it, or no limit on the page: it counts as paid without leave, and
nothing calls it. Work with its test mode, a recorded answer or a stand-in.

The limit is the person's. Ask once, with the price: which account, the most a
day, the most in all. Then write `.aep/services/<name>.md`:

```
# Maps

What it is for, in a line. Which account pays, never its key.

## limit

- a day: 2 USD
- in all: 30 USD
- never in a test: live addresses
```

- Both amounts, in the same unit: `USD`, `calls`, `minutes`.
- It counts from the main branch only, so a change to a limit has to land first, and waits for the person.
- Before each paid call, write its use down on the page under `## used`: `- 2027-01-03: 0.40 USD, forty addresses`, with the highest it can cost. Add up the day and all of it. It would pass a limit: do not call.
- The limit is reached: stop there, and say what the rest would cost.
