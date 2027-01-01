---
when: text in a language of its own is read, checked, run or translated: a parser, a compiler, an interpreter, a type checker, a formatter
checked: 2026-12-28
---
# Languages and compilers

- **Way:** prove it. How the language reads is the person's to judge, from small programs.
- **How sure:** widely shared, and measured for random programs.

## First

- Small programs, each with the result it should give, also those that must be refused and what the message then says. They are the design; the person reads them.
- The smallest language that works whole, from text to running. Then one feature at a time, each through all layers.
- Something to compare with: another compiler, an older version, or a slow and simple interpreter of your own.

## How it fails

- It passes its suite and fails on real programs. Run code that nobody wrote for the test.
- Two features work alone and not together. Random programs find that: they are compared between two compilers, or with optimisation on and off, and a failing one is cut down by a tool to a few lines.
- A new feature breaks an old one unseen, once the suite is too slow to run each time. Keep a sample that runs in seconds, and the whole for before a merge.
- Agents that work side by side all fall over the same fault in one big program. Split it, with a reference compiler for the rest.
- An error message is right and helps nobody.

## Look at it

The design of the language: does a small program read as it should? Not the compiler's code.

## Try it in seconds

One command that runs a snippet and shows each step: tokens, tree, output.

## Sources

- [A compiler grown in small steps](https://www.schemeworkshop.org/2006/11-ghuloum.pdf)
- [Random programs against C compilers](https://users.cs.utah.edu/~regehr/papers/pldi11-preprint.pdf)
- [A failing program cut down by a tool](https://users.cs.utah.edu/~regehr/papers/pldi12-preprint.pdf)
- [How Rust handles a change that could break code](https://rustc-dev-guide.rust-lang.org/bug-fix-procedure.html)
- [Sixteen agents and a C compiler](https://www.anthropic.com/engineering/building-c-compiler)
