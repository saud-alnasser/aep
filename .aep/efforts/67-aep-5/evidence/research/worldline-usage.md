## Per session
| session | start | branch(es) | efforts named | weighted M | orch % | active h | children | child types | compactions | cost-state USD |
|---|---|---|---|---|---|---|---|---|---|---|
| 12084f91 | 2026-11-04 | 13-map-renderer, main, 13-map-renderer--09-atlas-icons | 13-map-renderer, 12-map-pipeline, 9-math-and-kernels | 62.3 | 29 | 8.7 | 28 | implementer:22 general-purpose:2 reviewer-standards:2 reviewer-correctness:2 | 7 | 100 |
| f07af6e6 | 2026-11-04 | 15-saves-recorder-text-store, main, HEAD | 15-saves-recorder-text-store, 11-simulation-clock, 12-map-pipeline | 45.5 | 23 | 6.8 | 19 | implementer:15 reviewer-correctness:2 reviewer-standards:2 | 5 | 56 |
| d926cd41 | 2026-11-08 | 66-thirty-day-month, main | 66-thirty-day-month, 9-math-and-kernels, 51-real-world-and-covert-ops | 29.4 | 26 | 2.9 | 21 | implementer:8 reviewer-standards:2 researcher:1 general-purpose:8 reviewer-correctness:2 | 3 | 85 |
| ec58ece2 | 2026-11-08 | main, chore/aep-4-15-0 | 2-repository-foundation, 3-desktop-app-layout, 6-plugin-architecture | 3.8 | 24 | 0.5 | 4 | general-purpose:4 | 0 | 11 |
| 2c3d333f | 2026-11-09 | 67-thirty-day-month-in-code, main | 67-thirty-day-month-in-code, 9-math-and-kernels, 11-simulation-clock | 6.1 | 70 | 1.1 | 4 | implementer:2 reviewer-correctness:1 reviewer-standards:1 | 1 | 18 |
| 22627188 | 2026-11-09 | 53-knowledge-by-class, main | 53-knowledge-by-class, 9-math-and-kernels, 66-thirty-day-month | 21.1 | 50 | 3.6 | 12 | implementer:7 reviewer-standards:2 reviewer-correctness:2 Plan:1 | 2 | 61 |
| ddf4bef3 | 2026-11-09 | 16-protocol-core-mock-model, main, 16-protocol-core-mock-model--15-design-and-contexts | 16-protocol-core-mock-model, 9-math-and-kernels, 53-knowledge-by-class | 52.4 | 17 | 8.5 | 25 | Explore:1 implementer:18 reviewer-standards:3 reviewer-correctness:3 | 4 | 138 |
| 402f0d1a | 2026-11-15 | main, 68-design-rewrite | 68-design-rewrite, 9-math-and-kernels | 6.4 | 100 | 0.7 | 0 |  | 1 | 41 |
| 4b2a13b8 | 2026-11-16 | main, 18-headless-runner | 18-headless-runner, 68-design-rewrite, 16-protocol-core-mock-model | 5.0 | 86 | 0.9 | 1 | reviewer-correctness:1 | 1 | 15 |
| fcb0cc1c | 2026-11-16 | 17-gateway-gemini, main | 17-gateway-gemini, 18-headless-runner, 9-math-and-kernels | 11.7 | 52 | 2.0 | 6 | implementer:4 reviewer-correctness:1 reviewer-standards:1 | 1 | 35 |
| 96f55e19 | 2026-11-16 | main, 24-gateway-scheduler, 24-gateway-scheduler--08-review-fixes | 24-gateway-scheduler, 17-gateway-gemini, 9-math-and-kernels | 17.4 | 25 | 2.8 | 12 | implementer:7 researcher:1 reviewer-correctness:2 reviewer-standards:2 | 1 | 51 |
| 3887f24f | 2026-11-16 | 68-native-shell-prototype, 68-native-shell-prototype--prototype-shell, main | 68-native-shell-prototype, 68-design-rewrite, 9-math-and-kernels | 9.1 | 94 | 1.9 | 1 | reviewer-correctness:1 | 2 | 26 |
| 4208d139 | 2026-11-17 | 69-globe, main | 69-globe, 18-headless-runner, 68-native-shell-prototype | 50.8 | 17 | 5.7 | 15 | researcher:1 implementer:10 reviewer-standards:2 reviewer-correctness:2 | 11 | 150 |
| d2153f04 | 2026-11-22 | 14-native-shell, main, dev-script | 14-native-shell, 68-native-shell-prototype, 69-globe | 64.9 | 12 | 7.4 | 15 | reviewer-correctness:1 implementer:13 reviewer-standards:1 | 12 | 183 |
| c472fffe | 2026-11-23 | 19-first-turn, main | 19-first-turn, 14-native-shell, 9-math-and-kernels | 24.1 | 58 | 3.0 | 7 | reviewer-correctness:2 implementer:3 general-purpose:1 reviewer-standards:1 | 4 | 53 |
| f43a81be | 2026-12-01 | 20-storylines, main, 20-storylines--02-packs-and-causality | 20-storylines, 19-first-turn, 9-math-and-kernels | 43.6 | 13 | 4.5 | 14 | implementer:10 reviewer-standards:1 reviewer-correctness:2 general-purpose:1 | 6 | 123 |
| 6bb40afc | 2026-12-01 | main, 40-art-direction, HEAD | 40-art-direction, 20-storylines, 19-first-turn | 460.8 | 11 | 33.3 | 76 | implementer:68 reviewer-correctness:1 reviewer-standards:1 general-purpose:2 researcher:4 | 99 | 1151 |
| 852e25f7 | 2026-12-04 | 21-variety, main | 20-storylines | 14.9 | 56 | 1.5 | 4 | reviewer-standards:1 reviewer-correctness:1 implementer:2 | 2 | 33 |

TOTAL weighted 929.1M, orchestrators 182.9M (20%), children 746.3M; active 95.7h; cost-state sum $2330

