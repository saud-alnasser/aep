---
use-when: "writing the manual of an outside service this project calls: how to use it, what it costs and the limit the human set"
---

# Template: service manual

Copy to `.aep/references/<service>.md`, or to `~/.aep/references/<service>.md`
where the account and its limit are the same in every project. Look up what is
public, and ask the human for the rest. Never write a key or a password in it.

```markdown
---
use-when: "calling <service> from code, a test or a tool here"
version: <the API version used, e.g. 2026-11-01>
source: <the docs and the pricing page, with the date read>
---

# <service>

## Limits
| | |
| --- | --- |
| The human's limit | <the most a day, and in all, in money or calls; their words and the date> |
| The service's quota | <requests a minute or a day; who shares it> |
| What a call costs | <price for each kind of call used here> |
| Never from a test | <real payments, messages to real people, live data> |

## Use it here
The one client or command that calls it, which counts the calls. The names of the
variables that hold the account and key, and who hands them out.

## Test without it
The sandbox, the fake or the recorded answers, the command that uses them, and how
to record again. What only the real service can show.

## Traps
What went wrong, why, and the fix: limits that hit early, answers that vary.
```

A page with no limit from the human is not finished, and the service is not called.
