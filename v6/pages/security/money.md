---
when: payments, prices, credits, refunds or invoices are built or changed
---
# Money

- The payment service holds card numbers. They never touch our server or a log.
- Prices, discounts and sums are worked out on the server. What the browser sends is a wish.
- Money is counted in whole smallest units or an exact decimal type, never in floating point, and with its currency.
- What happened is what the service says in its signed message, not the page the user comes back to. Check the signature on the raw body.
- Such messages come twice, late and out of order. Each is handled once, by its own number.
- Each call that moves money carries a key that makes a second try harmless.
- Two at once: a credit cannot be spent twice. The database decides, not a check before it.
- Amounts below zero, zero, very large ones and another currency are refused or meant.
- Each movement can be traced: who, when, how much, why.

**Prove** with the service's own test mode: paid, refused, broken off, the same
message twice, a refund, a changed price in the request. Real money moves only
when the person does it.