## By sub-agent type
| type | n | weighted M | mean M/agent | API calls | active h (sum) |
|---|---|---|---|---|---|
| aep:implementer | 189 | 670.8 | 3.55 | 25181 | 108.5 |
| aep:reviewer-correctness | 26 | 23.5 | 0.90 | 956 | 3.1 |
| general-purpose | 18 | 21.4 | 1.19 | 841 | 2.2 |
| aep:reviewer-standards | 22 | 17.6 | 0.80 | 901 | 2.0 |
| aep:researcher | 7 | 10.4 | 1.48 | 451 | 1.8 |
| Plan | 1 | 1.7 | 1.70 | 62 | 0.3 |
| Explore | 1 | 0.9 | 0.92 | 56 | 0.1 |

## Usage composition (raw tokens): input 0.1M, cache-write 146.6M, cache-read 6084.9M, output 27.5M; weighted parts: in 0.1 cw 183.2 cr 608.5 out 137.4

## Tool categories — all agents (calls 38794)
| category | calls | % calls | result chars M | input chars M | est. residency-weighted M tok | % of est |
|---|---|---|---|---|---|---|
| shell:read-src | 12293 | 31.7 | 45.39 | 3.72 | 96.5 | 27.0 |
| inject:harness-listing | 0 | 0.0 | 0.00 | 0.00 | 52.8 | 14.7 |
| aep:shell-read-proto | 1880 | 4.8 | 11.62 | 0.55 | 23.2 | 6.5 |
| shell:edit-src | 3596 | 9.3 | 4.32 | 5.92 | 22.7 | 6.3 |
| aep:shell-read-effort | 1821 | 4.7 | 9.94 | 0.64 | 20.6 | 5.7 |
| run:test | 2935 | 7.6 | 3.20 | 2.93 | 11.7 | 3.3 |
| read:other:temp | 1064 | 2.7 | 5.86 | 0.17 | 10.6 | 3.0 |
| write:src | 1043 | 2.7 | 0.23 | 4.24 | 9.6 | 2.7 |
| child-prompt | 0 | 0.0 | 0.00 | 0.00 | 9.2 | 2.6 |
| design:shell-read | 1023 | 2.6 | 5.36 | 0.27 | 9.1 | 2.5 |
| git | 1752 | 4.5 | 4.71 | 0.76 | 8.7 | 2.4 |
| read:src | 368 | 0.9 | 4.79 | 0.07 | 8.4 | 2.4 |
| write:other:temp | 570 | 1.5 | 0.12 | 3.47 | 8.4 | 2.4 |
| read:design-doc | 325 | 0.8 | 4.37 | 0.05 | 5.7 | 1.6 |
| run:build | 1580 | 4.1 | 1.34 | 1.33 | 4.8 | 1.4 |
| aep:shell-write-proto | 578 | 1.5 | 1.57 | 0.61 | 4.5 | 1.3 |
| inject:instructions | 0 | 0.0 | 0.00 | 0.00 | 4.5 | 1.2 |
| write:other:outside | 459 | 1.2 | 0.06 | 1.64 | 4.2 | 1.2 |
| write:src:test | 375 | 1.0 | 0.08 | 1.74 | 3.9 | 1.1 |
| aep:script:other | 458 | 1.2 | 1.30 | 0.39 | 3.6 | 1.0 |
| agent-dispatch | 264 | 0.7 | 0.22 | 1.02 | 3.1 | 0.9 |
| aep:shell-write-effort | 624 | 1.6 | 0.80 | 0.65 | 2.8 | 0.8 |
| harness | 891 | 2.3 | 0.18 | 1.70 | 2.6 | 0.7 |
| read:other:outside | 454 | 1.2 | 1.22 | 0.04 | 2.6 | 0.7 |
| compact-summary | 0 | 0.0 | 0.00 | 0.00 | 2.4 | 0.7 |
| design:shell-write | 443 | 1.1 | 0.54 | 0.59 | 2.1 | 0.6 |
| write:aep:scratch | 180 | 0.5 | 0.04 | 1.00 | 2.1 | 0.6 |
| aep:script:land | 379 | 1.0 | 0.25 | 0.37 | 1.7 | 0.5 |
| shell:other | 642 | 1.7 | 0.40 | 0.28 | 1.3 | 0.4 |
| gh | 257 | 0.7 | 0.56 | 0.10 | 1.2 | 0.3 |
| write:design-doc | 291 | 0.8 | 0.05 | 0.52 | 1.2 | 0.3 |
| read:aep:agents | 120 | 0.3 | 0.42 | 0.02 | 0.9 | 0.2 |
| web | 216 | 0.6 | 0.53 | 0.05 | 0.8 | 0.2 |
| read:aep:contexts | 22 | 0.1 | 0.39 | 0.00 | 0.8 | 0.2 |
| write:aep:ticket | 160 | 0.4 | 0.04 | 0.31 | 0.7 | 0.2 |
| read:aep:effort-plan | 18 | 0.0 | 0.31 | 0.00 | 0.7 | 0.2 |
| write:aep:effort-plan | 29 | 0.1 | 0.01 | 0.28 | 0.7 | 0.2 |
| search:src | 162 | 0.4 | 0.36 | 0.03 | 0.6 | 0.2 |
| read:src:test | 88 | 0.2 | 0.34 | 0.01 | 0.6 | 0.2 |
| read:aep:effort-spec | 19 | 0.0 | 0.30 | 0.00 | 0.6 | 0.2 |
| write:aep:evidence | 33 | 0.1 | 0.01 | 0.31 | 0.5 | 0.1 |
| aep:script:record | 131 | 0.3 | 0.08 | 0.13 | 0.4 | 0.1 |
| inject:aep-hook | 0 | 0.0 | 0.00 | 0.00 | 0.4 | 0.1 |
| read:aep:evidence | 289 | 0.7 | 0.10 | 0.06 | 0.3 | 0.1 |
| mcp:other | 52 | 0.1 | 0.20 | 0.09 | 0.3 | 0.1 |
| read:aep:ticket | 40 | 0.1 | 0.12 | 0.01 | 0.3 | 0.1 |
| aep:script:start | 52 | 0.1 | 0.11 | 0.02 | 0.3 | 0.1 |
| inject:skills | 0 | 0.0 | 0.00 | 0.00 | 0.3 | 0.1 |
| aep:script:? | 60 | 0.2 | 0.14 | 0.02 | 0.3 | 0.1 |
| inject:claude-md | 0 | 0.0 | 0.00 | 0.00 | 0.3 | 0.1 |
| read:aep:scratch | 98 | 0.3 | 0.19 | 0.02 | 0.2 | 0.1 |
| aep:script:dispatch | 85 | 0.2 | 0.07 | 0.03 | 0.2 | 0.1 |
| write:aep:contexts | 43 | 0.1 | 0.01 | 0.09 | 0.2 | 0.1 |
| mcp:t3 | 203 | 0.5 | 0.07 | 0.01 | 0.2 | 0.0 |
| other:AskUserQuestion | 28 | 0.1 | 0.02 | 0.05 | 0.2 | 0.0 |
| ui:preview | 16 | 0.0 | 0.02 | 0.03 | 0.1 | 0.0 |
| read:aep:protocol | 29 | 0.1 | 0.04 | 0.00 | 0.1 | 0.0 |
| aep:script:open | 19 | 0.0 | 0.02 | 0.02 | 0.1 | 0.0 |
| shell:read-transcript | 14 | 0.0 | 0.03 | 0.01 | 0.1 | 0.0 |
| human | 0 | 0.0 | 0.00 | 0.00 | 0.1 | 0.0 |
| search:aep | 26 | 0.1 | 0.04 | 0.01 | 0.1 | 0.0 |
| read:aep:skills | 9 | 0.0 | 0.04 | 0.00 | 0.1 | 0.0 |
| read:aep:rules | 9 | 0.0 | 0.05 | 0.00 | 0.1 | 0.0 |
| write:aep:other | 18 | 0.0 | 0.00 | 0.06 | 0.1 | 0.0 |
| inject:skill-body | 0 | 0.0 | 0.00 | 0.00 | 0.1 | 0.0 |
| aep:script:help | 14 | 0.0 | 0.02 | 0.00 | 0.1 | 0.0 |
| write:aep:effort-spec | 22 | 0.1 | 0.00 | 0.02 | 0.1 | 0.0 |
| read:aep:other | 3 | 0.0 | 0.03 | 0.00 | 0.1 | 0.0 |
| write:other:claude | 22 | 0.1 | 0.00 | 0.02 | 0.1 | 0.0 |
| aep:script:status | 11 | 0.0 | 0.02 | 0.00 | 0.0 | 0.0 |
| write:aep:references | 16 | 0.0 | 0.00 | 0.02 | 0.0 | 0.0 |
| read:other:claude | 8 | 0.0 | 0.02 | 0.00 | 0.0 | 0.0 |
| read:aep:references | 4 | 0.0 | 0.02 | 0.00 | 0.0 | 0.0 |
| read:aep:effort-log | 2 | 0.0 | 0.01 | 0.00 | 0.0 | 0.0 |
| read:aep:policies | 2 | 0.0 | 0.01 | 0.00 | 0.0 | 0.0 |
| read:aep:templates | 5 | 0.0 | 0.01 | 0.00 | 0.0 | 0.0 |
| aep:script:close | 17 | 0.0 | 0.01 | 0.01 | 0.0 | 0.0 |
| aep:script:--help | 8 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:skill-invoke | 17 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:aep:scripts | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:script:check | 4 | 0.0 | 0.01 | 0.00 | 0.0 | 0.0 |
| aep:script:raise | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:script:- | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| other:EnterWorktree | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:script:validate | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| other:ExitWorktree | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |

