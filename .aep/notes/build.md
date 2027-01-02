---
when: checking, regenerating, releasing, or installing this repository's own output
checked: 2027-01-02
source: this repository
---
# Building and checking AEP

There is no package manager and no dependency: Node, and `git` on the path.

```sh
node --test "tests/*.test.mjs"     # all of it, about three minutes on Windows
node --test tests/board.test.mjs   # one part
node tools/index.mjs --write       # the list of pages in pages/aep.md; without --write it only says whether it fits
node setup.mjs                     # puts it into Claude Code on this computer
node .github/readme/board.mjs      # the README's picture of the board; pictures.html beside it says how the others are made
```

**What passes here and fails on GitHub** had two causes so far. A chat on this computer sets variables that GitHub's machine doesn't have:
`NoDefaultCurrentDirectoryInExePath` hid a hole in the guard. And that machine is slower, so a test that hits its moment only mostly fails there.
Before a release, run all once without the chat's variables and on a few cores: in `pwsh`, remove every `CLAUDE*`, `AEP_*`, `NODE_*`, `GIT_EDITOR` and that one from `env:`,
set the process's `ProcessorAffinity` to `0x3C`, then the check. It takes about five minutes. Started from PowerShell, `bash` is the one of WSL and thirty
tests fail: put `C:\Program Files\Git\bin` first in `PATH`.

Tests and the picture open no window: they set `AEP_TEST_ROOT`. Started by hand without it, `board.mjs` opens the
person's browser in a terminal.
