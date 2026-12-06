---
use-when: "a rebase, merge, or cherry-pick on an effort branch stops on conflicts"
---

# Resolving a conflict

A conflict is two intents a text diff could not reconcile. Recovering both is
the work; deleting the markers is not, and a resolution that compiles proves
neither intent survived.

1. **See the state**: which operation is in progress, which paths conflict, and
   what each side's history carries (`git status`, `git log --merge`).
2. **Learn each side's intent** from its commit messages, its effort spec, and
   its review. Do not resolve a hunk without knowing what both sides wanted.
3. **Resolve each hunk.** Keep both intents where they can coexist. Where they
   cannot, take the one that matches the merge's goal and say which trade-off
   you made. Do not invent behaviour neither side wrote.
4. **Run the repository's checks.** The merge made a tree nobody has tested yet.
5. **Finish**: stage the resolved paths by name, continue the operation until
   it completes, and put any trade-off in the commit message.