Grouped (est. M tokens, % of est, calls):
- product source read/edit: 142.6M (39.8%), 17941 calls (46.2%)
- harness (listings, todo, compaction): 57.8M (16.1%), 891 calls (2.3%)
- AEP protocol reading: 35.6M (9.9%), 2761 calls (7.1%)
- AEP effort artifacts (spec/plan/tickets/log/evidence): 29.6M (8.3%), 3356 calls (8.7%)
- temp/outside files (scratch scripts, task outputs): 25.9M (7.2%), 2561 calls (6.6%)
- design doc (specs/): 18.1M (5.0%), 2082 calls (5.4%)
- build/test runs: 16.6M (4.6%), 4515 calls (11.6%)
- delegation (dispatch prompts/returns): 12.3M (3.4%), 264 calls (0.7%)
- git/github: 10.1M (2.8%), 2212 calls (5.7%)
- aep.mjs + scripts: 6.8M (1.9%), 1241 calls (3.2%)
- other: 1.9M (0.5%), 754 calls (1.9%)
- web research: 0.8M (0.2%), 216 calls (0.6%)
Total est 358.1M

## Tool categories — orchestrators only (calls 7385)
| category | calls | % calls | result chars M | input chars M | est. residency-weighted M tok | % of est |
|---|---|---|---|---|---|---|
| inject:harness-listing | 0 | 0.0 | 0.00 | 0.00 | 10.4 | 16.1 |
| shell:read-src | 1406 | 19.0 | 3.60 | 0.42 | 9.1 | 14.0 |
| aep:shell-read-proto | 477 | 6.5 | 2.45 | 0.12 | 5.7 | 8.9 |
| aep:shell-read-effort | 441 | 6.0 | 1.08 | 0.21 | 3.1 | 4.7 |
| agent-dispatch | 264 | 3.6 | 0.22 | 1.02 | 3.1 | 4.7 |
| shell:edit-src | 370 | 5.0 | 0.50 | 0.51 | 2.6 | 4.1 |
| run:test | 524 | 7.1 | 0.48 | 0.54 | 2.6 | 4.0 |
| compact-summary | 0 | 0.0 | 0.00 | 0.00 | 2.4 | 3.7 |
| design:shell-read | 162 | 2.2 | 1.00 | 0.04 | 2.3 | 3.6 |
| write:other:temp | 138 | 1.9 | 0.03 | 0.78 | 2.1 | 3.3 |
| aep:script:land | 379 | 5.1 | 0.25 | 0.37 | 1.7 | 2.6 |
| git | 414 | 5.6 | 0.49 | 0.16 | 1.6 | 2.5 |
| read:design-doc | 37 | 0.5 | 0.63 | 0.01 | 1.3 | 2.1 |
| write:src | 95 | 1.3 | 0.02 | 0.44 | 1.3 | 2.1 |
| aep:shell-write-effort | 226 | 3.1 | 0.21 | 0.28 | 1.2 | 1.8 |
| aep:shell-write-proto | 119 | 1.6 | 0.43 | 0.10 | 1.2 | 1.8 |
| aep:script:other | 114 | 1.5 | 0.21 | 0.23 | 1.0 | 1.6 |
| gh | 202 | 2.7 | 0.43 | 0.08 | 1.0 | 1.6 |
| read:other:temp | 68 | 0.9 | 0.34 | 0.01 | 0.9 | 1.4 |
| run:build | 200 | 2.7 | 0.16 | 0.21 | 0.9 | 1.3 |
| write:aep:scratch | 37 | 0.5 | 0.01 | 0.32 | 0.9 | 1.3 |
| inject:instructions | 0 | 0.0 | 0.00 | 0.00 | 0.8 | 1.3 |
| write:aep:ticket | 149 | 2.0 | 0.04 | 0.29 | 0.7 | 1.1 |
| write:aep:effort-plan | 29 | 0.4 | 0.01 | 0.28 | 0.7 | 1.0 |
| write:other:outside | 88 | 1.2 | 0.01 | 0.22 | 0.6 | 1.0 |
| aep:script:record | 130 | 1.8 | 0.08 | 0.13 | 0.4 | 0.7 |
| design:shell-write | 63 | 0.9 | 0.08 | 0.09 | 0.4 | 0.6 |
| read:src | 27 | 0.4 | 0.19 | 0.00 | 0.4 | 0.6 |
| shell:other | 127 | 1.7 | 0.08 | 0.06 | 0.3 | 0.5 |
| harness | 222 | 3.0 | 0.03 | 0.11 | 0.3 | 0.5 |
| aep:script:start | 52 | 0.7 | 0.11 | 0.02 | 0.3 | 0.4 |
| aep:script:? | 55 | 0.7 | 0.13 | 0.02 | 0.3 | 0.4 |
| write:src:test | 23 | 0.3 | 0.00 | 0.10 | 0.3 | 0.4 |
| aep:script:dispatch | 85 | 1.2 | 0.07 | 0.03 | 0.2 | 0.4 |
| write:design-doc | 33 | 0.4 | 0.01 | 0.11 | 0.2 | 0.4 |
| read:aep:effort-plan | 5 | 0.1 | 0.07 | 0.00 | 0.2 | 0.3 |
| write:aep:evidence | 5 | 0.1 | 0.00 | 0.09 | 0.2 | 0.3 |
| mcp:t3 | 191 | 2.6 | 0.06 | 0.01 | 0.2 | 0.2 |
| other:AskUserQuestion | 28 | 0.4 | 0.02 | 0.05 | 0.2 | 0.2 |
| inject:aep-hook | 0 | 0.0 | 0.00 | 0.00 | 0.1 | 0.2 |
| ui:preview | 5 | 0.1 | 0.00 | 0.03 | 0.1 | 0.2 |
| aep:script:open | 19 | 0.3 | 0.02 | 0.02 | 0.1 | 0.2 |
| human | 0 | 0.0 | 0.00 | 0.00 | 0.1 | 0.2 |
| web | 12 | 0.2 | 0.03 | 0.00 | 0.1 | 0.2 |
| read:aep:evidence | 124 | 1.7 | 0.02 | 0.03 | 0.1 | 0.2 |
| inject:skills | 0 | 0.0 | 0.00 | 0.00 | 0.1 | 0.1 |
| inject:claude-md | 0 | 0.0 | 0.00 | 0.00 | 0.1 | 0.1 |
| search:src | 22 | 0.3 | 0.03 | 0.00 | 0.1 | 0.1 |
| read:other:outside | 55 | 0.7 | 0.03 | 0.00 | 0.1 | 0.1 |
| aep:script:help | 13 | 0.2 | 0.02 | 0.00 | 0.1 | 0.1 |
| read:aep:effort-spec | 4 | 0.1 | 0.03 | 0.00 | 0.1 | 0.1 |
| read:aep:skills | 3 | 0.0 | 0.02 | 0.00 | 0.1 | 0.1 |
| write:aep:effort-spec | 22 | 0.3 | 0.00 | 0.02 | 0.1 | 0.1 |
| write:other:claude | 22 | 0.3 | 0.00 | 0.02 | 0.1 | 0.1 |
| aep:script:status | 11 | 0.1 | 0.02 | 0.00 | 0.0 | 0.1 |
| read:aep:protocol | 3 | 0.0 | 0.02 | 0.00 | 0.0 | 0.1 |
| inject:skill-body | 0 | 0.0 | 0.00 | 0.00 | 0.0 | 0.1 |
| read:other:claude | 8 | 0.1 | 0.02 | 0.00 | 0.0 | 0.0 |
| shell:read-transcript | 2 | 0.0 | 0.01 | 0.00 | 0.0 | 0.0 |
| read:aep:ticket | 6 | 0.1 | 0.01 | 0.00 | 0.0 | 0.0 |
| aep:script:close | 17 | 0.2 | 0.01 | 0.01 | 0.0 | 0.0 |
| aep:script:--help | 6 | 0.1 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:aep:other | 1 | 0.0 | 0.01 | 0.00 | 0.0 | 0.0 |
| aep:skill-invoke | 12 | 0.2 | 0.00 | 0.00 | 0.0 | 0.0 |
| write:aep:contexts | 2 | 0.0 | 0.00 | 0.01 | 0.0 | 0.0 |
| search:aep | 6 | 0.1 | 0.00 | 0.00 | 0.0 | 0.0 |
| write:aep:references | 6 | 0.1 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:aep:references | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:aep:scripts | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:script:check | 3 | 0.0 | 0.01 | 0.00 | 0.0 | 0.0 |
| aep:script:raise | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:aep:templates | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:aep:rules | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:script:- | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:aep:scratch | 5 | 0.1 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:src:test | 2 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| other:EnterWorktree | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:script:validate | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| other:ExitWorktree | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |

