/* Handcrafted architectural line-art SVG schematics for each engineering dossier.
   Zero AI-generated imagery; pure deterministic vector geometry using currentColor
   and CSS custom properties so they respond cleanly to light/dark themes. */

function renderSchematic(kind, title) {
  const label = String(title || kind || "technical schematic").replace(/"/g, "&quot;");
  const wrap = (inner, fig) =>
    `<svg class="schematic" viewBox="0 0 320 156" role="img" aria-label="${label} technical schematic" xmlns="http://www.w3.org/2000/svg">
      <rect x="0.5" y="0.5" width="319" height="155" fill="none" stroke="currentColor" stroke-opacity="0.16" />
      <g stroke="currentColor" stroke-opacity="0.07" stroke-width="0.75">
        <line x1="0" y1="39" x2="320" y2="39" /><line x1="0" y1="78" x2="320" y2="78" /><line x1="0" y1="117" x2="320" y2="117" />
        <line x1="80" y1="0" x2="80" y2="156" /><line x1="160" y1="0" x2="160" y2="156" /><line x1="240" y1="0" x2="240" y2="156" />
      </g>
      ${inner}
      <text x="10" y="146" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="currentColor" fill-opacity="0.52" letter-spacing="0.06em">${fig}</text>
    </svg>`;

  switch (kind) {
    case "int8":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.1">
          <rect x="20" y="24" width="76" height="44" stroke-opacity="0.45" />
          <line x1="32" y1="36" x2="84" y2="36" stroke-opacity="0.3" />
          <line x1="32" y1="46" x2="78" y2="46" stroke-opacity="0.3" />
          <line x1="32" y1="56" x2="86" y2="56" stroke="var(--accent)" stroke-width="1.6" />
          <text x="20" y="18" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.65" stroke="none">FP32 SPAN</text>
          <path d="M102 46 L132 46" stroke="var(--accent)" marker-end="none" />
          <polygon points="132,43 138,46 132,49" fill="var(--accent)" stroke="none" />
          <g transform="translate(144,24)">
            <rect x="0" y="0" width="74" height="44" stroke-opacity="0.6" />
            <rect x="6" y="8" width="12" height="10" fill="var(--accent)" fill-opacity="0.22" stroke="var(--accent)" />
            <rect x="22" y="8" width="12" height="10" fill="none" stroke-opacity="0.35" />
            <rect x="38" y="8" width="12" height="10" fill="var(--accent)" fill-opacity="0.48" stroke="var(--accent)" />
            <rect x="54" y="8" width="12" height="10" fill="none" stroke-opacity="0.35" />
            <rect x="6" y="24" width="12" height="10" fill="none" stroke-opacity="0.35" />
            <rect x="22" y="24" width="12" height="10" fill="var(--accent)" fill-opacity="0.72" stroke="var(--accent)" />
            <rect x="38" y="24" width="12" height="10" fill="none" stroke-opacity="0.35" />
            <rect x="54" y="24" width="12" height="10" fill="var(--accent)" fill-opacity="0.32" stroke="var(--accent)" />
          </g>
          <text x="144" y="18" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.65" stroke="none">INT8 [-127,127]</text>
          <path d="M224 46 L252 46" stroke="var(--accent)" />
          <polygon points="252,43 258,46 252,49" fill="var(--accent)" stroke="none" />
          <circle cx="282" cy="46" r="18" stroke="var(--accent)" stroke-width="1.3" />
          <line x1="282" y1="46" x2="294" y2="34" stroke="var(--accent)" stroke-width="1.5" />
          <line x1="282" y1="46" x2="298" y2="49" stroke-opacity="0.5" />
          <text x="260" y="18" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.65" stroke="none">COS θ</text>
          <path d="M20 96 L300 96" stroke-dasharray="3 3" stroke-opacity="0.35" />
          <rect x="20" y="106" width="280" height="16" stroke-opacity="0.25" />
          <rect x="20" y="106" width="70" height="16" fill="var(--accent)" fill-opacity="0.2" stroke="var(--accent)" />
          <text x="98" y="117" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.7" stroke="none">4× SMALLER INDEXEDDB CACHE · ~80MS FLIP</text>
        </g>`,
        "FIG 01 · SYMMETRIC INT8 VECTOR QUANTIZATION"
      );

    case "vrptw":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.15">
          <path d="M160 76 L92 34 L46 58 L74 108 L160 76" stroke="var(--accent)" stroke-width="1.4" />
          <path d="M160 76 L222 30 L276 62 L248 112 L196 102 L160 76" stroke-opacity="0.65" />
          <path d="M160 76 L132 118 L178 124 L160 76" stroke-dasharray="3 3" stroke-opacity="0.5" />
          <rect x="153" y="69" width="14" height="14" fill="var(--bg)" stroke="var(--accent)" stroke-width="1.6" />
          <circle cx="92" cy="34" r="3.5" fill="var(--bg)" stroke="var(--accent)" />
          <circle cx="46" cy="58" r="3.5" fill="var(--accent)" stroke="none" />
          <circle cx="74" cy="108" r="3.5" fill="var(--bg)" stroke="var(--accent)" />
          <circle cx="222" cy="30" r="3.5" fill="var(--bg)" stroke="currentColor" />
          <circle cx="276" cy="62" r="3.5" fill="var(--bg)" stroke="currentColor" />
          <circle cx="248" cy="112" r="3.5" fill="var(--bg)" stroke="currentColor" />
          <circle cx="196" cy="102" r="3.5" fill="var(--bg)" stroke="currentColor" />
          <text x="20" y="20" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.68" stroke="none">[e_u, l_u] O(1) SLACK</text>
          <text x="218" y="20" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.68" stroke="none">74 INSTANCES</text>
        </g>`,
        "FIG 02 · TIME-WINDOW ROUTE DECOMPOSITION"
      );

    case "eq":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.15">
          <line x1="20" y1="76" x2="300" y2="76" stroke-opacity="0.35" stroke-dasharray="3 3" />
          <path d="M20 58 C56 58, 72 42, 100 56 C128 70, 146 98, 174 92 C202 86, 224 68, 250 54 C272 42, 286 44, 300 44" stroke="var(--accent)" stroke-width="1.75" />
          <circle cx="62" cy="53" r="4" fill="var(--bg)" stroke="var(--accent)" stroke-width="1.5" />
          <circle cx="114" cy="63" r="4" fill="var(--bg)" stroke="currentColor" />
          <circle cx="164" cy="93" r="4" fill="var(--bg)" stroke="var(--accent)" stroke-width="1.5" />
          <circle cx="228" cy="66" r="4" fill="var(--bg)" stroke="currentColor" />
          <circle cx="276" cy="45" r="4" fill="var(--bg)" stroke="var(--accent)" stroke-width="1.5" />
          <text x="22" y="24" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.7" stroke="none">b0: Q28 · b1,b2,-a1,-a2: Q30 · 48 KHZ</text>
          <text x="22" y="122" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.55" stroke="none">100 HZ</text>
          <text x="150" y="122" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.55" stroke="none">1 KHZ</text>
          <text x="266" y="122" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.55" stroke="none">10 KHZ</text>
        </g>`,
        "FIG 03 · 5-BAND RBJ BIQUAD TRANSFER CURVE"
      );

    case "reasoning":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.15">
          <rect x="20" y="26" width="60" height="24" stroke-opacity="0.55" />
          <text x="36" y="41" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="currentColor" stroke="none">STEP 1</text>
          <line x1="80" y1="38" x2="112" y2="38" />
          <rect x="112" y="26" width="68" height="24" stroke="var(--accent)" stroke-width="1.6" fill="var(--accent)" fill-opacity="0.1" />
          <text x="120" y="41" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="var(--accent)" stroke="none">EDIT [CF]</text>
          <path d="M180 38 L216 38" stroke="var(--accent)" />
          <rect x="216" y="26" width="84" height="24" stroke="var(--accent)" />
          <text x="226" y="41" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="currentColor" stroke="none">PROPAGATED</text>
          <path d="M146 50 L146 92 L216 92" stroke-dasharray="3 3" stroke-opacity="0.55" />
          <rect x="216" y="80" width="84" height="24" stroke-opacity="0.4" />
          <text x="230" y="95" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="currentColor" fill-opacity="0.6" stroke="none">BYPASSED</text>
          <text x="20" y="120" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.65" stroke="none">SEALED GSM8K (671) · CF 81.1% VS SFT 76.3%</text>
        </g>`,
        "FIG 04 · COUNTERFACTUAL STEP INTERVENTION"
      );

    case "optics":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.15">
          <rect x="24" y="64" width="272" height="24" fill="var(--accent)" fill-opacity="0.14" stroke="var(--accent)" />
          <rect x="24" y="88" width="272" height="24" fill="currentColor" fill-opacity="0.06" stroke-opacity="0.45" />
          <line x1="74" y1="22" x2="112" y2="64" stroke="var(--accent)" stroke-width="1.4" />
          <line x1="112" y1="64" x2="152" y2="24" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="3 2" />
          <line x1="112" y1="64" x2="132" y2="88" stroke="currentColor" stroke-opacity="0.7" />
          <line x1="132" y1="88" x2="178" y2="64" stroke="currentColor" stroke-opacity="0.7" />
          <line x1="178" y1="64" x2="212" y2="26" stroke="var(--accent)" stroke-width="1.4" />
          <text x="32" y="79" font-family="IBM Plex Mono, monospace" font-size="8" fill="var(--accent)" stroke="none">PIGMENT LAYER (K, S)</text>
          <text x="32" y="103" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.65" stroke="none">SUBSTRATE CHROMOPHORE (CIELAB)</text>
          <text x="218" y="42" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.7" stroke="none">R(λ) · ΔE00</text>
        </g>`,
        "FIG 05 · FINITE-LAYER KUBELKA-MUNK FLUX"
      );

    case "iching":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.2">
          <g transform="translate(28,28)">
            <line x1="0" y1="0" x2="54" y2="0" stroke-width="3" />
            <line x1="0" y1="14" x2="22" y2="14" stroke-width="3" /><line x1="32" y1="14" x2="54" y2="14" stroke-width="3" />
            <line x1="0" y1="28" x2="54" y2="28" stroke-width="3" stroke="var(--accent)" />
            <line x1="0" y1="42" x2="22" y2="42" stroke-width="3" /><line x1="32" y1="42" x2="54" y2="42" stroke-width="3" />
            <line x1="0" y1="56" x2="22" y2="56" stroke-width="3" /><line x1="32" y1="56" x2="54" y2="56" stroke-width="3" />
            <line x1="0" y1="70" x2="54" y2="70" stroke-width="3" />
          </g>
          <text x="108" y="66" font-family="IBM Plex Mono, monospace" font-size="11" fill="var(--accent)" stroke="none">⊕ MASK →</text>
          <g transform="translate(194,24)" stroke-opacity="0.75">
            <polygon points="36,4 68,20 68,56 36,72 4,56 4,20" />
            <polygon points="36,16 56,26 56,50 36,60 16,50 16,26" stroke="var(--accent)" />
            <line x1="36" y1="4" x2="36" y2="16" /><line x1="68" y1="20" x2="56" y2="26" />
            <line x1="68" y1="56" x2="56" y2="50" /><line x1="36" y1="72" x2="36" y2="60" />
            <line x1="4" y1="56" x2="16" y2="50" /><line x1="4" y1="20" x2="16" y2="26" />
          </g>
          <text x="28" y="122" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.65" stroke="none">STATE 101001 ⊕ 000100 · Z₂⁶ MCP ORACLE</text>
        </g>`,
        "FIG 06 · 6-BIT BOOLEAN HYPERCUBE TRANSITION"
      );

    case "rat":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.15">
          <rect x="20" y="54" width="64" height="28" stroke-opacity="0.6" />
          <text x="29" y="71" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">LINUCB</text>
          <path d="M84 68 L128 36 M84 68 L128 68 M84 68 L128 100" stroke-opacity="0.55" />
          <rect x="128" y="24" width="76" height="22" stroke-opacity="0.4" />
          <rect x="128" y="57" width="76" height="22" stroke="var(--accent)" stroke-width="1.5" fill="var(--accent)" fill-opacity="0.1" />
          <rect x="128" y="90" width="76" height="22" stroke-opacity="0.4" />
          <text x="136" y="38" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.55" stroke="none">WORKTREE A</text>
          <text x="136" y="71" font-family="IBM Plex Mono, monospace" font-size="8" fill="var(--accent)" stroke="none">WORKTREE B</text>
          <text x="136" y="104" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.55" stroke="none">WORKTREE C</text>
          <line x1="204" y1="68" x2="236" y2="68" stroke="var(--accent)" />
          <rect x="236" y="54" width="64" height="28" stroke="var(--accent)" />
          <text x="247" y="71" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">TESTS ✓</text>
        </g>`,
        "FIG 07 · BANDIT ROUTING & WORKTREE RACE"
      );

    case "tui":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.1">
          <rect x="20" y="24" width="66" height="20" stroke-opacity="0.5" />
          <rect x="20" y="54" width="66" height="20" stroke-opacity="0.5" />
          <rect x="20" y="84" width="66" height="20" stroke-opacity="0.5" />
          <text x="34" y="37" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">ZALO</text>
          <text x="26" y="67" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">MESSENGER</text>
          <text x="28" y="97" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">IMESSAGE</text>
          <path d="M86 34 L134 64 M86 64 L134 64 M86 94 L134 64" stroke="var(--accent)" stroke-dasharray="3 2" />
          <rect x="134" y="24" width="166" height="82" stroke="var(--accent)" stroke-width="1.4" />
          <line x1="184" y1="24" x2="184" y2="106" stroke-opacity="0.35" />
          <text x="142" y="40" font-family="IBM Plex Mono, monospace" font-size="8" fill="var(--accent)" stroke="none">TUI</text>
          <text x="194" y="40" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">RATATUI · RUST</text>
          <line x1="194" y1="54" x2="284" y2="54" stroke-opacity="0.3" />
          <line x1="194" y1="68" x2="270" y2="68" stroke-opacity="0.3" />
          <line x1="194" y1="82" x2="288" y2="82" stroke-opacity="0.3" />
          <text x="142" y="122" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.6" stroke="none">LOCAL JSON-LINES IPC</text>
        </g>`,
        "FIG 08 · DECOUPLED CONNECTOR PIPELINE"
      );

    default:
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.15">
          <rect x="20" y="46" width="72" height="34" stroke-opacity="0.55" />
          <text x="31" y="66" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">CCCD/MST</text>
          <line x1="92" y1="63" x2="128" y2="63" />
          <polygon points="164,34 202,63 164,92 128,63" stroke="var(--accent)" stroke-width="1.5" fill="var(--accent)" fill-opacity="0.08" />
          <text x="146" y="66" font-family="IBM Plex Mono, monospace" font-size="8" fill="var(--accent)" stroke="none">MOD 11</text>
          <line x1="202" y1="52" x2="236" y2="38" stroke="var(--accent)" />
          <line x1="202" y1="74" x2="236" y2="88" stroke-opacity="0.45" stroke-dasharray="3 2" />
          <rect x="236" y="26" width="64" height="24" stroke="var(--accent)" />
          <text x="249" y="41" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">ACCEPT</text>
          <rect x="236" y="76" width="64" height="24" stroke-opacity="0.45" />
          <text x="246" y="91" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" fill-opacity="0.6" stroke="none">ABSTAIN</text>
        </g>`,
        "FIG 09 · DETERMINISTIC VERIFIER GATE"
      );
  }
}

module.exports = { renderSchematic };
