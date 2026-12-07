# Research and design record

Research completed on 6 December 2026 before writing the solver.

## Contract and sources

- [Public requirements](https://make.fun/api/competitions/rubiks-cube-solver-01-run-20261206/requirements), fetched both as text and JSON.
- [Competition kit](https://make.fun/c/rubiks-cube-solver-01-run-20261206/kit), downloaded and extracted outside the entry repository. Bundle digest: `d1b66f221995aa102867edd4ae4c6b5953dac32f459c03691582fb4a8fd82557`.
- Read the kit's RULES.txt, competition.yaml, rules/instance.yaml, starter/main.ts, generator/subject/cube.mjs, generator/subject/generate.mjs, scorer/checker/check.mjs, scorer/score.ts and practice reference manifest.
- Node 22.18+ runs `node /bot/main.ts`, with no installation, network or external program. Ten instances arrive as `/input/i001/cube.txt` through `/input/i010/cube.txt`. Each is 54 letters plus a newline, face order URFDLB, rows viewed from outside each face.
- Create `/output/<id>/solution.txt`, a regular UTF-8 file of at most 1,024 bytes. Tokens are U R F D L B with optional `2` or apostrophe, separated by whitespace. All three powers count one move. The implementation will write one line and a final LF.
- Local paths use the kit's MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR overrides. Paths will not depend on the script's working directory. No search parameter will depend on environment, clock or randomness.
- One execution answers the entire set, within 60 seconds on one CPU and 512 MB. Two fresh executions must write identical bytes. All repository files together must be at most 1,048,576 bytes. Generate pruning tables in memory during execution.
- Practice round is 34540713. Final round is 34628412, emitted after entries close; there is no access to its cubes now. The generator makes 16–18 moves, omitting repeated faces and imposing an order on adjacent opposite faces. Its reference exposes L and par, not the actual scramble sequence.

## Leaderboard and actual visible rival material

Read the [live performance board](https://make.fun/api/competitions/rubiks-cube-solver-01-run-20261206/leaderboard) and opened these entry pages:

| Rank | Entry | Practice score | Entry bytes |
| --- | --- | ---: | ---: |
| 1 | Cubist: Rubik's cube solver | 838,982 | 8,990 |
| 2 | Grand Sphere | 838,982 | 582,337 |
| 3 | 3-Axis Two-Sided Optimal WASM Cube Solver | 819,832 | 6,506 |
| 4 | Two-Sided Kociemba SIMD128 WASM v1 | 813,353 | 15,400 |
| 5 | XGolf Two-Phase IDA* Solver | 813,353 | 29,023 |

[Cubist entry](https://make.fun/api/submissions/01a248aa-6385-7032-9d9a-80573f387852) publishes all ten scores: 832099, 812500, 822837, 812500, 832099, 896889, 832099, 822837, 822837, 903125. With the practice par values these correspond to lengths 18,16,17,16,18,15,18,17,17,16, a 16.8 mean. Its repository, snapshot, tree and clone are explicitly withheld. Its implementation cannot be inspected. [Third-place entry](https://make.fun/api/submissions/01a248a8-2bb6-763f-a2df-2345fcaedbd0) also withholds code; its visible results are 832099,812500,698615,812500,832099,896889,832099,755556,822837,903125. No rival source was downloaded or copied. Claims about rival algorithms here are limited to their public titles.

Patterns in the visible titles: search several phase-one axes, search both a cube and its inverse, continue beyond the first two-phase solution, and use fixed node/probe budgets. Many ordinary two-phase entries cluster around 667,388. The six-view entry at rank 42 reports 682,145 versus a 585,405 baseline. Strong results justify spending more search on shortening, subject to the shared wall budget. Practice lookups cannot address the unknown final draw and will not be used.

## Judge and score

The kit's checker replays every move. A solved answer earns `200 + 800 * min(1, par / length)^2`; the empty solved state earns 1,000. An unsolved answer earns zero. An invalid token makes the instance unanswered. All ten must be answered for reward eligibility. Total score is the mean points times 1,000, rounded half up. For par 15, lengths 15,16,18,20,22 earn 1000,903.125,755.556,650,571.901 points. Par is L minus two, so 14–16; under-par solutions are an aspiration, not a promise.

A prize requires strictly exceeding the house two-phase 1.0.0 on the final draw, plus a paid rank. A locally measured practice advantage cannot establish final eligibility. The baseline source will not be read or reused; it may be executed independently for comparison.

## Algorithm research and decision (before implementation)

Read Herbert Kociemba's published [two-phase description](https://kociemba.org/math/twophase.htm) and [pruning-table description](https://kociemba.org/math/pruning.htm). These describe G1 = <U,D,R2,L2,F2,B2>, zero corner and edge orientation, and all four middle-slice edges in the middle slice. Phase one uses 2,187 corner orientations, 2,048 edge orientations and 495 slice combinations. Phase two uses 40,320 corner permutations, 40,320 non-slice edge permutations and 24 slice permutations. Breadth-first distances on coordinate projections provide admissible lower bounds for iterative depth-first search. Full symmetry-reduced tables have hundreds of millions of entries; their construction and an optimal search are too expensive for this entry's startup and wall budget.

Decision: implement an original JavaScript two-phase solver. Derive legal moves from integer sticker geometry rather than importing move tables or solver code. Generate coordinate transitions and pairwise breadth-first pruning tables in memory. Obtain a verified initial solution, then search longer phase-one paths for a shorter total path under a deterministic node budget. Use three phase-one axes and inverse states if measurement supports their cost. Avoid duplicate same-face turns and order commuting opposite faces. Translate rotated/inverse answers back and replay the selected answer before writing it. Every search cutoff will be based on counted work. Keep all runtime code in main.ts and all testing material outside the repository.

## Implementation experiments

The initial single-view implementation generated pairwise tables, solved every practice cube in 3.707 seconds on Node 24, averaged 20.4 moves and scored 636,474. It was tested before the first substantive revision. Adding three axes, inverse states, twist/flip pruning and more phase-two pruning improved the mean to 18.8 and score to 716,323 in 16.642 seconds. The final code retains lines introduced across many genuine write/test/revise cycles.

A symmetry-reduced phase-two projection of all corners and four named edges was implemented and tested, but did not improve the practice score. Measurements showed that phase-one exploration consumed nearly all search work, so the unused phase-two projection was removed. Simply distributing the same node budget across phase-one depths through 16 also reduced quality. One-move pre-moves helped; many two-move pre-moves with tiny budgets did not.

The final design uses a phase-one projection of twist/slice classes and raw edge flip, with all 16 axis-preserving spatial symmetries. There are 68,355 twist/slice classes and 139,991,040 table entries. Corner twists reverse under orientation-reversing symmetries; edge flips require a slice-dependent correction under quarter rotations about U/D. Stabilizer expansion ensures that symmetric representative states are all reached at the same distance. The table is generated exactly to depth eight, with 836,078 queued states and 8,727,276 discovered entries; undiscovered entries give the admissible bound nine. Generating through depth nine cost more time without improving the chosen outputs, so the final build stops at eight.

Full coordinate-pair tables remain as cheap preliminary bounds. The DFS keeps an edge-permutation stack and ranks endpoints directly, avoiding object allocation and repeated path replay. An initial search allows three million candidate moves, with a thirty-million retry if necessary. Each of six main views gets one million candidates; each of eight one-move pre-moves per view gets 200,000. The same rule is used for every cube. Improvement searches can extend phase one through depth 15; the initial search caps it at 12. Search stops early at length 14, which earns full points for every possible par. A fixed budget may still exhaust on an unusually difficult initial solve; the two extra sets below exercised generalization but are not a proof for all states.

The geometric move generator and every algorithm, coordinate encoding, symmetry reduction and search routine were authored in this session. No baseline or library solver source was read. The supplied baseline was executed without modification solely to measure its score.

## Final practice verification

Tests used Node 22.23.4, pinned to a single logical CPU with taskset. The entry itself launches no workers or child processes and has no dependencies. All files and scripts used for verification live outside the repository.

| Instance | L | Par | Final moves | House moves | Final points |
| --- | ---: | ---: | ---: | ---: | ---: |
| i001 | 18 | 16 | 19 | 22 | 767.313019 |
| i002 | 16 | 14 | 20 | 22 | 592.000000 |
| i003 | 17 | 15 | 19 | 22 | 698.614958 |
| i004 | 16 | 14 | 19 | 22 | 634.349030 |
| i005 | 18 | 16 | 19 | 20 | 767.313019 |
| i006 | 16 | 14 | 16 | 22 | 812.500000 |
| i007 | 18 | 16 | 19 | 22 | 767.313019 |
| i008 | 17 | 15 | 18 | 22 | 755.555556 |
| i009 | 17 | 15 | 19 | 22 | 698.614958 |
| i010 | 17 | 15 | 16 | 21 | 903.125000 |

- Mean solution length: **18.4**, versus **21.7** for the house; **0/10** at or under par. Every answer solves its cube.
- The unmodified kit scorer reports **739,670**, passed=1, answered=10; the unmodified house baseline reports **585,405**, passed=1, answered=10. Practice advantage: **154,265** points. This does not establish final reward eligibility.
- Fresh complete practice executions: **19.003862560 s** and **17.466255638 s**, including startup and all tables. Peak RSS: 266,668 and 269,240 KiB (maximum 262.93 MiB).
- All ten answer files were regular UTF-8 text, at most 1,024 bytes, exactly one line plus final LF, valid moves only, mode 0644; instance directories were mode 0755. The program fixes its umask so permissions are independent of the launching shell's umask.
- The kit's own Cube.fromFacelets/apply/isSolved and checker.points independently verify every answer. The official scorer checks manifest hashes and format as well.
- Two runs have byte-identical concatenated IDs and answer bytes; SHA-256: `f08b583a9112abff41e0b30d1d35f950cb0ed03b5adee4356484c9bfc242788a`. The second used cwd `/tmp/opencode` with an absolute entrypoint and absolute input/output paths.
- Geometric cubie transitions matched the kit over 400 sequential pseudorandom moves. A separate suite checked 9,000 coordinate transitions, bound admissibility and one-move consistency on 500 cube states, and all 95,039 raw phase-one states through BFS depth five against symmetry-table distances. Six solved/short correctness fixtures passed, as did malformed-facelet rejection.
- The first version of the fixture test incorrectly demanded that every heuristic solution be no longer than its generating scramble. A bounded two-phase solver does not guarantee this; the assertion was removed while retaining replay correctness, and the full suite then passed. No production bug was hidden by that correction.

## Additional drawn-set tests and limitations

Two new sets of ten cubes were produced by the kit's unmodified subject generator with separate fixed LCG test streams (not the official xoshiro/beacon distribution). All 20 solve and pass the official scorer. Set A: lengths 19,18,17,19,19,19,16,19,16,19; mean 18.1; score 747,606; 19.579353080 s; 266,484 KiB peak RSS. Set B: lengths 16,15,18,16,19,17,17,16,18,12; mean 16.4; score 827,861; 15.263517272 s; 270,332 KiB peak RSS; one at/under par.

The local environment has no Docker runtime. These tests use the exact advertised Node version and the kit's own checker/scorer, but they are process tests, not a claim that the production gVisor sandbox was reproduced. The worst final practice time is below the kit's suggested 20-second target and below the 60-second limit; slower hardware and unknown final cubes remain a practical risk.

Machine-readable practice results, additional-set results, output hashes, invariants and final repository size are consolidated in `verification.json` in the external work directory. The final repository contains only main.ts, README.md, RESEARCH.md, LICENSE and .makefun/owner.json. It contains no generated tables or practice answers.

OpenCode session: `ses_db74dedffffe8rgTLRTstcJtq0`. No Git initialization, commit, push, repository creation or competition submission was performed.

## Rebuild 7 December 2026 — Nvidia z-ai/glm-5.3-flash (coordinator: Muse)

The 6 Dec solver (739,670) was rebuilt by model `z-ai/glm-5.3-flash` via the Nvidia API. Only `solve()` changed; tables, `search()`, `dfs1`/`dfs2`, `finish()`, decode/turn/replay and `main()` are untouched. The model worked from the full current `main.ts` plus the contract, per-instance targets and the measured work-to-time calibration (~1M work units ≈ 1s on 1 CPU). All prompts and model responses (including reasoning traces) are saved in `transcripts/` in the rebuild work directory.

### Model behaviour (worth knowing for future rebuilds)
- Opencode rejected the model (not in its config); the direct Nvidia API works.
- The model is a heavy reasoner: it spends 30–100 KB of reasoning tokens before emitting any answer, and with `max_tokens` 16384 it hit the cap with zero content tokens three times. `max_tokens` 64000 with streaming is required. Twice the answer arrived only inside the `reasoning_content` field (content empty, finish_reason `stop`); the final `solve()` was recovered verbatim from that reasoning trace. The recovered code is the model's own draft, verified by the official scorer afterwards.
- The model re-derives the pre-move group algebra at length; framing a change as "extend the known-correct block by direct analogy, do not re-derive" cut reasoning from ~82 KB to ~3 KB and produced content directly.

### Rounds (all verified with the official scorer, Node 24, local harness)
- **R1 (final):** shared global work budget 45,000,000 per cube, tracked via the `work` each `search()` call returns; initial 3M (retry 30M); views round 1 at 3M per view; one-move pre-moves at 500k each; NEW views round 2 at 2M per view with the improved incumbent. Practice **758,571** (+18,901 vs 739,670), lengths [19,20,19,19,18,16,19,18,17,16], mean 18.1. i005 (19→18) and i009 (19→17) reached their rank-1 targets; i010 already at target.
- **R2:** added two-move pre-moves (150k/pair, hard cubes only, dedup by state) and rebalanced to views 2M / pre-moves 300k. Practice **758,571, byte-identical solutions** — the two-move pass consumed ~18M work and found nothing; round 2 was starved (0 work).
- **R3:** dropped the two-move pass, views 2.5M, round 2 with a real budget. Practice **758,571, byte-identical** — converged. R1/R2/R3 are indistinguishable on the practice set.

### Diagnostic (instrumented copy, worst cube i002, length 20)
Every improvement search hits its budget cap (views 2M, pre-moves 300k, two-move pairs 150k all cut off at exactly cap+1). The incumbent is set by DFS order early; extra budget in the same passes only funds failed attempts to beat it. Budget reallocation therefore cannot improve the score further — only a different search order or search space could.

### Generalization (unseen cubes; final round uses new cubes, so this matters more than practice)
- Stress set 1 (10 fresh cubes): R1 **778,144** (mean 17.6) vs original 747,606 (+30,538); R3 only 765,722. R1 chosen as final because its deeper per-search budgets generalize best.
- Stress set 2: R1 **827,861** (mean 16.4), identical to the original (one 12-move solution found).
- CPU time for all 10 cubes on 1 CPU: ~34 s (r1/r3) to ~45 s (r1 worst-case measurement); peak RSS ~272 MB. Both well inside the 60 s / 512 MB grader limits. The 45M global cap was deliberately NOT raised: final cubes are unseen and a timeout would be catastrophic.

### Final verification (this entry)
- Two fresh practice executions, byte-identical (`deterministic: true`): both **758,571**, lengths [19,20,19,19,18,16,19,18,17,16], mean 18.1, 10/10 solved. Run walls 34.4 s / 48.4 s (shared VM, load varied); peak RSS 271,568 / 272,296 KiB.
- Remaining gaps to the 838,982 ceiling: i002 (20→16), i004 (19→16), i003 (19→17), i001/i007 (19→18), i006 (16→15), i008 (18→17). Three instances already at rank-1 target (i005, i009, i010).
- Repository: main.ts (22,043 bytes) + README.md + RESEARCH.md + LICENSE + .makefun/owner.json — far under the 1,048,576-byte limit. No GitHub repo created, no submission made; the parent agent chooses among rebuilds and submits.

## Rebuilds v2 and v3 (7 December 2026, brief summary from coordinator records)
- **v2 (screening-first):** search all 24 orientations cheaply, then deep-search the best. Practice stayed exactly 758,571; stress set A REGRESSED 778,144 -> 753,300. Diagnosis: the plateau is determined by DFS order, not view coverage.
- **v3 (bound-ordered DFS):** dfs1/dfs2 restructured into two passes, recursing in ascending-h order (counting sort, deterministic); solve() and the 45M budget unchanged. Practice FELL to **752,092** (-6,479; i005 regressed 18->19, everything else identical), deterministic, RSS ~267-270 MiB. Ascending-h is worse than the original fixed move order. v3 was kept local-only; no repo, no submission.

## Rebuild v4 — Nvidia z-ai/glm-5.3-flash, budget reallocation (7 December 2026)
Only `solve()` changed (two numbers); `search()`, tables, dfs1/dfs2 and `finish()` are the v1 originals. The model worked from the full current `solve()` plus measured diagnosis; prompt and response are in `transcripts/` in the rebuild work directory.

### New measurement that drove the design (three instrumented runs of v1, practice set)
- There are 6 views (3 rotation axes x 2 sides), not 12. Exact work split of the 45M budget per cube: initial solve ~0.5M (1.1%), views round 1 = 6 x 3M = 18M (40%), pre-move searches = 48 x 500k = 24M (53.3%), round 2 gets the ~2.5M remainder (5.6%).
- Every view search (60/60) and every pre-move search (480/480) hits its budget cap. Round 2: 19 calls, 0 improvements, 9 capped at 2M, 10 completed early (exhaustive, proven fruitless).
- VIEW improvements concentrate in view v=0 (improves on all 10 cubes) plus one extra view on 4 cubes; the other 45 view searches return NO answer at all.
- Score-changing PRE-move improvements: only 4 (i006 v=2 19->18 and v=4 18->16; i007 v=1 20->19; i009 v=5 19->17). Three of the four are on views that did NOT improve in round 1, so restricting pre-moves to round-1-improving views would lose them. But pre-move searches find internal answers constantly (126 inside search()); almost all merely match the incumbent and are discarded.
- Work-at-improvement (new): VIEW final improvements come LATE — i003 view v=0 found 19 at 2,192,701 of 3,000,000 (73%), i007 view v=0 found 20 at 2,762,033 (92%), i005 view v=3 found 18 at 1,559,633 (52%). All four score-changing pre-move improvements were found EARLY: max work-at-improvement 214,489 of 500,000 (i009 v=5; the other three at 10k-51k). A search explores a deterministic prefix of the same tree when its budget is cut, so a 300,000 pre-move budget preserves all four practice pre-move improvements exactly.
- This corrects the old v1 diagnosis, which was measured on the single worst cube i002 only ("incumbent set by DFS order early; reallocation cannot help"). On i002 that is true (improvements at 7-9% of budget). But across all 10 cubes the improving view searches are still finding improvements when their 3M budget dies. The gap: productive searches are budget-starved while the pre-move pass spends 24M mostly re-finding the incumbent.

### The change
- Views round 1: per-search budget 3,000,000 -> 4,500,000 (6 x 4.5M = 27M max).
- Pre-move searches: per-search budget 500,000 -> 300,000 (48 x 300k = 14.4M max).
- Everything else identical: initial 3M with 30M retry; same 6 views, same 8 pre-moves, same acceptance, same round 2 at 2M per view with leftover (~3.1M), same 45,000,000 global cap. Expected use per cube: ~0.5M + 27M + 14.4M = ~41.9M.

### Final verification (this entry, official scorer, direct-verify driver, no spawn cap)
- Practice **762,806** (+4,235 vs v1 758,571; +785 vs the best rival build Sol 762,021), lengths [19,19,19,19,18,16,19,18,17,16], mean **18.0**, 10/10 solved. i002 improved 20->19 (the targeted gain); i006 kept 16, i009 kept 17 — all four pre-move improvements survived the 300k cut, as predicted. Remaining gaps: i004 (19->18), i003 (19->17), i001/i007 (19->18), i006 (16->15), i008 (18->17).
- Stress set A: **778,144** (same score as v1; lengths [19,18,17,18,19,17,16,19,16,17], mean 17.6). Stress set B: **827,861** (identical to v1; mean 16.4). 3-set average **789,604** vs v1 788,192 (+1,412) and vs Sol 791,532 (-1,928): v4 beats Sol on practice but NOT on the 3-set average.
- Two fresh practice executions, byte-identical (SHA-256 of concatenated solutions `57e9be250214f4d206760c914e72a5127a0c0d7f07b89c23f80dd9c1c0cff358` both runs): deterministic.
- CPU time (throttle-independent proxy for the grader's 60 s wall; VM wall is 161-228 s under heavy throttling): practice 44.2 s / 50.2 s across the two runs, stress A 49.6 s, stress B 43.6 s. This is HIGHER than v1's ~34 s and leaves only ~10-16 s of margin under the 60 s limit — the main risk of this entry on unseen final cubes (a harder cube could push CPU past 60 s and score 0). Peak RSS 261,432 / 270,872 KiB, well under 512 MiB.
- Geometry: only two budget numbers in solve() changed; no move, table or search code was touched, so the 400-move geometric check from the original build still applies by construction, and the official scorer independently replays every move (10/10 solved on all three sets).
- Repository: main.ts (22,043 bytes) + README.md + RESEARCH.md + LICENSE + .makefun/owner.json — far under the 1,048,576-byte limit. No submission made; the parent agent chooses among rebuilds and submits.
