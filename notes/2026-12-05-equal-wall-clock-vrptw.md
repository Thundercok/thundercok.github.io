---
title: equal wall-clock eval on 74 vrptw instances
date: 2026-12-05
tags: optimization, research, python, numba
demo: vrptw
arc: optimization & evals
stage: archived
takeaway: compare neural heuristics and classical search under identical wall-clock timers, never iteration counts
description: designing a tri-level Dueling DDQN, Numba ALNS, and HiGHS solver for VRPTW—and documenting honestly where neural inference meets compiled speed.
---

When you read neural combinatorial optimization papers, a subtle pattern shows up almost everywhere: learned operator selectors are compared against classical metaheuristics at equal **iteration counts**. On paper, the neural policy wins cleanly. On an actual CPU with a real deadline, one neural forward pass can cost as much wall-clock time as dozens—or hundreds—of compiled classical destroy-and-repair moves.

I built **VRPTW Hybrid Optimizer** to test that tension directly instead of sweeping it under the rug. The question was simple: if you pair a **Dueling DDQN** operator selector, a **Numba-compiled ALNS** inner loop, and a **HiGHS MILP** set-partitioning polisher under a single strict wall-clock clock, how does the hybrid actually behave across 74 Solomon and Homberger benchmark instances?

## the tri-level architecture

Each level exists for a different timescale of the search:

1. **Tactical inner loop (Numba JIT ALNS).** Executes Shaw-relatedness ruin, worst-cost removal, and regret-k / cheapest-feasible insertion moves compiled down to tight native loops.
2. **Strategic selector (PyTorch Dueling DDQN).** Reads search-state features (stagnation depth, temperature, fleet utilization, recent acceptance rate) and picks destroy/repair operator pairs.
3. **Exact route recombination (HiGHS MILP).** Periodically solves a set-partitioning subproblem over a pool of high-quality feasible routes discovered during search, snapping together combinations local swaps miss.

## making insertion feasibility O(1)

Before touching reinforcement learning, I had to make the classical baseline genuinely fast; beating a slow Python loop proves nothing. In Vehicle Routing with Time Windows (VRPTW), checking whether inserting customer `u` between `i` and `j` violates any downstream time window naively takes `O(n)` per candidate edge.

By precomputing three arrays along every route after each accepted move—earliest arrival `e_k`, latest feasible start `l_k` (backward time slack), and cumulative route load—every candidate insertion checks capacity and time-window feasibility in **strict `O(1)` time**:

```python
@njit
def can_insert_o1(prev_arr, travel_iu, travel_uj,
                  ready_u, due_u, service_u, latest_j,
                  route_load, demand_u, capacity):
    if route_load + demand_u > capacity:
        return False
    arr_u = prev_arr + travel_iu
    start_u = arr_u if arr_u > ready_u else ready_u
    if start_u > due_u:
        return False
    arr_j = start_u + service_u + travel_uj
    return arr_j <= latest_j
```

Once those Numba kernels hit C-like throughput, the real trade-off immediately surfaced: calling PyTorch on every single ALNS iteration crippled the solver's iteration budget. Decoupling the decision cadence—letting the DDQN pick operator strategies over multi-step windows and firing HiGHS only when the route pool actually grew stale—kept the hybrid competitive.

## equal wall-clock protocol & honest results

Every baseline (`ALNS-Base`, `PyVRP-ILS`, `NeuroLKH`, and the tri-level hybrid) ran under the exact same wall-clock caps (`10s`, `60s`, and `300s`) across 74 benchmark instances spanning clustered, random, and mixed spatial topologies:

| evaluation axis | protocol details |
| :--- | :--- |
| benchmark suite | 74 Solomon & Homberger VRPTW instances (C, R, RC topologies) |
| time budgets | identical wall-clock caps at `10s`, `60s`, and `300s` per instance |
| hierarchical objective | primary: minimize vehicle count · secondary: minimize total route distance |
| statistical check | paired confidence intervals (`98.33%` Bonferroni-adjusted CI) across baselines |

Here is the result that mattered most to me: **at the 300-second wall-clock budget, every 98.33% confidence interval contained zero.** That is not a failure of the engineering—it is the exact empirical boundary where compiled classical search catches up to neural guidance once inference overhead is billed honestly against the same clock.

> Reporting the 300s null-difference interval alongside the short-horizon behavior taught me more about optimization research than tuning hyperparameters for another two weeks to manufacture a fragile 0.1% headline.

## building the live visualizer

To make route decomposition and time-window slack intuitive beyond tables, I also shipped a TypeScript interactive explorer where you can inspect routes, depot arcs, and solver telemetry directly in the browser. Explore the [live VRPTW visualizer](https://vrptw-research-optimization.vercel.app), inspect the [VRPTW architecture dossier](/#vrptw), or read the full solver code in [vrptw-neural-hybrid-optimizer](https://github.com/Thundercok/vrptw-neural-hybrid-optimizer).
