/* Declarative project catalog: single source of truth for the 10-project monitor carousel,
   projects drawer, cheeky hover quips, and the lazy local Int8 search index.
   Every metric and fact is grounded strictly in the existing repositories and notes. */

const PROJECTS = [
  {
    slug: "agent-p",
    index: "01",
    title: "Agent-P",
    subtitle: "Offline-first PDF reader: local lexical search plus a 2.2 MB static-embedding model",
    category: "systems",
    status: "Local build",
    year: "2026",
    schematic: "int8",
    site: "",
    repo: "https://github.com/Thundercok/agent-p",
    noteSlug: "describe-to-flip-tiny-lm-in-a-browser",
    tags: ["systems", "browser", "local-lm"],
    stack: ["TypeScript", "PDF.js", "potion-base-2M", "IndexedDB", "Tesseract.js"],
    monitorMeta: "typescript · pdf.js · potion-base-2m",
    metric: "2.23 mb model · int8 vectors · 0 api keys",
    monitorDesc: "Offline PDF reader with local potion-base-2M semantic indexing, IndexedDB persistence, and zero API keys.",
    quip: "zero cloud bills, just vibes and int8 math",
    ctaLabel: "open repo ↗",
    summary:
      "Static in-browser PDF reader combining PDF.js, compact potion-base-2M (2.23 MB) semantic indexing in IndexedDB, on-demand OCR, and optional SmolLM2-135M Highlight-to-Ask.",
    problem:
      "Cloud PDF assistants require uploading private textbooks and paying per-query API latency, while raw browser keyword search misses conceptual descriptions when you only remember what a page was about.",
    decisions: [
      "Split retrieval from generation: run PDF.js + compact potion-base-2M (2.23 MB) semantic indexing locally and keep optional SmolLM2-135M scoped strictly to Highlight-to-Ask.",
      "Store passage vectors as signed int8 with a fixed 1/127 scale on unit vectors (64 bytes each, 4× smaller than FP32); passage text dominates the cache, so the whole cache is about 1.1× smaller.",
      "Run Tesseract.js OCR strictly on demand for scanned pages and benchmark hybrid vs. lexical retrieval transparently across 12 open-access PDFs (556 pages, 144 questions)."
    ],
    implementation:
      "Browser-first pipeline extracts text via PDF.js (or on-demand Tesseract.js OCR), stores compact Int8 vectors in IndexedDB, and jumps to the highest-scoring anchor span. Reading and search make no network calls; OCR, formula reading and the optional SmolLM2 model download their engines on first use.",
    results:
      "Zero API keys and offline persistence of indexed PDFs. On the public 12-PDF / 144-question ablation, no hybrid configuration beats lexical retrieval significantly (full pipeline vs lexical ΔMRR +0.015, p = 0.54).",
    bibtex: null
  },
  {
    slug: "vrptw",
    index: "02",
    title: "VRPTW Hybrid Optimizer",
    subtitle: "Tri-level Dueling DDQN, ALNS, and HiGHS solver under equal wall-clock time",
    category: "research",
    status: "Archived",
    year: "2026",
    schematic: "vrptw",
    site: "https://vrptw-research-optimization.vercel.app",
    repo: "https://github.com/Thundercok/vrptw-neural-hybrid-optimizer",
    noteSlug: "equal-wall-clock-vrptw",
    tags: ["live", "research", "optimization"],
    stack: ["Python", "Numba JIT", "PyTorch", "HiGHS MILP", "TypeScript"],
    monitorMeta: "python · numba · highs milp",
    liveHost: "vrptw-research-optimization.vercel.app",
    metric: "74 instances · equal wall-clock · o(1) slack",
    monitorDesc: "Dueling DDQN, Numba ALNS, and HiGHS solver evaluated under equal wall-clock time.",
    quip: "making tiny trucks argue over delivery windows",
    ctaLabel: "open live site ↗",
    summary:
      "Tri-level vehicle routing optimizer pairing Dueling DDQN operator selection, Numba-compiled ALNS, and HiGHS set-partitioning under strict wall-clock budgets.",
    problem:
      "Neural combinatorial optimization papers often report gains per iteration while ignoring inference latency, masking whether learned heuristics still hold up against compiled classical search in equal wall-clock time.",
    decisions: [
      "Benchmark strictly under equal wall-clock timers (10s, 60s, 300s) rather than iteration counts across 74 Solomon and Homberger instances.",
      "Precompute earliest arrival, latest arrival, and cumulative load arrays so Numba JIT kernels evaluate insertion feasibility in O(1) time.",
      "Separate operator learning (DDQN) from exact route recombination (HiGHS) so exact polishing only fires on promising route pools."
    ],
    implementation:
      "Numba-accelerated Shaw/worst ruin and regret-k recreate operators, O(1) forward time-slack checks, PyTorch Dueling DDQN selector, HiGHS set-partitioning backend, and an interactive web visualizer.",
    results:
      "Evaluated across 74 benchmark instances against ALNS-Base, PyVRP-ILS, and NeuroLKH; at 300s every 98.33% confidence interval contained zero, documenting where neural inference overhead meets classical speed.",
    bibtex: `@article{huynh2026vrptw,
  title   = {Tri-Level Dueling DDQN, ALNS, and HiGHS Hybrid Optimizer for Vehicle Routing with Time Windows},
  author  = {Huynh, Huy},
  year    = {2026},
  note    = {In review; equal wall-clock evaluation on 74 instances},
  url     = {https://github.com/Thundercok/vrptw-neural-hybrid-optimizer}
}`
  },
  {
    slug: "tempotec",
    index: "03",
    title: "TempoTec V1 Player & Firmware",
    subtitle: "Native C music player and pocket Linux toolkit replacing the stock V1 system (alpha)",
    category: "systems",
    status: "Prototype",
    year: "2026",
    schematic: "eq",
    site: "",
    repo: "https://github.com/Thundercok/tempotec-v1-multitool",
    noteSlug: "fixed-point-eq-without-an-fpu",
    tags: ["systems", "dsp", "embedded"],
    stack: ["C", "Fixed-Point DSP", "ALSA", "Linux Embedded"],
    monitorMeta: "c · fixed-point dsp · alsa",
    metric: "q28/q30 eq · 2.6 s start · ~4 % cpu on flac",
    monitorDesc: "Five-key C music player for the TempoTec V1 with a Q28/Q30 fixed-point 5-band EQ; alpha, run on one device.",
    quip: "hacking a $60 mp3 player so bass won't overflow int32",
    ctaLabel: "open repo ↗",
    summary:
      "Root firmware tooling and standalone C music player for the TempoTec V1 DAP with an integer RBJ biquad equalizer. Alpha: it has run on one V1, the author's.",
    problem:
      "A 5-band parametric equalizer on a pocket player risks int32 accumulator overflow at +12 dB shelf boosts if the coefficients are not scaled with headroom.",
    decisions: [
      "Store forward gain b0 in Q28 (headroom up to ±8.0) and normalized taps b1/b0, b2/b0, -a1, -a2 in Q30 (strictly inside [-2, 2)) to prevent int32 overflow while maximizing precision.",
      "Bypass any band at 0 dB completely before entering the Direct Form I loop so flat playback stays bit-exact.",
      "Give every preset a preamp that takes off its largest boost, and warn in the menu when a custom curve can clip a full-scale track."
    ],
    implementation:
      "Zero-heap C audio loop using 64-bit intermediate products shifted back to 32-bit state registers, precomputed RBJ biquad design tables, and custom root firmware packaging tools.",
    results:
      "Bit-exact 0 dB passthrough, deterministic fixed-point execution with zero dynamic allocations in the audio thread, and real-time 48 kHz filtering verified against floating-point IIR reference curves.",
    bibtex: null
  },
  {
    slug: "reasoning",
    index: "04",
    title: "Reasoning Trace Interventions",
    subtitle: "Pre-registered counterfactual edits on Qwen3-8B traces (submitted to EACL 2027 SRW)",
    category: "research",
    status: "EACL SRW submitted",
    year: "2026",
    schematic: "reasoning",
    site: "",
    repo: "https://github.com/Thundercok/local-lm-maker/tree/main/archive/h1_h7_20261221",
    weights: "https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora",
    noteSlug: "sealed-gsm8k-counterfactual-traces",
    tags: ["research", "ml"],
    stack: ["Python", "PyTorch", "LoRA", "Qwen3-8B", "GSM8K / GSM-Plus"],
    monitorMeta: "python · pytorch · qwen3-8b",
    metric: "81.1% cf vs 76.3% sft · 671 sealed gsm8k",
    monitorDesc: "Pre-registered counterfactual edits testing whether Qwen3-8B actually reads its own math.",
    quip: "catching llms lying about their homework steps",
    ctaLabel: "open repo ↗",
    summary:
      "Pre-registered causal study mutating single intermediate calculation lines in Qwen3-8B reasoning traces to measure faithful propagation vs. trace bypass.",
    problem:
      "High final-answer accuracy on math benchmarks does not distinguish whether a model actually computes from its written reasoning steps or ignores them via shortcut priors.",
    decisions: [
      "Pre-register evaluation splits and seal both GSM8K (671 shared items) and GSM-Plus before inspecting LoRA checkpoint behavior.",
      "Compare Base Qwen3-8B, Plain SFT, and Counterfactual-Dose LoRA under identical single-step numerical edits.",
      "Report both significant findings and non-generalizing null results transparently rather than cherry-picking splits."
    ],
    implementation:
      "Automated trace parser locates arithmetic step boundaries, injects minimal counterfactual value mutations, resumes generation from the edited prefix, and scores propagation faithfulness.",
    results:
      "On sealed GSM8K, CF LoRA followed edited steps 81.1% vs. 76.3% for Plain SFT (p = 0.0018), while Base led clean accuracy at 88.5%. On GSM-Plus, Plain SFT's faithfulness drop replicated (p = 0.0076), whereas CF LoRA's gain over Plain shrank to +1.4 pts (95% CI [-1.6, +4.5]).",
    bibtex: `@unpublished{huynh2027counterfactual,
  title     = {Pre-Registered Counterfactual Step Interventions on Qwen3-8B Reasoning Traces},
  author    = {Huynh, Huy},
  note      = {Submitted to the EACL 2027 Student Research Workshop},
  year      = {2027},
  url       = {https://github.com/Thundercok/local-lm-maker/tree/main/archive/h1_h7_20261221}
}`
  },
  {
    slug: "glowup",
    index: "05",
    title: "GlowUp Optical Try-On",
    subtitle: "In-browser Kubelka-Munk lipstick physics and CIEDE2000 shade matching",
    category: "experiments",
    status: "Live",
    year: "2026",
    schematic: "optics",
    site: "https://thundercok.github.io/beauty-ai-consultant/",
    repo: "https://github.com/Thundercok/beauty-ai-consultant",
    noteSlug: "kubelka-munk-lipstick-in-a-pwa",
    tags: ["live", "optics", "browser"],
    stack: ["TypeScript", "MediaPipe WASM", "Canvas 2D", "Kubelka-Munk", "CIELAB"],
    monitorMeta: "typescript · mediapipe · cielab",
    liveHost: "thundercok.github.io/beauty-ai-consultant",
    metric: "478 landmarks · 457 shades ranked · photos stay in the browser",
    monitorDesc: "Client-side Kubelka-Munk lipstick physics and CIEDE2000 shade matching PWA.",
    quip: "over-engineering lipstick math at 60fps in a browser",
    ctaLabel: "open live site ↗",
    summary:
      "Privacy-preserving cosmetic try-on PWA replacing flat RGB alpha tinting with Bradford chromatic adaptation, finite-layer Kubelka-Munk scattering, and CIEDE2000 ranking.",
    problem:
      "Standard RGB alpha blending over selfies looks chalky and artificial because translucent cosmetic pigments absorb and scatter light subtractively over underlying lip tone under varied ambient lighting.",
    decisions: [
      "Normalize scene white balance first using Planckian Grey-Edge estimation and Bradford chromatic adaptation before sampling skin and lip CIELAB patches.",
      "Model finite-layer pigment reflectance via Kubelka-Munk absorption (K) and scattering (S) terms rather than additive alpha overlays.",
      "Run the MediaPipe 478-point Face Landmarker in WebAssembly so photos never leave the browser (fonts load from Google Fonts; the share card includes the portrait unless turned off)."
    ],
    implementation:
      "Static PWA extracting lip masks from 478 facial landmarks, compositing finite-layer K/S reflectance per pixel, and ranking the catalog's 457 colour-cosmetic shades by CIEDE2000 perceptual distance.",
    results:
      "No photo upload: analysis and try-on run in the browser, ranking 457 shades (of 495 catalog products) by CIEDE2000. The PlanckPhys white-balance model is a draft study and not yet validated on real captures.",
    bibtex: null
  },
  {
    slug: "archetype",
    index: "06",
    title: "Archetype Symbolic Kernels",
    subtitle: "Deterministic Python kernels and MCP oracle for I Ching (Z₂⁶) and Tarot",
    category: "research",
    status: "Research",
    year: "2026",
    schematic: "iching",
    site: "",
    repo: "https://github.com/Thundercok/archetype-symbolic-reasoning",
    noteSlug: "i-ching-z2-6-lattice-and-verified-intake",
    tags: ["research", "symbolic", "mcp"],
    stack: ["Python", "MCP Server", "Bitwise Algebra"],
    monitorMeta: "python · mcp · bitwise z2^6",
    metric: "z₂⁶ xor transitions · canonical mcp oracle",
    monitorDesc: "Deterministic 6-bit Boolean hypercube kernels for I Ching and Tarot over MCP.",
    quip: "ancient divination compiled down to xor masks",
    ctaLabel: "open repo ↗",
    summary:
      "Deterministic symbolic kernels exposing 6-bit Boolean hypercube hexagram transitions, nuclear extraction, and canonical lookups over Model Context Protocol.",
    problem:
      "Ungrounded language models routinely hallucinate changed hexagrams, nuclear trigrams, and line numbers that contradict their own six binary lines.",
    decisions: [
      "Represent every hexagram as a 6-bit integer in Z₂⁶ so moving lines become a pure bitwise XOR mask (changed = state ^ mask).",
      "Extract nuclear hexagrams (hỗ quái) strictly via deterministic bit slicing (bits 1–3 lower, bits 2–4 upper).",
      "Expose state transitions and canonical text spans through an MCP server so downstream agents verify citations rather than guessing from memory."
    ],
    implementation:
      "Pure Python symbolic kernel library with King Wen permutation tables, deterministic coin/yarrow state transitions, tarot/lenormand deck state machines, and an MCP tool server.",
    results:
      "Eliminates hexagram arithmetic and transition contradictions by moving all state algebra out of token prediction into verified bitwise kernels.",
    bibtex: `@software{huynh2026archetype,
  title  = {Archetype: Deterministic Symbolic Kernels for I Ching and Tarot Reasoning},
  author = {Huynh, Huy},
  year   = {2026},
  url    = {https://github.com/Thundercok/archetype-symbolic-reasoning}
}`
  },
  {
    slug: "rat",
    index: "07",
    title: "RAT — Recursive Agentic Tasking",
    subtitle: "Rule-based lane routing with a shadow-mode Thompson-sampling bandit, and git worktree races",
    category: "systems",
    status: "In Progress",
    year: "2026",
    schematic: "rat",
    site: "",
    repo: "https://github.com/Thundercok/recursive-agentic-tasking-harness",
    noteSlug: "rat-bandit-routing-and-git-worktrees",
    tags: ["systems", "building", "local-lm"],
    stack: ["Python", "TypeScript", "Git Worktrees", "Thompson sampling"],
    monitorMeta: "python · git worktrees · thompson sampling",
    metric: "thompson-sampling bandit (shadow) · worktree races",
    monitorDesc: "Local harness that routes prompts to agent CLIs and races patches in throwaway git worktrees.",
    quip: "making tiny agents race in git worktrees for survival",
    ctaLabel: "open repo ↗",
    summary:
      "Local-first harness that routes prompts to agent CLIs (Claude Code, Antigravity, Ollama) by rules, with a Thompson-sampling bandit learning in shadow mode; one-shot runs and races work in throwaway git worktrees.",
    problem:
      "Single-shot coding agents waste frontier tokens on routine edits and pollute the working tree when speculative patches fail.",
    decisions: [
      "Route by rules (lane order, quota, health) while a Thompson-sampling bandit learns per-tier success and token cost in shadow mode; it takes over routing only when switched to learned mode.",
      "Isolate competing candidate patches inside temporary git worktrees so parallel attempts never corrupt the developer's main checkout.",
      "Pick the race winner with a rule-based verifier that checks each agent's claims against its raw logs and git diff; a project check (/check) gates shell turns."
    ],
    implementation:
      "CLI orchestrator spawning isolated git worktree sandboxes, recording bandit outcomes, and cleaning up losing branches automatically after verification.",
    results:
      "Active engineering build; benchmarks pending completion of the full local evaluation harness (no fabricated numbers reported).",
    bibtex: null
  },
  {
    slug: "aio-cli",
    index: "08",
    title: "Discreet Messenger",
    subtitle: "Local-first Messenger client: Rust TUI, guarded local web UI, spreadsheet disguise",
    category: "systems",
    status: "In Progress",
    year: "2026",
    schematic: "tui",
    site: "",
    repo: "https://github.com/Thundercok/discrete-messenger",
    noteSlug: "aio-cli-rust-ratatui-json-lines",
    tags: ["systems", "building", "rust", "tui"],
    stack: ["Rust", "ratatui", "JSON-Lines IPC"],
    monitorMeta: "rust · ratatui · json-lines",
    metric: "1 messenger · rust · local-only bridge",
    monitorDesc: "Facebook Messenger in a Rust TUI or a 127.0.0.1 web UI that hides behind a spreadsheet.",
    quip: "evicting three electron apps from ram in one go",
    ctaLabel: "open repo ↗",
    summary:
      "Messenger client whose connector runs as a separate AGPL process over JSON-lines; encrypted chats via its own Signal-protocol device (implemented and unit-tested, not yet verified end to end on a real account).",
    problem:
      "Running three separate Electron desktop messaging apps consumes gigabytes of RAM and fractures keyboard-centric terminal workflows.",
    decisions: [
      "Decouple platform-specific bridge connectors from the Rust UI using newline-delimited JSON (JSON-lines) over stdio/local pipes so a failing bridge never crashes the TUI.",
      "Build the interface in Rust with ratatui for low-latency rendering and minimal memory footprint.",
      "Keep all message state and credentials strictly local with zero cloud relay."
    ],
    implementation:
      "Event-driven Rust ratatui layout with thread list, message pane, vim-style navigation, and pluggable connector processes emitting typed JSON-lines events.",
    results:
      "Plain group chats run on a real account; encrypted chats are implemented and unit-tested, with real-account verification in progress. Successor of AIO Messenger CLI.",
    bibtex: null
  },
  {
    slug: "doc-intake",
    index: "09",
    title: "Verified Document Intake",
    subtitle: "Deterministic verifiers for Vietnamese administrative fields with abstain gates",
    category: "research",
    status: "Frozen",
    year: "2026",
    schematic: "intake",
    site: "",
    repo: "https://github.com/Thundercok/verified-document-intake",
    noteSlug: "verified-document-intake-abstain-gates",
    tags: ["research", "verification", "symbolic"],
    stack: ["TypeScript", "Python", "Deterministic Checksums", "Abstain Gates"],
    monitorMeta: "typescript · checksums · abstain gates",
    metric: "cccd / mst mod-11 · explicit abstain gates",
    monitorDesc: "Deterministic CCCD, MST mod-11, and Vietnamese amount-in-words verifiers.",
    quip: "teaching ocr pipelines when to politely say i dunno",
    ctaLabel: "open repo ↗",
    summary:
      "Explicit accept/abstain field verifiers for Vietnamese CCCD, MST tax codes (weighted mod-11 checksum), and amount-in-words consistency.",
    problem:
      "OCR and VLM document extraction pipelines fail silently on single-digit ID typos or mismatched currency text, creating costly downstream administrative errors.",
    decisions: [
      "Separate probabilistic extraction from deterministic mathematical validation so invalid fields trigger explicit abstention instead of silent acceptance.",
      "Encode official structural rules: CCCD province/century/gender/year prefixes, MST weighted mod-11 check digits, and Vietnamese numerical-to-words equivalence.",
      "Freeze scope around verifiable invariants rather than chasing heuristic OCR patching."
    ],
    implementation:
      "Rule-based TypeScript validator suite (Python audit scripts) returning structured Accept / Abstain verdicts with exact invariant failure reasons for human-in-the-loop review.",
    results:
      "Frozen reference verifier for CCCD, MST and Vietnamese amount-in-words fields. The pre-registered real-scan audit certified 3 of 12 batches against the portal listing (7 of 12 after adjudication against the page, done by agents, not a person), short of the certification threshold.",
    bibtex: null
  },
  {
    slug: "local-lm-maker",
    index: "10",
    title: "local-lm-maker",
    subtitle: "An easy way for anyone to make a small, private language model that runs on their own machine",
    category: "research",
    status: "In progress",
    year: "2026",
    schematic: "maker",
    site: "",
    repo: "https://github.com/Thundercok/local-lm-maker",
    noteSlug: null,
    tags: ["research", "ml", "local-lm"],
    stack: ["Python", "PyTorch", "MLX", "LoRA", "Qwen3-8B"],
    monitorMeta: "python · pytorch · mlx",
    metric: "78–90% over 3 seeds · 386 human-written requests",
    monitorDesc: "Make a small, private model for one narrow job, with a local teacher and a test frozen before training.",
    quip: "homemade language models, no cloud in the recipe",
    ctaLabel: "open repo ↗",
    summary:
      "A method for making a small language model for one narrow job on your own computer: a larger local model writes the training examples, and a frozen test says whether the result is worth using.",
    problem:
      "A company or a person who cannot send data to a cloud model has no simple way to get a small model for their own task, or to know whether it works on real requests rather than on synthetic ones.",
    decisions: [
      "Freeze the test and write down the pass and stop rules before any scoring, then score each model once.",
      "Use a local teacher (Qwen3-8B on MLX) for training data, so nothing leaves the machine.",
      "Compare a 0.5B open model fine-tuned with LoRA against tiny models trained from scratch on the same rows, and publish the runs that failed."
    ],
    implementation:
      "One Python script per experiment stage: teacher labelling, LoRA fine-tuning of Qwen2.5-0.5B on an M1 with 16 GB, a from-scratch student of about 2.5M parameters that trains on a CPU, and exact McNemar tests. One command per step is not built yet.",
    results:
      "Mixed on requests written by people. On 386 CLINC150 requests, the fine-tuned model scored 90.2%, 84.7% and 78.2% for three seeds against 74.6% for the from-scratch ensemble; the weakest seed is not significantly better. On 400 MASSIVE requests, teacher data made the from-scratch model worse (47.75% against 58.0%). Labels come from rules, and tool arguments are not scored.",
    bibtex: null
  }
];

module.exports = { PROJECTS };
