---
when: it lives on someone else's platform and acts there: a chat bot, a browser extension, a script inside a game or a shop, a job that answers events
checked: 2026-12-28
---
# Bots, and anything on someone's platform

- **Way:** watch it run.
- **How sure:** the platforms' own rules; read the ones of this platform now, they change.

## First

- The platform's pages on limits, permissions and what it forbids. One of them can end the idea.
- A place of its own to try it: a test server, a test account, a private world.
- Events recorded there, to play back without the platform.

## How it fails

- Fine alone, blocked when it is busy. Limits are read from each answer while it runs, never written into the code.
- The platform sends an event twice, or in another order, or it was away for an hour. Then it answers twice. Remember what was handled, and store it before the answer goes out.
- It answers too late. Say "received" at once, and do the work after.
- It asks for more rights than it needs, and people or the store refuse it.
- A restart in the middle loses what it was doing.
- Anyone can send to its address. Check the platform's signature before acting on an event.
- It answers itself, or another bot, for ever.
- What strangers write to it is taken as an order, or is shown to others unchanged.

## Look at it

What it may do, and what it says to people, word for word. After it is live: its own numbers for some weeks.

## Try it in seconds

One recorded event in, the answer out. Then the same event twice, a refused call, and a restart between the two.

## Sources

- [Discord: limits are read, not written in](https://docs.discord.com/developers/topics/rate-limits)
- [Discord: an answer within three seconds](https://docs.discord.com/developers/interactions/receiving-and-responding)
- [Stripe: events that come twice, out of order or forged](https://docs.stripe.com/webhooks)
- [Slack: a workspace of its own to try things](https://docs.slack.dev/tools/developer-sandboxes)
