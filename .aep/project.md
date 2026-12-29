# This project

- format: 1
- what: AEP lets one person direct many coding agents and trust what comes back. They say what they want once; agents take it to merged pull requests, each proven to work. It is a folder of Markdown and Node scripts in the repository, the same for every agent and runtime. The detail is in [specs.md](../specs.md).
- more: `.aep/product.md`
- quick check: `node src/scripts/verify.mjs --section <the part you changed>`, for version 5; GitHub runs all of it
- check: `node --test "v6/tests/*.test.mjs"`
