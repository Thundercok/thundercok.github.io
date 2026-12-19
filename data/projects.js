/* Declarative project catalog: single source of truth for SSR dossiers,
   Studio Room & Desk artifacts, and the lazy local Int8 search index.
   Every metric and fact is grounded strictly in the existing repositories and notes. */

const PROJECTS = [
  {
    slug: "vrptw",
    index: "01",
    title: "VRPTW Hybrid Optimizer",
    subtitle: "Tri-level Dueling DDQN, ALNS, and HiGHS solver under equal wall-clock time",
    category: "research",
    status: "Archived · manuscript in review",
    year: "2026",
    featuredOnDesk: true,
    artifactName: "Pinned Route Map",
    artifactLocation: "Wallboard · Left",
    artifactKind: "map",
    plateLabel: "FIG. 02 — FORWARD TIME-SLACK MAP",
    schematic: "vrptw",
    demo: "vrptw",
    demoLabel: "Run Ruin & Recreate Solver",
    site: "https://vrptw-research-optimization.vercel.app",
    repo: "https://github.com/Thundercok/vrptw-neural-hybrid-optimizer",
    noteSlug: "equal-wall-clock-vrptw",
    tags: ["live", "research", "optimization"],
    stack: ["Python", "Numba JIT", "PyTorch", "HiGHS MILP", "TypeScript"],
    monitorMeta: "python · numba · highs milp",
    monitorDesc: "Dueling DDQN, Numba ALNS, and HiGHS solver evaluated under equal wall-clock time.",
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
    index: "02",
    title: "TempoTec V1 Player & Firmware",
    subtitle: "Standalone C audio player with Q28/Q30 fixed-point 5-band EQ",
    category: "systems",
    status: "Prototype",
    year: "2026",
    featuredOnDesk: true,
    artifactName: "Pocket Audio Player",
    artifactLocation: "Desk · Center-Left",
    artifactKind: "dap",
    plateLabel: "FIG. 03 — Q28/Q30 BIQUAD BENCH",
    schematic: "eq",
    demo: "eq",
    demoLabel: "Run 5-Band Fixed-Point EQ",
    site: "",
    repo: "https://github.com/Thundercok/tempotec-v1-multitool",
    noteSlug: "fixed-point-eq-without-an-fpu",
    tags: ["systems", "dsp", "embedded"],
    stack: ["C", "Fixed-Point DSP", "ALSA", "Linux Embedded"],
    monitorMeta: "c · fixed-point dsp · alsa",
    monitorDesc: "Standalone C audio player with Q28/Q30 5-band parametric EQ and zero FPU dependency.",
    summary:
      "Root firmware tooling and standalone C music player for the TempoTec V1 DAP using integer RBJ biquad filters with zero FPU dependency.",
    problem:
      "Running a 5-band parametric equalizer in real time on a pocket audio player without a hardware FPU risks software-float dropouts or int32 accumulator overflow at +12 dB shelf boosts.",
    decisions: [
      "Store forward gain b0 in Q28 (headroom up to ±8.0) and normalized taps b1/b0, b2/b0, -a1, -a2 in Q30 (strictly inside [-2, 2)) to prevent int32 overflow while maximizing precision.",
      "Bypass any band at 0 dB completely before entering the Direct Form I loop so flat playback stays bit-exact.",
      "Apply automatic preamp attenuation equal to the peak positive band boost to prevent digital clipping."
    ],
    implementation:
      "Zero-heap C audio loop using 64-bit intermediate products shifted back to 32-bit state registers, precomputed RBJ biquad design tables, and custom root firmware packaging tools.",
    results:
      "Bit-exact 0 dB passthrough, deterministic fixed-point execution with zero dynamic allocations in the audio thread, and real-time 48 kHz filtering verified against floating-point IIR reference curves.",
    bibtex: null
  },
  {
    slug: "reasoning",
    index: "03",
    title: "Reasoning Trace Interventions",
    subtitle: "Pre-registered counterfactual edits on Qwen3-8B traces (EACL 2027 SRW)",
    category: "research",
    status: "Frozen · EACL 2027 SRW / KBS submitted",
    year: "2026",
    featuredOnDesk: true,
    artifactName: "Annotated Trace Sheet",
    artifactLocation: "Wallboard · Center",
    artifactKind: "trace",
    plateLabel: "FIG. 04 — COUNTERFACTUAL TRACE LOG",
    schematic: "reasoning",
    demo: "reasoning",
    demoLabel: "Run Counterfactual Trace Lab",
    site: "",
    repo: "https://github.com/Thundercok/structured-multi-step-reasoning",
    weights: "https://huggingface.co/thundercockk/qwen3-8b-trace-dose-lora",
    noteSlug: "sealed-gsm8k-counterfactual-traces",
    tags: ["research", "ml"],
    stack: ["Python", "PyTorch", "LoRA", "Qwen3-8B", "GSM8K / GSM-Plus"],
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
    bibtex: `@inproceedings{huynh2027counterfactual,
  title     = {Pre-Registered Counterfactual Step Interventions on Qwen3-8B Reasoning Traces},
  author    = {Huynh, Huy},
  booktitle = {Proceedings of the EACL 2027 Student Research Workshop},
  year      = {2027},
  url       = {https://github.com/Thundercok/structured-multi-step-reasoning}
}`
  },
  {
    slug: "glowup",
    index: "04",
    title: "GlowUp Optical Try-On",
    subtitle: "In-browser Kubelka-Munk lipstick physics and CIEDE2000 shade matching",
    category: "experiments",
    status: "Live",
    year: "2026",
    featuredOnDesk: true,
    artifactName: "Optical Prism & Swatch",
    artifactLocation: "Desk · Center-Right",
    artifactKind: "prism",
    plateLabel: "FIG. 05 — KUBELKA-MUNK OPTICS PLATE",
    schematic: "optics",
    demo: "",
    demoLabel: "",
    site: "https://thundercok.github.io/beauty-ai-consultant/",
    repo: "https://github.com/Thundercok/beauty-ai-consultant",
    noteSlug: "kubelka-munk-lipstick-in-a-pwa",
    tags: ["live", "optics", "browser"],
    stack: ["TypeScript", "MediaPipe WASM", "Canvas 2D", "Kubelka-Munk", "CIELAB"],
    monitorMeta: "typescript · mediapipe · cielab",
    monitorDesc: "Client-side Kubelka-Munk lipstick physics and CIEDE2000 shade matching PWA.",
    summary:
      "Privacy-preserving cosmetic try-on PWA replacing flat RGB alpha tinting with Bradford chromatic adaptation, finite-layer Kubelka-Munk scattering, and CIEDE2000 ranking.",
    problem:
      "Standard RGB alpha blending over selfies looks chalky and artificial because translucent cosmetic pigments absorb and scatter light subtractively over underlying lip tone under varied ambient lighting.",
    decisions: [
      "Normalize scene white balance first using Planckian Grey-Edge estimation and Bradford chromatic adaptation before sampling skin and lip CIELAB patches.",
      "Model finite-layer pigment reflectance via Kubelka-Munk absorption (K) and scattering (S) terms rather than additive alpha overlays.",
      "Run MediaPipe 478-point Face Landmarker entirely in WebAssembly so zero user photos ever leave the browser."
    ],
    implementation:
      "Static PWA extracting lip masks from 478 facial landmarks, compositing finite-layer K/S reflectance per pixel, and ranking 465 catalog shades by CIEDE2000 perceptual distance.",
    results:
      "100% client-side execution with zero photo uploads, ranking 465 cosmetic shades perceptually in real time inside a static web bundle.",
    bibtex: null
  },
  {
    slug: "archetype",
    index: "05",
    title: "Archetype Symbolic Kernels",
    subtitle: "Deterministic Python kernels and MCP oracle for I Ching (Z₂⁶) and Tarot",
    category: "research",
    status: "Research",
    year: "2026",
    featuredOnDesk: true,
    artifactName: "Z₂⁶ Lattice Tablet",
    artifactLocation: "Wallboard · Right",
    artifactKind: "lattice",
    plateLabel: "FIG. 06 — Z₂⁶ BOOLEAN HYPERCUBE",
    schematic: "iching",
    demo: "iching",
    demoLabel: "Run Z₂⁶ Lattice Explorer",
    site: "",
    repo: "https://github.com/Thundercok/archetype-symbolic-reasoning",
    noteSlug: "i-ching-z2-6-lattice-and-verified-intake",
    tags: ["research", "symbolic", "mcp"],
    stack: ["Python", "MCP Server", "Bitwise Algebra"],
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
    index: "06",
    title: "RAT — Recursive Agentic Tasking",
    subtitle: "Recursive agent harness with learned routing, context control, and token-diet tooling",
    category: "systems",
    status: "In Progress",
    year: "2026",
    featuredOnDesk: false,
    artifactName: "",
    artifactLocation: "",
    artifactKind: "",
    plateLabel: "",
    schematic: "rat",
    demo: "",
    demoLabel: "",
    site: "",
    repo: "https://github.com/Thundercok/recursive-agentic-tasking-harness",
    noteSlug: "rat-bandit-routing-and-git-worktrees",
    tags: ["systems", "building", "recursive", "token-efficiency"],
    stack: ["Python", "Agent CLIs", "Thompson-sampling bandit", "Git Worktrees"],
    summary:
      "Local-first coding-agent harness with recursive task decomposition, agent-CLI routing, isolated worktrees, verification, token-diet tools, and cache-aware context lifecycle control.",
    problem:
      "Long coding-agent sessions spend tokens repeatedly carrying context, exploring repositories through verbose shell output, and escalating routine work to expensive lanes.",
    decisions: [
      "Use a tier-aware routing policy with a contextual bandit; shadow mode is the default, while learned routing is opt-in after a warm-up period.",
      "Choose whether to keep, reset, surgically trim, or isolate a conversation using cache warmth, estimated keep-versus-reset cost, and chat health.",
      "Reduce prompt overhead with deduplication, multilingual slicing, repository radar, log compression, and local intercepts; use bounded recursive task splitting for decomposable work."
    ],
    implementation:
      "Python terminal shell and React/Express Web Desk over agent-CLI adapters, with a bounded recursive solver, per-call run ledger, token-diet pipeline, context controller, quota-aware routing, and Git worktree isolation for rat run and races.",
    results:
      "The resource-policy benchmark used stubbed routes; provider token/cost savings and routine-task answer quality have not been measured in live comparative runs. Nested recursive-split tests exist, but the real task-tree evaluation has not yet been rerun.",
    bibtex: null
  },
  {
    slug: "aio-cli",
    index: "07",
    title: "AIO Messenger CLI",
    subtitle: "Keyboard-driven Rust terminal client focused on Facebook Messenger",
    category: "systems",
    status: "In Progress",
    year: "2026",
    featuredOnDesk: false,
    artifactName: "",
    artifactLocation: "",
    artifactKind: "",
    plateLabel: "",
    schematic: "tui",
    demo: "",
    demoLabel: "",
    site: "",
    repo: "https://github.com/Thundercok/aio-messenger-cli",
    noteSlug: "aio-cli-rust-ratatui-json-lines",
    tags: ["systems", "building", "rust", "tui"],
    stack: ["Rust", "ratatui", "JSON-Lines IPC"],
    summary:
      "Keyboard-driven terminal client for Facebook Messenger, with a separate direct connector that does not depend on Matrix and a retained legacy Matrix path.",
    problem:
      "Messenger users who prefer keyboard-driven workflows need a focused terminal client without running a full desktop chat application.",
    decisions: [
      "Keep the Rust terminal interface separate from the Messenger connector through a local JSON-lines protocol.",
      "Use manual browser sign-in and save the accepted session locally; never ask users to paste passwords or cookies.",
      "Keep direct Messenger mode independent of Matrix while retaining the older Matrix route separately."
    ],
    implementation:
      "Ratatui terminal UI with thread and message panes, keyboard navigation, Messenger login through Chrome, and a separate local JSON-lines connector for direct mode.",
    results:
      "The README documents the current direct Messenger workflow and its commands. Some account-dependent actions are explicitly marked as not yet tested on a real account; no Zalo or iMessage connector coverage is claimed.",
    bibtex: null
  },
  {
    slug: "doc-intake",
    index: "08",
    title: "Verified Document Intake",
    subtitle: "Local workbench for selective verification of Vietnamese administrative-document fields",
    category: "research",
    status: "Research frozen · workbench retained",
    year: "2026",
    featuredOnDesk: false,
    artifactName: "",
    artifactLocation: "",
    artifactKind: "",
    plateLabel: "",
    schematic: "intake",
    demo: "",
    demoLabel: "",
    site: "",
    repo: "https://github.com/Thundercok/verified-document-intake",
    noteSlug: "i-ching-z2-6-lattice-and-verified-intake",
    tags: ["research", "verification", "symbolic"],
    stack: ["TypeScript", "React", "Deterministic Verifiers", "Audit Data"],
    summary:
      "Local research workbench combining deterministic TypeScript field checks, corpus exploration, OCR audits, and explicit match, mismatch, or undetermined outcomes.",
    problem:
      "Plausible-looking OCR or extracted values can still be wrong; weak evidence must not be silently accepted as verified.",
    decisions: [
      "Return undetermined when evidence is missing and distinguish it from a present but invalid value.",
      "Keep deterministic field validation separate from probabilistic OCR and extraction.",
      "Preserve failed audits, coverage gaps, and certification shortfalls instead of presenting the workbench as production-ready."
    ],
    implementation:
      "React workbench and local API for CCCD, tax-code, amount, date/address, and copied-PDF-text checks, with corpus records and OCR/gate audit views.",
    results:
      "The latest recorded real-scan batch did not meet its pre-registered certification threshold: 382 accepts with one wrong accept, below the required 388 accepts. The repository explicitly disclaims production and legal certification.",
    bibtex: null
  }
  {
    slug: "agent-p",
    index: "09",
    title: "Agent-P",
    subtitle: "Completed browser-first PDF reader with local hybrid retrieval",
    category: "experiments",
    status: "Completed · v1.0.0",
    year: "2026",
    featuredOnDesk: false,
    artifactName: "Local Retrieval Demo",
    artifactLocation: "Portfolio · Interactive demo",
    artifactKind: "demo",
    plateLabel: "FIG. 09 — LOCAL RETRIEVAL DEMO",
    schematic: "int8",
    demo: "agentp",
    demoLabel: "Run the local Describe-to-Flip demo",
    site: "",
    repo: "https://github.com/Thundercok/agent-p",
    noteSlug: "describe-to-flip-tiny-lm-in-a-browser",
    tags: ["experiments", "browser", "local-retrieval", "completed"],
    stack: ["TypeScript", "PDF.js", "IndexedDB", "potion-base-2M", "Tesseract.js", "SmolLM2-135M"],
    monitorMeta: "typescript · pdf.js · local retrieval",
    monitorDesc: "Completed browser-first PDF reader with local lexical and semantic retrieval.",
    summary:
      "Completed browser-first PDF reader combining local lexical search with a compact potion-base-2M semantic index, page-grounded explanations, on-demand OCR, and optional in-browser generation.",
    problem:
      "Find concepts and passages inside long PDFs without uploading private documents or requiring a cloud inference service for normal reading and retrieval.",
    decisions: [
      "Keep document reading and retrieval local, with lexical and semantic signals used together rather than depending on a remote search API.",
      "Persist document and retrieval data in IndexedDB so the reading workflow can resume in the browser.",
      "Make generative assistance an explicit optional action; use on-demand OCR only when a page lacks sufficient selectable text."
    ],
    implementation:
      "PDF.js reader with local lexical and potion-base-2M semantic retrieval, IndexedDB persistence, page-grounded Highlight-to-Ask explanations, Tesseract.js OCR fallback, and optional SmolLM2-135M generation.",
    results:
      "The reproducible retrieval suite covers 12 open-access PDFs (556 pages) and 144 verified questions. The full hybrid pipeline does not consistently outperform the lexical-only configuration; no general retrieval-accuracy or latency advantage is claimed.",
    bibtex: null
  },

];

const DESK_ARTIFACTS = PROJECTS.filter((p) => p.featuredOnDesk);

module.exports = { PROJECTS, DESK_ARTIFACTS };
