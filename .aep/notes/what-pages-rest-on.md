---
when: asking what a page that AEP ships rests on, how sure it is, or renewing one
checked: 2026-12-28
source: the pages themselves until 6.3.4 (`git show 59e6eb47:pages/…`)
---
# What the shipped pages rest on

Until 6.3.4 each page said this itself, and every agent that opened one read it.

## `kinds/advice-and-tools-for-agents.md`

measured, on few tasks and older models. Try again with each new model.

- [Tests before the skill](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- [Tools that agents use well, and test jobs kept back](https://www.anthropic.com/engineering/writing-tools-for-agents)
- [A skill that was never opened in half of the cases](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals)
- [Three things that must not meet](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/)
- [Short, exhaustive and self-written advice compared](https://arxiv.org/abs/2602.12670)

## `kinds/bots.md`

the platforms' own rules; read the ones of this platform now, they change.

- [Discord: limits are read, not written in](https://docs.discord.com/developers/topics/rate-limits)
- [Discord: an answer within three seconds](https://docs.discord.com/developers/interactions/receiving-and-responding)
- [Stripe: events that come twice, out of order or forged](https://docs.stripe.com/webhooks)
- [Slack: a workspace of its own to try things](https://docs.slack.dev/tools/developer-sandboxes)

## `kinds/data-and-learning-models.md`

the leak is measured. Joins, meanings and repeated tries are a judgement from practice.

- [Split first, learn afterwards](https://scikit-learn.org/stable/common_pitfalls.html)
- [Splits by group and by time](https://scikit-learn.org/stable/modules/cross_validation.html)
- [Training and live use that differ: rules 29 and 37](https://developers.google.com/machine-learning/guides/rules-of-ml)
- [Silent failures of agents in data science](https://arxiv.org/html/2610.14115v1)

## `kinds/desktop-and-phone-apps.md`

the facts are the platforms' own rules; the order is a judgement.

- [Windows Sandbox](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/)
- [Tauri: signed updates](https://v2.tauri.app/plugin/updater/)
- [electron-builder: updates](https://www.electron.build/docs/features/auto-update)

## `kinds/games.md`

widely shared among people who shipped games; how long to stay rough is disputed. The tools below are a judgement.

- [The stages of making a game](https://www.gamedevfoundry.com/StagesOfGameDevelopment.html)
- [One finished part before production is planned](https://www.slideshare.net/holtt/cerny-method)
- [Connected systems, playable at once](https://www.gamedeveloper.com/production/building-simulations-part-4-the-connected-systems-playable)
- [Watching new players](https://gamedeveloper.com/design/best-practices-five-tips-for-better-playtesting)
- [Against long prototypes](https://jmargaris.substack.com/p/prototyping-is-often-a-waste-of-time)

## `kinds/languages-and-compilers.md`

widely shared, and measured for random programs.

- [A compiler grown in small steps](https://www.schemeworkshop.org/2006/11-ghuloum.pdf)
- [Random programs against C compilers](https://users.cs.utah.edu/~regehr/papers/pldi11-preprint.pdf)
- [A failing program cut down by a tool](https://users.cs.utah.edu/~regehr/papers/pldi12-preprint.pdf)
- [How Rust handles a change that could break code](https://rustc-dev-guide.rust-lang.org/bug-fix-procedure.html)
- [Sixteen agents and a C compiler](https://www.anthropic.com/engineering/building-c-compiler)

## `kinds/libraries-services-commands.md`

widely shared.

- [What a version number promises](https://semver.org/)
- [Hyrum's law](https://www.hyrumslaw.com/)
- [A call that can be repeated](https://docs.stripe.com/api/idempotent_requests)

## `kinds/right-to-left.md`

- [W3C on direction](https://www.w3.org/International/questions/qa-html-dir) and [on mixed text](https://www.w3.org/International/articles/inline-bidi-markup/)
- [Android on right-to-left languages](https://developer.android.com/training/basics/supporting-devices/languages)
- [Apple on right-to-left languages](https://developer.apple.com/library/archive/documentation/MacOSX/Conceptual/BPInternational/SupportingRight-To-LeftLanguages/SupportingRight-To-LeftLanguages.html), from 2015

## `kinds/servers-and-their-setup.md`

widely shared.

- [An agent, one command, and a live system gone](https://aishippingblog.com/p/how-i-dropped-our-production-database)
- [Terraform: "replace" destroys first](https://developer.hashicorp.com/terraform/cli/commands/plan)
- [Terraform: keys in the list of what exists](https://developer.hashicorp.com/terraform/language/state/sensitive-data)
- [A small part first, compared with the rest](https://sre.google/workbook/canarying-releases/)

## `kinds/websites.md`

widely shared; what a model's own look is like is a judgement.

- [A walking skeleton](https://codeclimate.com/blog/kickstart-your-next-project-with-a-walking-skeleton)
- [Playwright: test what users see](https://playwright.dev/docs/best-practices)
- [OWASP: permissions, checked on the server](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [Data changed in three steps](https://www.martinfowler.com/bliki/ParallelChange.html)

## `work/files-and-disk.md`

the program that looks was tried on made-up projects; the page not yet in a job.

## `work/finish-line.md`

the parts are what teams that ship with agents report; the whole is ours, tried on invented projects only.

## `work/half-built.md`

tried on invented projects only.

## `work/with-others.md`

practice of teams on GitHub, and ours tried on an invented team only.

## Written from sources and practice, and never tried in a test job by itself

`security/hole-found-later.md`, `security/paid-services.md`, `security/peoples-data.md`, `security/sign-in-and-permissions.md`, `security/start-and-release.md`, `security/uploads.md`, `stage/how-far-along.md`, `work/a-new-idea.md`, `work/a-new-model.md`, `work/evals.md`, `work/fast-checks.md`, `work/helpers.md`, `work/someone-elses-project.md`, `work/try-the-app.md`.

`stage/how-far-along.md` and `work/try-the-app.md` were opened in most of the evals since, and what came out was right.
