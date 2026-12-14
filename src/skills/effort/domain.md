---
use-when: "the words the problem is described in are doing damage: one word meaning several things, several words for one thing, or a term nobody can define"
---

# Domain: get the words right

Requirements built on muddled words look agreed and are not. The tells:

- one word, several meanings ("order" is a cart, a row and a shipment);
- several words, one meaning (user, account, customer, member);
- a word nobody can define without an example;
- a word the code and the humans use differently;
- an entity that is really a state (a "pending order" is an order).

## What to do

1. Collect the vocabulary in use: in the request, the code, the product
   documents and the human's words. Where they differ is the finding.
2. Define each contested term by what it excludes. A definition that excludes
   nothing is a synonym for "thing".
3. Where one word covers two concepts, name both. Where two words cover one,
   pick the domain's word and say which loses.
4. Check the model against behaviour: what each thing can do, what is always
   true of it, what changes it.
5. Name code after what things are to the domain, not their technical shape
   (`Orders`, not `OrderRepository`).

## The field's words

The field the problem belongs to usually has sharper words than the request:
the terms a top professional would use for it (`[[skills/effort/sharpen]]`).
Name the one to three the work turns on, each with a source you opened that
uses it your way. Put each in the `## Vocabulary` of the context it belongs to
(`[[templates/context.template]]`), with its source, so the next effort uses the
same word; and introduce it in your report with a `New word:` line
(`[[skills/write]]`), so the human learns the field's words as the work goes.

Use the domain's own words, not better ones you invented. Model only what the
change needs. Settle terms in the spec first; once a term is stable and outlives
the effort, move it into a context.
