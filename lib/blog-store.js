const fs = require('fs');
const path = require('path');

const VALID_CATEGORIES = ['reasoning', 'optimization', 'systems', 'notes'];

const SEED_POSTS = [
  {
    slug: 'agent-p-describe-to-flip-smollm2-in-browser',
    title: 'Describe to Flip: running SmolLM2-135M + MiniLM-L6 inside a static PDF reader',
    category: 'systems',
    date: '2026-12-17',
    readMinutes: 6,
    featured: true,
    builtin: true,
    summary:
      'Rebuilding Agent-P to test how far I can shrink a language model inside a zero-backend browser PDF workbench — 80ms semantic page flips, Int8 vector caching, and live local summaries.',
    body: `Most "chat with your PDF" tools upload a 900-page textbook to a remote server, burn API tokens on every scroll, and still lose your place in the book. In the latest overhaul of **agent-p**, I asked a narrower, more stubborn question: *how small can a local language model get and still feel genuinely useful inside a static browser tab?*

The result is **PDF Reader — Describe to Flip**, deployed statically on GitHub Pages with zero backend, zero API keys, and zero cloud inference.

## Two tiny models, one tight reading loop

Instead of stuffing an entire textbook into a massive context window, the reader pairs fast client-side retrieval with a 135M-parameter generator right in browser memory:

- **\`MiniLM-L6\` + compact Int8 neural vectors:** embeds opened PDFs locally and caches quantized vectors alongside the last-read page, zoom level, and pinned bookmarks in IndexedDB.
- **~80ms Describe-to-Flip (\`⌘K\` or \`/\`):** type a vague description of a page, theorem, or diagram, jump straight to the matching page with highlighted anchor text, and stream a grounded summary from **\`SmolLM2-135M-Instruct\`** inside a floating Reader Lens.
- **Highlight-to-Ask & Jump-Back Memory:** select any term directly on PDF.js's native selectable text layer to **Explain** locally or jump to **Where is this defined?**, with a one-click **Back to p.X** breadcrumb so chasing a cross-reference never breaks your reading flow.

\`\`\`bash
# Running Agent-P locally (Node 22.18+ runs the TypeScript server directly without a build step)
bun install
npm run dev        # starts local dev server + optional PDF download proxy on :3000
npm test           # runs unit tests
\`\`\`

> When a 135M model runs on your own machine with zero data leaving the browser, latency stops feeling like a network round-trip and starts feeling like turning a physical page.

Shrinking the model forced better interface engineering: virtualized continuous scrolling for massive textbooks, grounded anchor highlights instead of vague chat bubbles, and honest offline caching that works identically on static GitHub Pages.`,
  },
  {
    slug: 'rat-recursive-agentic-tasking-bandit-worktrees',
    title: 'RAT: contextual bandit routing & parallel git worktree races across CLI agents',
    category: 'systems',
    date: '2026-12-16',
    readMinutes: 6,
    featured: false,
    builtin: true,
    summary:
      'Splitting RAT (Recursive Agentic Tasking) into its own agent harness: learned bandit lane routing, throwaway .rat_worktrees/ execution, deterministic verification, and /check auto-fix loops.',
    body: `When you have three or four different coding agent CLIs installed on one laptop — Claude Code, Antigravity lanes, Gemini CLI, and local Ollama models — picking which one to run for a prompt becomes annoying busywork, and letting an agent edit your live branch unchecked is asking for trouble.

I spun **RAT (Recursive Agentic Tasking)** out into its own standalone repository (\`recursive-agentic-tasking\`) around four strict verbs: **Route, Run, Verify, Track**.

## How the harness stays fast and safe

- **Bandit routing instead of hardcoded pipelines:** a learned contextual bandit chooses a lane per prompt across \`agy-claude\`, \`agy-gemini\`, \`agy-orch\`, \`agy-cheap\`, \`claude\`, and zero-quota local \`ollama\` (e.g. \`qwen3:4b-instruct\`), with manual overrides like \`--agent gemini\` when you want to pin a lane.
- **Isolated git worktrees (\`.rat_worktrees/\`):** \`rat run\` executes inside throwaway worktrees so your working tree never gets mangled mid-experiment. Multiple agents can race in parallel worktrees while a verifier picks the winning patch and prints exact apply/cleanup commands.
- **Check-and-retry shell loop:** inside the interactive \`rat\` terminal shell (or the React + Express Web Desk), setting \`/check <command>\` automatically runs your test suite after a turn and hands the agent one follow-up turn to fix any failure.
- **Recursive subtasks & shared telemetry:** a task can spawn sub-tasks while chats stay scoped per project and quota readings, run logs, and bandit stats live cleanly under \`~/.local/state/rat\`.

\`\`\`sh
rat -p myproject "add unit tests for the parser"
git diff | rat run "review this diff for subtle edge cases"
rat status     # shows detected CLIs and current bandit routing preferences
rat history    # recent runs and verifier verdicts
\`\`\`

> RAT does not bundle any model or agent — it treats existing CLIs as interchangeable workers behind isolated git worktrees and a deterministic verifier.

Separating the coding harness (\`recursive-agentic-tasking\`) from the browser document workbench (\`agent-p\`) immediately made both codebases cleaner, smaller, and easier to test.`,
  },
  {
    slug: 'tempotec-v1-pocket-linux-c-player',
    title: 'Turning a pocket DAP into a Linux lab & writing a C music player from scratch',
    category: 'systems',
    date: '2026-12-15',
    readMinutes: 7,
    featured: false,
    builtin: true,
    summary:
      'Backing up seven NAND partitions on a TempoTec Variations V1, writing a standalone C ALSA player (FLAC/MP3/WAV/AIFF), and engineering a fixed-point, zero-heap 5-band parametric EQ.',
    body: `The TempoTec Variations V1 is sold as a tiny pocket digital audio player, but underneath the casing it is a real Linux computer with a 240×320 touchscreen, physical buttons, microSD storage, Wi-Fi, Bluetooth, and a dual-CS43131 DAC stage. In **tempotec-v1-multitool**, I set out to understand the machine I already own instead of buying extra hardware.

Before changing a single binary on the player, I got root ADB access and backed up all **seven NAND partitions** off-device with hashes. Hardware hacking stops being fun the moment you soft-brick your own audio player without a clean recovery image.

## Replacing HiBy and Rockbox with plain C

The V1 now runs our own standalone music player written in C (\`/usr/data/player/bin/player\`), launched from a custom image (\`mod-player-exfat\`) with zero Rockbox code:

- **Read-only card discipline:** plays **FLAC, MP3, WAV, and AIFF** directly off 256 GB exFAT/FAT microSD cards (including files larger than 2 GiB) while writing all settings strictly to internal flash (\`/usr/data/player\`).
- **ALSA + hardware DAC path:** gapless playback, tag-indexed artist/album library with cached index, ReplayGain Track/Album/Off, and direct CS43131 DAC volume control.
- **240×320 Reload UI:** built around the physical keys so navigation works blind in a pocket.

## Writing a 5-band parametric EQ with no libm and no heap

My fixed-point EQ (\`src/eq.c\`) implements five configurable bands (Low shelf, Peak, High shelf across the 31 ISO third-octave frequencies from 20 Hz to 20 kHz, ±12 dB in 0.5 dB steps, Q from 0.3 to 6, plus 0 to -12 dB preamp) without calling \`libm\` or allocating on the heap during playback:

- **Fixed-point RBJ biquads:** samples run in Q8 \`int32\`, \`b0\` in Q28, the remaining four coefficients in Q30, using Direct Form I with second-order error feedback and 256-frame stack buffers.
- **Bit-exact bypass:** when the EQ is off — or every band and preamp sits at 0 dB — the DSP loop is skipped entirely so PCM samples pass untouched.
- **Verified before touching the device:** host tests check magnitude accuracy within **0.004 dB** at 44.1/48 kHz and within **0.75 LSB** of double-precision math, passing cleanly under ASan and UBSan, alongside a gold UI footer warning whenever boost exceeds 0 dB.

\`\`\`c
// Fixed-point DSP invariants enforced in player/src/eq.c:
// - 5 signed 32x32->64 multiplies per band per channel sample
// - 256-frame stack blocks (zero heap allocations on the audio path)
// - Filter state preserved across gapless track transitions, cleared on seek/rate change
\`\`\`

> Feature presence is not the same as proven audio quality.

You can actually play with the live RBJ cookbook biquad transfer function and Q28/Q30 coefficient readout right below in the **CS Black Magic Lab** section on this page.`,
  },
  {
    slug: 'sealed-gsm8k-and-trace-reliance',
    title: 'What happened when I opened the sealed GSM8K test set once',
    category: 'reasoning',
    date: '2026-12-12',
    readMinutes: 7,
    featured: false,
    builtin: true,
    summary:
      'Pre-registered counterfactual edits on Qwen3-8B in structured-multi-step-reasoning: why plain SFT makes models ignore their own steps, and why counterfactual SFT failed to replicate on GSM-Plus.',
    body: `When a language model writes out \`Step\` and \`Calc\` lines before giving a final answer, it is tempting to assume the answer depends on what it just wrote. In **structured-multi-step-reasoning**, I wanted to test that directly without hand-waving — and without peeking at the test set while tuning.

The intervention is deliberately simple: take a model's own trace, edit a single intermediate calculation, and let it continue. In one Los Angeles population problem from the data, changing \`6000000/2\` from \`3,000,000\` to \`3,000,005\` caused the model to quietly ignore the edited number, rewrite \`3,000,000\`, and land back on the old answer (\`reverted\` instead of \`follows\`).

## Pre-register first, run once

Every experiment in the repo has a plan committed to git under \`docs/*_prereg.md\` *before* execution, fixing the metrics, tests, and decision thresholds in advance. The official 1,319-question GSM8K test split stayed sealed throughout development and was downloaded and run exactly once between November 11 and 13, 2026, comparing three Qwen3-8B variants:

- **Base (\`base_prefill\`):** untouched Qwen3-8B prompted into \`Step\`/\`Calc\` format.
- **Plain:** LoRA SFT on standard solutions.
- **CF (counterfactual):** LoRA SFT on standard solutions plus traces where one step was edited and the continuation followed the edit.

## The numbers — including the ones that hurt

On the sealed GSM8K run (671 shared intervened questions), **CF followed the edited step 81.1% of the time vs. 76.3% for Plain** (\`p = 0.0018\`), supporting H1 on that split. But two uncomfortable findings showed up right beside it:

- Both fine-tuned adapters lost overall accuracy compared to Base (**88.5%** Base vs. **79.8%** CF and **78.8%** Plain).
- On the 441-question three-way exploratory overlap, Base actually led at **85.3%** step-following, ahead of CF (**82.1%**) and Plain (**78.5%**). Counterfactual training did not make Qwen3-8B more faithful than the base model — it just *lost less* than plain SFT.

> A result only starts earning trust when it survives a fresh split. On GSM-Plus, H2 replicated cleanly — Plain followed edits less than Base (142 vs. 159 out of 185, p = 0.0076) — while H1 vanished.

Across both GSM-Plus cohorts (500 questions at \`p = 0.69\` and the remaining 819 at \`p = 0.51\`), CF beat Plain by just +1.4 points with a 95% confidence interval of \`[-1.6, +4.5]\`. Meanwhile, checking Plain SFT across a dose-response sweep of 50, 200, 1,000, and 2,000 steps showed step-following drifting downward (\`84% -> 77% -> 73% -> 73% -> 71%\`), though neither pre-registered slope test crossed threshold.

\`\`\`bash
# Reproducing the evaluation & counterfactual intervention loop on Apple Silicon (16 GB)
python -m structured_llm.gsm8k
python -m structured_llm.counterfactual
structured_llm/train.sh adapters/first 200
python -m structured_llm.intervene --run audit/first --adapter adapters/first
\`\`\`

Keeping raw outputs under \`audit/\` — and even publishing \`CORRECTION.md\` when an earlier 300-question table turned out to have 100 training-set leaks — ended up being the most valuable part of the whole repo.`,
  },
  {
    slug: 'strict-wall-clock-rerun-vrptw-ddqn-alns',
    title: 'What a strict wall-clock rerun actually showed for my hybrid DDQN + ALNS VRPTW solver',
    category: 'optimization',
    date: '2026-12-09',
    readMinutes: 6,
    featured: false,
    builtin: true,
    summary:
      'Matching 10s, 60s, and 300s wall-clock cutoffs across 74 Solomon & Homberger VRPTW instances against ALNS-Base, PyVRP-ILS, and NeuroLKH — and why reporting null intervals matters.',
    body: `It is very easy to make a neural-hybrid combinatorial optimizer look impressive if you compare iteration counts instead of wall-clock seconds, or if you quietly tune budgets on the test set. When revising the manuscript for **vrptw-neural-hybrid-optimizer**, I forced every solver onto the exact same machine and the exact same wall-clock clock.

## Inside the tri-level hybrid architecture

The solver attacks hierarchical Vehicle Routing with Time Windows — strictly minimizing fleet size first, then total travel distance — across three coordinated layers:

- **Numba JIT O(1) feasibility kernels:** precomputed earliest arrival, latest arrival, and cumulative load let \`@njit(nogil=True, fastmath=True)\` check time-window insertion feasibility in constant time.
- **Dueling DDQN operator selection:** observes search telemetry and chooses destroy-repair operator pairs, paired with a frozen pretrained GNN edge guidance checkpoint.
- **HiGHS MILP set-partitioning:** hashes unique feasible routes into an elite pool and periodically recombines them under a tight per-query time limit.

## The November 2026 wall-clock verdict

Every solver ran on 74 instances (**56 Solomon-100, 12 Homberger-200, 6 Homberger-400**) across 5 seeds at 10 s, 60 s, and 300 s cutoffs, counting only runs certified feasible on the original instance before the buzzer. The learned controllers started from fresh random weights every run.

- **At 300 s:** against \`ALNS-Base\` (fleet score \`-0.027 [-0.065, 0.011]\`, 4W/352T/14L), \`PyVRP-ILS 0.14.1\` (\`+0.008 [-0.098, 0.117]\`, 37W/299T/34L), and \`NeuroLKH-adapted\` (\`-0.068 [-0.142, 0.033]\`, 16W/313T/41L), **every 98.33% interval contained zero**.
- **At 10 s:** our hybrid actually used *more* vehicles than PyVRP-ILS (\`-0.522\`) and NeuroLKH-adapted (\`-0.573\`), catching up only by 60 s.
- **Factorial ablation (18 instances, 300 s):** none of the eight primary factorial contrasts excluded zero at 99.38% confidence — meaning the ablation does not establish a benefit of the learned components at the 300 s budget.

> The clearest fleet-size gain came from a classical Guided Ejection Search phase (+0.062 [0.001, 0.123]), and even that had to be flagged honestly as non-independent because it was added after seeing initial test outputs.

\`\`\`python
# O(1) forward time-slack insertion feasibility check compiled via Numba
# e_tilde_u = max(e[u], E[i] + service[i] + travel[i, u])
# feasible  = (e_tilde_u <= l[u]) and (e_tilde_u + service[u] + travel[u, j] <= L[j])
\`\`\`

Publishing those intervals as-is instead of cherry-picking a single flattering budget taught me more about optimization research than any loss curve ever did: once your classical ALNS + JIT evaluator is fast enough, learned policies have to pay rent for every millisecond of inference overhead.`,
  },
  {
    slug: 'kubelka-munk-makeup-optics-in-browser',
    title: 'Kubelka–Munk lipstick physics in the browser (so I stop guessing makeup gifts)',
    category: 'systems',
    date: '2026-12-06',
    readMinutes: 5,
    featured: false,
    builtin: true,
    summary:
      'Building beauty-ai-consultant: 100% browser-static MediaPipe face landmarks, Planckian Grey-Edge white balance, CIELAB chromophore sampling, and finite-layer Kubelka–Munk virtual try-on.',
    body: `The repo description for **beauty-ai-consultant** says the quiet part out loud: *"built to take the guesswork out of buying makeup for my girlfriend."* Most online shade finders either upload your face to a mystery server or slap a flat alpha-blended CSS tint over a selfie and call it AI.

Blending lipstick over real lips with standard RGB alpha transparency looks plasticky because pigments are subtractive — light passes through a thin translucent film, reflects off the underlying lip chromophores, and scatters back out.

## An optical pipeline that never leaves the browser

I built the whole app in React 19, TypeScript, and Vite as an installable static PWA on GitHub Pages — **zero backend, zero login wall, and zero portraits ever uploaded**:

- **Face & lip geometry:** runs MediaPipe's 478-point Face Landmarker entirely in WebAssembly to sample clean skin and lip patches without hardcoding boxes.
- **Illumination normalization:** applies Planckian Grey-Edge estimation paired with **Bradford chromatic adaptation** to strip away warm bedroom bulbs or cool café lighting before measuring skin tone.
- **CIELAB & seasonal colorimetry:** extracts skin/lip CIELAB coordinates, estimates ITA° and a 12-season palette, and renders exportable face-zone guides in Vietnamese.
- **Finite-layer Kubelka–Munk try-on:** renders lipstick and blush over the user's actual measured lip reflectance, complete with before/after and 2-shade split sliders.

## Honest metrics & guest-first privacy

One design choice I cared a lot about was refusing to overclaim what color math can prove. Across the 465-product catalog, matches are ranked using **CIEDE2000 relative color similarity** — explicitly labeled as a relative perceptual distance, never a fake "94% cosmetic suitability score."

> Portraits are analyzed in memory and discarded; IndexedDB (beauty_ai_local_profile) only stores compact colorimetry summaries and saved palettes, with two-step "Clear all data" control.

Running serious vision and color science statically on-device forces clean boundaries: if there is no backend to leak user photos, privacy is an architectural fact rather than a promise in a footer.`,
  },
  {
    slug: 'kirkification-omdp-memetic-diffusion-drift',
    title: 'The Kirkification Effect: measuring memetic facial drift in latent diffusion models',
    category: 'reasoning',
    date: '2026-12-02',
    readMinutes: 5,
    featured: false,
    builtin: true,
    summary:
      'Designing controlled diffusion experiments and 468-landmark Quickhull geometry in kirkification-omdp to quantify whether meme-distorted faces paired with neutral captions shift generated proportions.',
    body: `Large image-caption datasets sweep up everything on the internet, including jokes that mutate human anatomy while keeping completely normal captions. In **kirkification-omdp**, I wanted to turn an absurd internet meme into a clean, falsifiable measurement problem.

I use **Organic Memetic Data Pollution (OMDP)** as a working label for a specific hypothesis: if images with "Kirkification"-style distortions — where internal facial features are contracted toward the center of the head while hair, jawline, and background stay untouched — enter a training mixture under neutral captions, do neutral prompts begin drifting toward shrunken facial proportions?

## Defining scale-invariant geometric metrology

Staring at generated grids is too subjective, so the pipeline pairs PyTorch/Diffusers fine-tuning with two explicit quantitative metrics:

- **Facial Proportion Ratio (FPR):** extracts 468 3D landmarks via Google MediaPipe Face Mesh, projects them to 2D, and divides the Quickhull convex-hull area of the **88 inner-facial landmarks** (eyes, eyebrows, nose, lips) by the convex-hull area of the **36 cranial/jawline landmarks**. Because it is a dimensionless area ratio, it stays invariant to global scale, camera distance, and head tilt.
- **Identity Leakage Score (ILS):** measures ArcFace embedding cosine similarity against the source biometric manifold to check whether benign prompts leak identity alongside geometry.

\`\`\`python
# Scale-invariant Facial Proportion Ratio (FPR) from MediaPipe 468-point Face Mesh
# FPR(x) = Area(ConvexHull(F_inner[88])) / Area(ConvexHull(F_head[36]))
# Computed via scipy.spatial.ConvexHull.volume in 2D
\`\`\`

> Controlled mixtures test whether a mechanism is measurable in principle; they do not prove how prevalent meme distortions are in real web-scale corpora.

Keeping that boundary sharp is half the discipline of exploratory ML safety work. Even when a research project starts from a meme, the pipeline, metrics, and filtering ablations should still hold up like real science.`,
  },
  {
    slug: 'iching-boolean-lattice-neuro-symbolic-mcp',
    title: 'Treating the I Ching as a 6-bit Boolean lattice for neuro-symbolic LLM grounding',
    category: 'reasoning',
    date: '2026-11-28',
    readMinutes: 5,
    featured: false,
    builtin: true,
    summary:
      'Inside archetype-symbolic-reasoning: encoding I Ching, Tarot, and Lenormand as deterministic Python kernels & MCP tools to measure State Accuracy, Constraint Violation Rate, and Citation Precision.',
    body: `Ask an ungrounded LLM to cast an I Ching (*Kinh Dịch*) hexagram, flip two changing lines, extract the nuclear hexagram (*Hỗ Quái*), and cite the canonical line judgment, and it will happily invent a hexagram that does not match its own binary lines. Classical symbolic traditions look poetic on the surface, but underneath they are strict finite-state machines.

In **archetype-symbolic-reasoning**, I formalized symbolic systems as a tuple \`(X, T, C, K)\`: a discrete state space, deterministic transition operators, hard structural invariants, and a mapping to verified primary-source passages.

## Deterministic kernels before prose

Rather than asking a model to do bit-level arithmetic in free-form text, the Python package implements pure deterministic engines — currently **I Ching** (6-bit Boolean lattice \`Z_2^6\`, 64 hexagrams, 384 lines, changing-line bit flips, nuclear hexagrams, and Five-Element *Ngũ Hành* / *Thế–Ứng* bindings) alongside **Tarot** and **Lenormand** spread cores — and exposes them over an **MCP server** so any external agent can call the oracle directly.

## Three quantitative axes for grounded vs. baseline LLMs

To measure whether deterministic tool grounding actually fixes reasoning errors, the evaluation suite tracks three separate failure modes:

- **State Accuracy:** exact combinatorial match between the predicted state (including derived transitions) and the deterministic oracle.
- **Constraint Violation Rate (CVR):** fraction of assertions that contradict hard structural invariants such as generation/overcoming element cycles or upright/reversed spread rules.
- **Canonical Citation Precision (CCP):** fraction of attributed classical passages that verifiably match the active state without hallucination or cross-hexagram conflation.

> Zi Wei Dou Shu (12-palace lunisolar star graphs) and Numerology are on the roadmap, not shipped — keeping planned phases separate from implemented kernels keeps benchmarks honest.

Try flipping bits and computing nuclear hexagrams live in the **I Ching Z₂⁶ Lattice** tab of the CS Black Magic Lab below.`,
  },
  {
    slug: 'verified-document-intake-abstention-gates',
    title: 'Deterministic abstention for Vietnamese administrative forms (VBCP-NumDate)',
    category: 'systems',
    date: '2026-11-19',
    readMinutes: 5,
    featured: false,
    builtin: true,
    summary:
      'Inside verified-document-intake: deterministic verifiers for CCCD IDs, MST tax codes, Vietnamese amount-in-words consistency, province-merger mappings, and explicit accept/abstain gates.',
    body: `Most OCR demos celebrate getting 95% of characters right on clean English invoices. On real Vietnamese administrative scans, a single misread digit inside a citizen ID or tax code — or a quiet mismatch between digits and written Vietnamese currency words — breaks downstream records completely.

In **verified-document-intake**, I built a local TypeScript/Express verification workbench around the **VBCP-NumDate** corpus so every extracted field passes through deterministic checks and an explicit accept-or-abstain gate before anyone trusts it.

## Four deterministic verifier groups behind \`POST /api/verify\`

Instead of asking a language model to "double check" noisy OCR text with more probabilities, the workbench isolates hard structural checks in pure TypeScript under \`src/lib/verify/\`:

- **\`cccd\`:** Vietnamese citizen identity number structural and consistency validation.
- **\`mst_amount\`:** tax-code checks paired with cross-verification between numeric totals and amounts spelled out in Vietnamese words.
- **\`date_address\`:** calendar validity plus post-reform Vietnamese **province-merger mappings** tracked in the research coverage tables.
- **\`pdf_text\`:** deterministic cleanup and text-layer availability inspection to separate clean native PDFs from degraded scans.

\`\`\`bash
# Running a deterministic PDF text-cleanup check against the local workbench API
curl -X POST http://127.0.0.1:3000/api/verify \\
  -H 'Content-Type: application/json' \\
  -d '{"kind":"pdf_text","payload":{"text":"Example copied PDF text"}}'
\`\`\`

> Research software, not a production document-processing service — keeping the scope explicit lets the risk/coverage audits and page-transcription OCR benchmarks speak for themselves.

Across both this workbench and my local tools, one design pattern keeps proving itself: let neural models propose candidates, let deterministic verifiers hold the gavel, and treat abstention as a first-class output.`,
  },
  {
    slug: 'direct-mode-terminal-chats-gestureflow-and-harnesses',
    title: 'Direct-mode Rust Messenger, air-scrolling hands, and 40 SWE-harness iterations',
    category: 'notes',
    date: '2026-11-15',
    readMinutes: 5,
    featured: false,
    builtin: true,
    summary:
      'Field notes across three side builds on my GitHub: ditching Matrix for a direct Rust Messenger connector in aio-messenger-cli, shipping GestureFlow, and archiving 40 Gemma 4 harness runs.',
    body: `Not every repository turns into a formal paper — some start because I am tired of Electron chat windows, want to wave my hand at macOS, or want to see how far a small model can get inside a tight harness.

## Dropping Matrix for a direct Rust Messenger connector

Earlier versions of **aio-messenger-cli** required running a local Matrix Synapse homeserver plus \`mautrix-meta\`. In the latest rewrite, I added **Direct Mode** (\`./aio-messenger --direct\`): a Rust connector pinned on Rust 1.100 speaking a clean local **JSON-lines protocol** directly to the \`ratatui\` TUI.

- **Manual Chrome sign-in, zero pasted cookies:** \`./aio-messenger --direct login\` opens real Chrome/Chromium to \`messenger.com\`, saves the session file (mode \`600\`) only after Messenger accepts it, and never asks for your password.
- **Built-in diagnostics:** \`./aio-messenger --direct doctor\` inspects toolchain, browser, session health, and logs in one command; \`./aio-messenger --direct Lan\` jumps straight into the first matching chat.

## Shipping — and honestly scoping — GestureFlow

In **multimodal-intent-inference**, I built **GestureFlow**, a native Swift / macOS 14+ controller using Apple Vision's 21-point hand pose and face-proximity landmarks (Air Scroll with momentum & brake, Desktop Spaces swipes, two-hand Spatial Zoom, Air Cursor pinch-to-click, and Spatial App Switcher).

> Status: finished, no longer actively developed. The app and tools work and are tested in simulation; accuracy with real people was never measured.

## 40 iterations in wip-agent-harness & early music-mcp

Finally, **wip-agent-harness** preserves an archived series of **40 SWE-harness iterations (\`v1 -> v40\`)** testing Gemma 4 E4B on Kaggle L4 GPUs, a paused research brief for Kaggle's Generalist Gaming Agent competition, and a frozen harness for Google Research's Physical Engineering's Last Exam benchmark — while **music-mcp** lays out the honest early scaffold for future local music-information-retrieval MCP tools.`,
  },
];