Grouped (est. M tokens, % of est, calls):
- product source read/edit: 13.9M (21.4%), 1950 calls (26.4%)
- harness (listings, todo, compaction): 13.1M (20.2%), 222 calls (3.0%)
- AEP protocol reading: 8.3M (12.8%), 632 calls (8.6%)
- AEP effort artifacts (spec/plan/tickets/log/evidence): 7.1M (11.0%), 1054 calls (14.3%)
- design doc (specs/): 4.3M (6.6%), 295 calls (4.0%)
- aep.mjs + scripts: 4.2M (6.5%), 887 calls (12.0%)
- temp/outside files (scratch scripts, task outputs): 3.7M (5.8%), 351 calls (4.8%)
- build/test runs: 3.4M (5.3%), 724 calls (9.8%)
- delegation (dispatch prompts/returns): 3.1M (4.7%), 264 calls (3.6%)
- git/github: 2.8M (4.3%), 807 calls (10.9%)
- other: 0.7M (1.0%), 187 calls (2.5%)
- web research: 0.1M (0.2%), 12 calls (0.2%)
Total est 64.7M

## Tool categories — implementers only (calls 27715)
| category | calls | % calls | result chars M | input chars M | est. residency-weighted M tok | % of est |
|---|---|---|---|---|---|---|
| shell:read-src | 9928 | 35.8 | 37.99 | 3.02 | 82.9 | 31.8 |
| inject:harness-listing | 0 | 0.0 | 0.00 | 0.00 | 37.1 | 14.2 |
| shell:edit-src | 3058 | 11.0 | 3.28 | 5.32 | 19.3 | 7.4 |
| aep:shell-read-effort | 1119 | 4.0 | 7.02 | 0.36 | 15.2 | 5.8 |
| aep:shell-read-proto | 1083 | 3.9 | 7.27 | 0.34 | 15.0 | 5.7 |
| run:test | 2355 | 8.5 | 2.64 | 2.34 | 9.0 | 3.4 |
| child-prompt | 0 | 0.0 | 0.00 | 0.00 | 8.9 | 3.4 |
| write:src | 948 | 3.4 | 0.21 | 3.80 | 8.3 | 3.2 |
| read:src | 246 | 0.9 | 3.42 | 0.05 | 6.6 | 2.5 |
| read:other:temp | 730 | 2.6 | 2.98 | 0.12 | 6.4 | 2.4 |
| write:other:temp | 392 | 1.4 | 0.08 | 2.49 | 6.0 | 2.3 |
| design:shell-read | 615 | 2.2 | 3.43 | 0.18 | 5.7 | 2.2 |
| git | 1048 | 3.8 | 2.17 | 0.52 | 4.8 | 1.8 |
| run:build | 1344 | 4.8 | 1.07 | 1.10 | 3.8 | 1.5 |
| write:src:test | 352 | 1.3 | 0.07 | 1.65 | 3.6 | 1.4 |
| write:other:outside | 365 | 1.3 | 0.04 | 1.42 | 3.6 | 1.4 |
| inject:instructions | 0 | 0.0 | 0.00 | 0.00 | 3.2 | 1.2 |
| aep:shell-write-proto | 415 | 1.5 | 1.05 | 0.46 | 3.1 | 1.2 |
| aep:script:other | 321 | 1.2 | 1.04 | 0.16 | 2.5 | 1.0 |
| read:other:outside | 381 | 1.4 | 1.07 | 0.03 | 2.2 | 0.8 |
| harness | 577 | 2.1 | 0.14 | 1.13 | 1.7 | 0.6 |
| aep:shell-write-effort | 367 | 1.3 | 0.48 | 0.36 | 1.5 | 0.6 |
| design:shell-write | 294 | 1.1 | 0.36 | 0.40 | 1.3 | 0.5 |
| read:design-doc | 155 | 0.6 | 0.59 | 0.03 | 1.3 | 0.5 |
| write:design-doc | 252 | 0.9 | 0.05 | 0.40 | 0.9 | 0.4 |
| write:aep:scratch | 76 | 0.3 | 0.02 | 0.45 | 0.9 | 0.3 |
| shell:other | 480 | 1.7 | 0.27 | 0.20 | 0.8 | 0.3 |
| read:aep:agents | 74 | 0.3 | 0.26 | 0.01 | 0.7 | 0.3 |
| read:aep:contexts | 16 | 0.1 | 0.30 | 0.00 | 0.7 | 0.3 |
| read:src:test | 75 | 0.3 | 0.28 | 0.01 | 0.5 | 0.2 |
| search:src | 71 | 0.3 | 0.21 | 0.01 | 0.4 | 0.2 |
| read:aep:effort-plan | 7 | 0.0 | 0.14 | 0.00 | 0.3 | 0.1 |
| mcp:other | 48 | 0.2 | 0.20 | 0.09 | 0.3 | 0.1 |
| inject:aep-hook | 0 | 0.0 | 0.00 | 0.00 | 0.3 | 0.1 |
| read:aep:ticket | 32 | 0.1 | 0.11 | 0.01 | 0.3 | 0.1 |
| web | 70 | 0.3 | 0.15 | 0.02 | 0.2 | 0.1 |
| write:aep:contexts | 41 | 0.1 | 0.01 | 0.09 | 0.2 | 0.1 |
| inject:skills | 0 | 0.0 | 0.00 | 0.00 | 0.2 | 0.1 |
| read:aep:evidence | 139 | 0.5 | 0.07 | 0.03 | 0.2 | 0.1 |
| read:aep:effort-spec | 3 | 0.0 | 0.06 | 0.00 | 0.2 | 0.1 |
| inject:claude-md | 0 | 0.0 | 0.00 | 0.00 | 0.2 | 0.1 |
| write:aep:evidence | 20 | 0.1 | 0.01 | 0.08 | 0.1 | 0.1 |
| read:aep:scratch | 83 | 0.3 | 0.10 | 0.01 | 0.1 | 0.1 |
| gh | 31 | 0.1 | 0.05 | 0.01 | 0.1 | 0.0 |
| search:aep | 8 | 0.0 | 0.03 | 0.00 | 0.1 | 0.0 |
| read:aep:protocol | 23 | 0.1 | 0.02 | 0.00 | 0.1 | 0.0 |
| shell:read-transcript | 11 | 0.0 | 0.03 | 0.01 | 0.1 | 0.0 |
| read:aep:rules | 4 | 0.0 | 0.03 | 0.00 | 0.1 | 0.0 |
| inject:skill-body | 0 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| write:aep:ticket | 11 | 0.0 | 0.00 | 0.01 | 0.0 | 0.0 |
| write:aep:references | 10 | 0.0 | 0.00 | 0.01 | 0.0 | 0.0 |
| write:aep:other | 1 | 0.0 | 0.00 | 0.01 | 0.0 | 0.0 |
| read:aep:policies | 1 | 0.0 | 0.01 | 0.00 | 0.0 | 0.0 |
| ui:preview | 11 | 0.0 | 0.01 | 0.00 | 0.0 | 0.0 |
| aep:script:? | 2 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| mcp:t3 | 12 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:aep:references | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:script:record | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:skill-invoke | 5 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:script:help | 1 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:script:--help | 2 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |

