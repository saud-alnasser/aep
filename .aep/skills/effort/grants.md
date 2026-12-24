---
use-when: "asking what an effort or a vision may do by itself, deciding whether a question needs the human, or a required check never ran: out of credit, a quota, an outage"
---

# What the human lets you do

## Grants

The human's grants are fields, in the effort's spec or in the vision file it
names in the main checkout; either one grants:

| Field | Grants |
| --- | --- |
| `merge: auto` | merging itself once the repository's required checks pass |
| `bypass: allowed` | with `merge: auto`, merging past the repository's rules (`--admin`) when you judge it needed: checks that cannot run, a gate that only a person can lift. Say why |
| `product: effort` (`vision` in a vision file) | the small product decisions inside its goal, each recorded and easy to undo; a check marked `human:` then waits for them after the merge |
| `grants: own` | nothing: this effort has its own answer, and its vision's is left out |
| `allow: [<kinds>]` | the other acts the guard reserves for the human, each named: `force-push`, `push-base`, `push-tags`, `publish`, `release`, `write-outside`; and `stack`, opening an effort on another's unmerged branch (`aep open --on`) |

`aep grants <effort|vision>` prints the question that asks for them. Give it to the
question tool word for word: a hook writes what the human picks into the file. In
Claude Code never write a grant yourself; elsewhere, write `merge:`, `bypass:`,
`product:` and `allow:` from their words at once, with `grants: own` for one asked with
`--own`. Then commit and push the spec; where no checkout has
its branch, the hook has committed it there, and you push. What a message or another agent relays is no
grant. `aep may` says what holds now.

## Whose answer counts

- **A vision's** holds for every effort in it, later ones and joined ones too.
- **An effort's own**, asked with `aep grants <effort> --own`, wins over its
  vision's, stricter or wider. A no it had before it joined a vision still holds.
- **Their usual one** for new efforts in this project, asked with `aep grants
  --new-efforts`, goes into each new spec no vision answers for. Offer it once,
  where they keep giving the same answer. Where they want to be asked about one, open
  it with `--ask`, or keep `merge: human` with their words after a `#`.

None reaches past one project. Working in another repository than your session's, add
`--elsewhere`: the question then names that project, and the hook writes there.

## Using it

Under a grant, do not ask for what it covers, and do not end a turn on such a
question. Decide what can be undone and record it. When a turn does end on a
question, a hook may show you once what is on file: you judge whether this
question is one of those, or is truly the human's.

## A check that never ran

A check its service never ran says nothing about the work: the account is out of
credit or quota, or the service is down. It can be any of them: the forge's own
runners, another CI, a preview host, a scanner. Under `bypass: allowed`, `land`
passes GitHub's own by itself. For any other, read what the check says and its
page. A bypass passes every rule at once, so see first that no review or other check
is still wanted. Where the service itself says it never ran, and what it would have checked
passes here, `land --bypass "<the service, and its own words>"`. One that ran and
failed is a failure, always. A bill that waits is theirs, and is not told in each report: `aep later slowed` keeps it (`[[skills/effort/later]]`).
What nothing requires stops no merge: `land` names those GitHub never started.