function slugifyTitle(title) {
  const base = String(title || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || `post-${Date.now()}`;
}

function estimateReadMinutes(body) {
  const words = String(body || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.min(45, Math.round(words / 180) || 1));
}

function normalizePostInput(input) {
  if (!input || typeof input !== 'object') {
    return { error: 'Invalid post payload.' };
  }
  const title = String(input.title || '').trim();
  const body = String(input.body || '').trim();
  const rawCategory = String(input.category || 'notes').trim().toLowerCase();
  const category = VALID_CATEGORIES.includes(rawCategory) ? rawCategory : 'notes';

  if (title.length < 3 || title.length > 140) {
    return { error: 'Title must be between 3 and 140 characters.' };
  }
  if (body.length < 15 || body.length > 24000) {
    return { error: 'Post body must be between 15 and 24,000 characters.' };
  }

  let summary = String(input.summary || '').trim();
  if (!summary) {
    const firstPara =
      body
        .split(/\n\s*\n/)
        .map((p) => p.replace(/^[#>*\-\s]+/, '').trim())
        .find(Boolean) || body;
    summary = firstPara.length > 175 ? `${firstPara.slice(0, 172).trim()}…` : firstPara;
  } else if (summary.length > 280) {
    summary = `${summary.slice(0, 277).trim()}…`;
  }

  const today = new Date().toISOString().slice(0, 10);
  const dateRaw = String(input.date || today).trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : today;

  return {
    post: {
      slug: slugifyTitle(title),
      title,
      category,
      date,
      readMinutes: estimateReadMinutes(body),
      featured: false,
      builtin: false,
      summary,
      body,
    },
  };
}

function createBlogStore(dataFilePath) {
  const filePath = dataFilePath || path.join(__dirname, '..', 'data', 'posts.json');

  function ensureLoaded() {
    let customPosts = [];
    let needsSync = true;
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          customPosts = parsed.filter((p) => p && !p.builtin);
          const storedBuiltins = parsed.filter((p) => p && p.builtin);
          const sameBuiltins =
            storedBuiltins.length === SEED_POSTS.length &&
            SEED_POSTS.every(
              (seed, idx) =>
                storedBuiltins[idx] &&
                storedBuiltins[idx].slug === seed.slug &&
                storedBuiltins[idx].body === seed.body &&
                storedBuiltins[idx].title === seed.title
            );
          needsSync = !sameBuiltins;
        }
      }
    } catch {
      customPosts = [];
      needsSync = true;
    }

    const seedSlugs = new Set(SEED_POSTS.map((p) => p.slug));
    const safeCustom = customPosts.filter((p) => p && !seedSlugs.has(p.slug));
    const merged = [...safeCustom, ...SEED_POSTS.map((p) => ({ ...p }))];
    if (needsSync) {
      saveAll(merged);
    }
    return merged;
  }

  function saveAll(posts) {
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(posts, null, 2), 'utf8');
    } catch {
      // Ignore write failures in read-only environments; in-memory state still works
    }
  }

  let postsCache = ensureLoaded();

  function listPosts() {
    return postsCache
      .slice()
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }

  function addPost(input) {
    const validated = normalizePostInput(input);
    if (validated.error) {
      return { error: validated.error };
    }
    const baseSlug = validated.post.slug;
    let uniqueSlug = baseSlug;
    let suffix = 2;
    while (postsCache.some((p) => p.slug === uniqueSlug)) {
      uniqueSlug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
    const created = { ...validated.post, slug: uniqueSlug };
    postsCache = [created, ...postsCache];
    saveAll(postsCache);
    return { post: created };
  }

  function deletePost(slug) {
    const idx = postsCache.findIndex((p) => p.slug === slug);
    if (idx === -1) {
      return { error: 'Post not found.', status: 404 };
    }
    if (postsCache[idx].builtin) {
      return { error: 'Built-in archive posts cannot be deleted.', status: 403 };
    }
    const [removed] = postsCache.splice(idx, 1);
    saveAll(postsCache);
    return { removed };
  }

  return {
    listPosts,
    addPost,
    deletePost,
  };
}

module.exports = {
  VALID_CATEGORIES,
  SEED_POSTS,
  slugifyTitle,
  estimateReadMinutes,
  normalizePostInput,
  createBlogStore,
};