Grouped (est. M tokens, % of est, calls):
- product source read/edit: 121.7M (46.6%), 14689 calls (53.0%)
- harness (listings, todo, compaction): 38.8M (14.9%), 577 calls (2.1%)
- AEP protocol reading: 23.7M (9.1%), 1681 calls (6.1%)
- AEP effort artifacts (spec/plan/tickets/log/evidence): 18.8M (7.2%), 1858 calls (6.7%)
- temp/outside files (scratch scripts, task outputs): 18.2M (7.0%), 1879 calls (6.8%)
- build/test runs: 12.8M (4.9%), 3699 calls (13.3%)
- design doc (specs/): 9.3M (3.6%), 1316 calls (4.7%)
- delegation (dispatch prompts/returns): 8.9M (3.4%), 0 calls (0.0%)
- git/github: 4.9M (1.9%), 1091 calls (3.9%)
- aep.mjs + scripts: 2.5M (1.0%), 327 calls (1.2%)
- other: 1.1M (0.4%), 528 calls (1.9%)
- web research: 0.2M (0.1%), 70 calls (0.3%)
Total est 261.1M

## Tool categories — reviewers only (calls 1973)
| category | calls | % calls | result chars M | input chars M | est. residency-weighted M tok | % of est |
|---|---|---|---|---|---|---|
| inject:harness-listing | 0 | 0.0 | 0.00 | 0.00 | 3.1 | 17.9 |
| shell:read-src | 612 | 31.0 | 2.70 | 0.16 | 3.0 | 17.6 |
| git | 253 | 12.8 | 1.90 | 0.07 | 2.1 | 12.2 |
| aep:shell-read-proto | 268 | 13.6 | 1.48 | 0.08 | 1.8 | 10.4 |
| read:other:temp | 35 | 1.8 | 1.36 | 0.01 | 1.6 | 9.4 |
| read:src | 93 | 4.7 | 1.15 | 0.01 | 1.5 | 8.5 |
| aep:shell-read-effort | 144 | 7.3 | 1.14 | 0.04 | 1.4 | 8.3 |
| design:shell-read | 130 | 6.6 | 0.42 | 0.03 | 0.4 | 2.3 |
| harness | 55 | 2.8 | 0.01 | 0.31 | 0.4 | 2.3 |
| inject:instructions | 0 | 0.0 | 0.00 | 0.00 | 0.3 | 1.5 |
| read:aep:effort-spec | 10 | 0.5 | 0.16 | 0.00 | 0.2 | 1.4 |
| read:aep:agents | 40 | 2.0 | 0.15 | 0.01 | 0.2 | 1.2 |
| shell:edit-src | 59 | 3.0 | 0.11 | 0.03 | 0.1 | 0.9 |
| run:build | 29 | 1.5 | 0.10 | 0.01 | 0.1 | 0.8 |
| child-prompt | 0 | 0.0 | 0.00 | 0.00 | 0.1 | 0.8 |
| aep:shell-write-proto | 27 | 1.4 | 0.07 | 0.01 | 0.1 | 0.7 |
| run:test | 45 | 2.3 | 0.06 | 0.03 | 0.1 | 0.6 |
| search:src | 50 | 2.5 | 0.08 | 0.01 | 0.1 | 0.6 |
| read:aep:effort-plan | 3 | 0.2 | 0.07 | 0.00 | 0.1 | 0.5 |
| aep:shell-write-effort | 17 | 0.9 | 0.07 | 0.01 | 0.1 | 0.5 |
| read:src:test | 11 | 0.6 | 0.06 | 0.00 | 0.1 | 0.4 |
| aep:script:other | 23 | 1.2 | 0.04 | 0.01 | 0.1 | 0.3 |
| write:other:temp | 3 | 0.2 | 0.00 | 0.02 | 0.0 | 0.2 |
| read:aep:rules | 4 | 0.2 | 0.02 | 0.00 | 0.0 | 0.2 |
| inject:claude-md | 0 | 0.0 | 0.00 | 0.00 | 0.0 | 0.1 |
| read:aep:references | 2 | 0.1 | 0.02 | 0.00 | 0.0 | 0.1 |
| read:aep:skills | 5 | 0.3 | 0.01 | 0.00 | 0.0 | 0.1 |
| read:other:outside | 3 | 0.2 | 0.02 | 0.00 | 0.0 | 0.1 |
| design:shell-write | 9 | 0.5 | 0.01 | 0.00 | 0.0 | 0.1 |
| read:aep:effort-log | 1 | 0.1 | 0.01 | 0.00 | 0.0 | 0.0 |
| search:aep | 8 | 0.4 | 0.01 | 0.00 | 0.0 | 0.0 |
| read:aep:protocol | 3 | 0.2 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:aep:evidence | 6 | 0.3 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:design-doc | 13 | 0.7 | 0.00 | 0.00 | 0.0 | 0.0 |
| gh | 3 | 0.2 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:script:? | 2 | 0.1 | 0.00 | 0.00 | 0.0 | 0.0 |
| read:aep:contexts | 1 | 0.1 | 0.01 | 0.00 | 0.0 | 0.0 |
| read:aep:ticket | 2 | 0.1 | 0.00 | 0.00 | 0.0 | 0.0 |
| shell:other | 3 | 0.2 | 0.00 | 0.00 | 0.0 | 0.0 |
| inject:aep-hook | 0 | 0.0 | 0.00 | 0.00 | 0.0 | 0.0 |
| aep:script:check | 1 | 0.1 | 0.00 | 0.00 | 0.0 | 0.0 |

