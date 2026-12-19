---
title: equal wall-clock eval on 74 vrptw instances
date: 2026-12-05
tags: optimization, research
demo: vrptw
description: benchmarking tri-level dueling ddqn + alns + highs fairly under strict time budgets.
---

Comparing neural combinatorial solvers against classical metaheuristics is notoriously easy to skew if you compare by iteration count instead of wall-clock time. Neural operator selection takes microseconds to milliseconds per decision, while exact MIP subproblem polishing via HiGHS has a very different runtime profile.

In our VRPTW solver, we pair three levels under a single shared clock:

1. **dueling DDQN** selects destroy/repair operator pairs from search state features.
2. **ALNS** executes Shaw-style ruin and regret/cheapest-feasible recreate moves.
3. **HiGHS** polishes promising route subsets when residual slack allows exact tightening.

## benchmark protocol

| axis | setup |
| :--- | :--- |
| instances | 74 benchmark instances across clustered, random, and mixed topologies |
| budget | identical wall-clock cap per instance across all baselines |
| objective | primary: vehicle count, secondary: total route distance |

Open the **vrptw** project card (`/#vrptw:demo`) for the interactive ruin-and-recreate visualizer and links to the live explorer and codebase.