Grouped (est. M tokens, % of est, calls):
- product source read/edit: 4.8M (27.9%), 825 calls (41.8%)
- harness (listings, todo, compaction): 3.5M (20.3%), 55 calls (2.8%)
- AEP protocol reading: 2.4M (14.2%), 358 calls (18.1%)
- git/github: 2.1M (12.2%), 256 calls (13.0%)
- AEP effort artifacts (spec/plan/tickets/log/evidence): 1.8M (10.8%), 183 calls (9.3%)
- temp/outside files (scratch scripts, task outputs): 1.7M (9.7%), 41 calls (2.1%)
- design doc (specs/): 0.4M (2.4%), 152 calls (7.7%)
- build/test runs: 0.2M (1.4%), 74 calls (3.8%)
- delegation (dispatch prompts/returns): 0.1M (0.8%), 0 calls (0.0%)
- aep.mjs + scripts: 0.1M (0.3%), 26 calls (1.3%)
- other: 0.0M (0.0%), 3 calls (0.2%)
Total est 17.1M

## aep.mjs subcommands: other 458, land 379, record 131, dispatch 85, ? 60, start 52, open 19, close 17, help 14, status 11, --help 8, check 4, validate 1, - 1, raise 1

## Repeated reads within one agent context (>=4 reads of same path)
- d926cd41 orch: specs/specs.md x29
- d926cd41 general-purpose: specs/specs.md x24
- 402f0d1a orch: specs/specs.md x20
- d926cd41 general-purpose: specs/specs.md x19
- d926cd41 general-purpose: specs/specs.md x19
- 6bb40afc implementer: specs/specs.md x18
- d926cd41 general-purpose: specs/specs.md x18
- d926cd41 general-purpose: specs/specs.md x18
- 6bb40afc orch: .aep/efforts/40-art-direction/spec.md x16
- 6bb40afc orch: specs/specs.md x14
- ddf4bef3 implementer: specs/specs.md x14
- 6bb40afc implementer: panels.rs x13
- 6bb40afc implementer: bridge.rs x13
- 852e25f7 implementer: specs/specs.md x13
- d926cd41 general-purpose: specs/specs.md x13
- d926cd41 general-purpose: specs/specs.md x13
- 6bb40afc orch: .aep/efforts/40-art-direction/plan.md x12
- d926cd41 implementer: specs/specs.md x12
- f07af6e6 implementer: specs/specs.md x12
- 6bb40afc orch: apps/desktop/shell/src/lens.rs x11
- 6bb40afc implementer: panels.rs x11
- 6bb40afc implementer: crates/shell/globe/layers/src/overlays/labels.rs x11
- 96f55e19 implementer: specs/specs.md x11
- d2153f04 implementer: specs/specs.md x11
- d926cd41 implementer: specs/specs.md x11
- 6bb40afc orch: apps/desktop/shell/src/panels.rs x10
- 6bb40afc orch: .aep/efforts/40-art-direction/evidence/globe/readme.md x10
- 6bb40afc implementer: c:/users/saud-a~1/appdata/local/temp/claude/f8cbe009daf47fcc/6bb40afc-57cf-4469-acf3-8580ef4b453a/scratchpad/shots/jupiter.png x10
- 6bb40afc implementer: crates/shell/globe/layers/src/overlays/labels.rs x10
- d926cd41 general-purpose: specs/specs.md x10

All Read(+cat) calls 13722; re-reads of a path already read in the same context 3602 (26%)

## AEP files read by many contexts in one session (orchestrator + children)
- 6bb40afc: .aep/agents/implementer.md read 66x by 64 contexts
- 6bb40afc: .aep/contexts/desktop-shell.md read 54x by 33 contexts
- 6bb40afc: .aep/contexts/renderer-layers.md read 52x by 26 contexts
- 6bb40afc: agents.md read 51x by 51 contexts
- 6bb40afc: .aep/policies/execution.md read 51x by 46 contexts
- 6bb40afc: .aep/protocol.md read 43x by 43 contexts
- 6bb40afc: .aep/contexts/ui-features.md read 31x by 21 contexts
- 12084f91: .aep/agents/implementer.md read 21x by 21 contexts
- 12084f91: .aep/policies/execution.md read 18x by 18 contexts
- ddf4bef3: .aep/policies/execution.md read 17x by 16 contexts
- ddf4bef3: .aep/agents/implementer.md read 17x by 17 contexts
- 6bb40afc: .aep/rules/design-document.md read 16x by 15 contexts
- f07af6e6: agents.md read 16x by 16 contexts
- 12084f91: agents.md read 15x by 15 contexts
- f07af6e6: .aep/agents/implementer.md read 15x by 15 contexts
- ddf4bef3: .aep/protocol.md read 13x by 11 contexts
- 6bb40afc: .aep/rules/module-boundaries.md read 12x by 12 contexts
- 6bb40afc: .aep/references/cargo.md read 12x by 10 contexts
- 6bb40afc: .aep/policies/execution/parallel.md read 12x by 12 contexts
- d2153f04: .aep/policies/execution.md read 12x by 9 contexts
- f07af6e6: .aep/protocol.md read 12x by 10 contexts
- 96f55e19: .aep/contexts/protocol.md read 11x by 6 contexts
- d2153f04: agents.md read 10x by 10 contexts
- d2153f04: .aep/protocol.md read 10x by 10 contexts
- d2153f04: .aep/agents/implementer.md read 10x by 9 contexts

Most-read AEP files overall: .aep/agents/implementer.md 169; .aep/policies/execution.md 144; agents.md 140; .aep/protocol.md 107; .aep/contexts/renderer-layers.md 79; .aep/contexts/desktop-shell.md 72; .aep/references/cargo.md 63; .aep/rules/module-boundaries.md 50; .aep/contexts/ui-features.md 46; .aep/rules/determinism.md 41; .aep/rules/version-control.md 40; .aep/rules/design-document.md 40; .aep/contexts/protocol.md 37; .aep/contexts/repository.md 32; .aep/policies/execution/parallel.md 30; .aep/references/changesets.md 30; .aep/contexts/data-packs.md 29; .aep/agents/reviewer-correctness.md 26; .aep/agents/reviewer-standards.md 22; .aep/skills/implement.md 20

## Web research
Total web calls 216 (search 64, fetch 152)
Fetch domains (calls / sessions): github.com 17/1; store.steampowered.com 10/2; nssdc.gsfc.nasa.gov 9/1; science.nasa.gov 8/1; docs.rs 7/1; www.gamedeveloper.com 4/1; learn.microsoft.com 4/2; ai.google.dev 4/2; aistudio.google.com 4/2; steamcommunity.com 3/1; wiki.paxhistoria.co 3/1; shadcn-svelte.com 3/1; discuss.ai.google.dev 3/1; visibleearth.nasa.gov 3/1; playwright.dev 2/1; gdal.org 2/1; en.wikipedia.org 2/1; polytale.games 2/1; korben.info 2/1; www.startuphub.ai 2/1; hoi4.paradoxwikis.com 2/1; www.nngroup.com 2/1; www.w3.org 2/2; svs.gsfc.nasa.gov 2/1; www.nasa.gov 2/1

## Dispatches: 264; isolation:worktree used 0; mean prompt chars 3673

## Review rounds and re-edits per session
- 12084f91: reviewers 4 in ~2 rounds; product files edited before 1st review 104, after 15, re-edited 8 (31 edit calls after); fix dispatches after review 2: Fix review round 1 findings | Build ticket 23 review fixes
- 22627188: reviewers 4 in ~2 rounds; product files edited before 1st review 22, after 0, re-edited 0 (0 edit calls after); fix dispatches after review 0: 
- 2c3d333f: reviewers 2 in ~1 rounds; product files edited before 1st review 6, after 1, re-edited 0 (3 edit calls after); fix dispatches after review 0: 
- 3887f24f: reviewers 1 in ~1 rounds; product files edited before 1st review 10, after 0, re-edited 0 (0 edit calls after); fix dispatches after review 0: 
- 4208d139: reviewers 4 in ~2 rounds; product files edited before 1st review 123, after 2, re-edited 1 (4 edit calls after); fix dispatches after review 1: Ticket 10 review fixes
- 4b2a13b8: reviewers 1 in ~1 rounds; product files edited before 1st review 7, after 0, re-edited 0 (0 edit calls after); fix dispatches after review 0: 
- 6bb40afc: reviewers 2 in ~1 rounds; product files edited before 1st review 59, after 190, re-edited 21 (333 edit calls after); fix dispatches after review 53: Build ticket 12 review fixes | Ticket 13 Atlas design package | Ticket 14 zoom and no scroll | Ticket 16 start globe hover | Ticket 15 Atlas pages redesign | Ticket 17 living planet
- 852e25f7: reviewers 2 in ~1 rounds; product files edited before 1st review 15, after 0, re-edited 0 (0 edit calls after); fix dispatches after review 0: 
- 96f55e19: reviewers 4 in ~2 rounds; product files edited before 1st review 12, after 5, re-edited 3 (27 edit calls after); fix dispatches after review 1: Build ticket 08 review fixes
- c472fffe: reviewers 3 in ~1 rounds; product files edited before 1st review 19, after 0, re-edited 0 (0 edit calls after); fix dispatches after review 0: 
- d2153f04: reviewers 2 in ~1 rounds; product files edited before 1st review 69, after 3, re-edited 1 (6 edit calls after); fix dispatches after review 1: Build ticket 13 review fixes
- d926cd41: reviewers 4 in ~1 rounds; product files edited before 1st review 0, after 0, re-edited 0 (0 edit calls after); fix dispatches after review 8: Draft shell group issue rewrites | Draft protocol group issue rewrites | Draft systems-a issue rewrites | Draft systems-b issue rewrites | Draft shell group issue rewrites | Draft protocol group issue rewrites
- ddf4bef3: reviewers 6 in ~3 rounds; product files edited before 1st review 52, after 4, re-edited 3 (6 edit calls after); fix dispatches after review 2: Implement ticket 18 correctness fixes | Implement ticket 19 gateway writers
- f07af6e6: reviewers 4 in ~2 rounds; product files edited before 1st review 57, after 0, re-edited 0 (0 edit calls after); fix dispatches after review 0: 
- f43a81be: reviewers 3 in ~2 rounds; product files edited before 1st review 39, after 8, re-edited 4 (18 edit calls after); fix dispatches after review 1: Build ticket 10 review fixes
- fcb0cc1c: reviewers 2 in ~1 rounds; product files edited before 1st review 22, after 0, re-edited 0 (0 edit calls after); fix dispatches after review 0: 

## Errors / failure signals
tool-error 826, permission/blocked 451, filename-too-long 128, interrupt 2, user-rejected 201, timeout 10, limit 24

Human messages: 416