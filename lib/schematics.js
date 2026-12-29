/* Handcrafted architectural line-art SVG schematics for each engineering dossier.
   Zero AI-generated imagery; pure deterministic vector geometry using semantic
   CSS classes and custom properties tuned for maximum Day, Dusk, and Night contrast. */

function renderSchematic(kind, title) {
  const label = String(title || kind || "technical schematic").replace(/"/g, "&quot;");
  const wrap = (inner, fig) =>
    `<svg class="schematic" viewBox="0 0 320 156" role="img" aria-label="${label} technical schematic" xmlns="http://www.w3.org/2000/svg">
      <g class="sch-grid" stroke="currentColor" stroke-width="0.75">
        <line x1="0" y1="39" x2="320" y2="39" /><line x1="0" y1="78" x2="320" y2="78" /><line x1="0" y1="117" x2="320" y2="117" />
        <line x1="80" y1="0" x2="80" y2="156" /><line x1="160" y1="0" x2="160" y2="156" /><line x1="240" y1="0" x2="240" y2="156" />
      </g>
      ${inner}
      <text class="sch-caption" x="10" y="146" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="currentColor" letter-spacing="0.05em">${fig}</text>
    </svg>`;

  switch (kind) {
    case "int8":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.2">
          <rect class="sch-frame" x="20" y="24" width="76" height="44" />
          <line class="sch-muted" x1="32" y1="36" x2="84" y2="36" />
          <line class="sch-muted" x1="32" y1="46" x2="78" y2="46" />
          <line x1="32" y1="56" x2="86" y2="56" stroke="var(--accent)" stroke-width="1.8" />
          <text class="sch-label" x="20" y="18" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">FP32 SPAN</text>
          <path d="M102 46 L132 46" stroke="var(--accent)" stroke-width="1.4" />
          <polygon points="132,42.5 139,46 132,49.5" fill="var(--accent)" stroke="none" />
          <g transform="translate(144,24)">
            <rect class="sch-frame" x="0" y="0" width="74" height="44" />
            <rect class="sch-accent-cell-lo" x="6" y="8" width="12" height="10" stroke="var(--accent)" />
            <rect class="sch-muted" x="22" y="8" width="12" height="10" fill="none" />
            <rect class="sch-accent-cell-md" x="38" y="8" width="12" height="10" stroke="var(--accent)" />
            <rect class="sch-muted" x="54" y="8" width="12" height="10" fill="none" />
            <rect class="sch-muted" x="6" y="24" width="12" height="10" fill="none" />
            <rect class="sch-accent-cell-hi" x="22" y="24" width="12" height="10" stroke="var(--accent)" />
            <rect class="sch-muted" x="38" y="24" width="12" height="10" fill="none" />
            <rect class="sch-accent-cell-lo" x="54" y="24" width="12" height="10" stroke="var(--accent)" />
          </g>
          <text class="sch-label" x="144" y="18" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">INT8 [-127,127]</text>
          <path d="M224 46 L252 46" stroke="var(--accent)" stroke-width="1.4" />
          <polygon points="252,42.5 259,46 252,49.5" fill="var(--accent)" stroke="none" />
          <circle cx="282" cy="46" r="18" stroke="var(--accent)" stroke-width="1.45" />
          <line x1="282" y1="46" x2="294" y2="34" stroke="var(--accent)" stroke-width="1.7" />
          <line class="sch-frame" x1="282" y1="46" x2="298" y2="49" />
          <text class="sch-label" x="260" y="18" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">COS θ</text>
          <path class="sch-dashed" d="M20 96 L300 96" stroke-dasharray="3 3" />
          <rect class="sch-muted" x="20" y="106" width="280" height="16" />
          <rect class="sch-accent-box" x="20" y="106" width="70" height="16" stroke="var(--accent)" />
          <text class="sch-label" x="96" y="117" font-family="IBM Plex Mono, monospace" font-size="7.6" fill="currentColor" stroke="none">64-BYTE INT8 VECTORS · 2.23 MB MODEL</text>
        </g>`,
        "FIG 01 · SYMMETRIC INT8 VECTOR QUANTIZATION"
      );

    case "vrptw":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.25">
          <path d="M160 76 L92 34 L46 58 L74 108 L160 76" stroke="var(--accent)" stroke-width="1.65" />
          <path class="sch-frame" d="M160 76 L222 30 L276 62 L248 112 L196 102 L160 76" />
          <path class="sch-dashed" d="M160 76 L132 118 L178 124 L160 76" stroke-dasharray="3 3" />
          <rect class="sch-node" x="153" y="69" width="14" height="14" stroke="var(--accent)" stroke-width="1.75" />
          <circle class="sch-node" cx="92" cy="34" r="3.8" stroke="var(--accent)" stroke-width="1.5" />
          <circle cx="46" cy="58" r="3.8" fill="var(--accent)" stroke="none" />
          <circle class="sch-node" cx="74" cy="108" r="3.8" stroke="var(--accent)" stroke-width="1.5" />
          <circle class="sch-node" cx="222" cy="30" r="3.8" stroke="currentColor" />
          <circle class="sch-node" cx="276" cy="62" r="3.8" stroke="currentColor" />
          <circle class="sch-node" cx="248" cy="112" r="3.8" stroke="currentColor" />
          <circle class="sch-node" cx="196" cy="102" r="3.8" stroke="currentColor" />
          <text class="sch-label" x="20" y="20" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">[e_u, l_u] O(1) SLACK</text>
          <text class="sch-label" x="218" y="20" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">74 INSTANCES</text>
        </g>`,
        "FIG 02 · TIME-WINDOW ROUTE DECOMPOSITION"
      );

    case "eq":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.25">
          <line class="sch-dashed" x1="20" y1="76" x2="300" y2="76" stroke-dasharray="3 3" />
          <path d="M20 58 C56 58, 72 42, 100 56 C128 70, 146 98, 174 92 C202 86, 224 68, 250 54 C272 42, 286 44, 300 44" stroke="var(--accent)" stroke-width="1.95" />
          <circle class="sch-node" cx="62" cy="53" r="4.2" stroke="var(--accent)" stroke-width="1.6" />
          <circle class="sch-node" cx="114" cy="63" r="4.2" stroke="currentColor" />
          <circle class="sch-node" cx="164" cy="93" r="4.2" stroke="var(--accent)" stroke-width="1.6" />
          <circle class="sch-node" cx="228" cy="66" r="4.2" stroke="currentColor" />
          <circle class="sch-node" cx="276" cy="45" r="4.2" stroke="var(--accent)" stroke-width="1.6" />
          <text class="sch-label" x="22" y="24" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">b0: Q28 · b1,b2,-a1,-a2: Q30 · 48 KHZ</text>
          <text class="sch-label" x="22" y="122" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">100 HZ</text>
          <text class="sch-label" x="150" y="122" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">1 KHZ</text>
          <text class="sch-label" x="266" y="122" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">10 KHZ</text>
        </g>`,
        "FIG 03 · 5-BAND RBJ BIQUAD TRANSFER CURVE"
      );

    case "reasoning":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.25">
          <rect class="sch-frame" x="20" y="26" width="60" height="24" />
          <text class="sch-label" x="34" y="41" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="currentColor" stroke="none">STEP 1</text>
          <line class="sch-frame" x1="80" y1="38" x2="112" y2="38" />
          <rect class="sch-accent-box" x="112" y="26" width="68" height="24" stroke="var(--accent)" stroke-width="1.65" />
          <text class="sch-accent-text" x="120" y="41" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="var(--accent)" stroke="none">EDIT [CF]</text>
          <path d="M180 38 L216 38" stroke="var(--accent)" stroke-width="1.45" />
          <rect x="216" y="26" width="84" height="24" stroke="var(--accent)" stroke-width="1.4" />
          <text class="sch-label" x="226" y="41" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="currentColor" stroke="none">PROPAGATED</text>
          <path class="sch-dashed" d="M146 50 L146 92 L216 92" stroke-dasharray="3 3" />
          <rect class="sch-muted" x="216" y="80" width="84" height="24" />
          <text class="sch-label" x="230" y="95" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="currentColor" stroke="none">BYPASSED</text>
          <text class="sch-label" x="20" y="120" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">SEALED GSM8K (671) · CF 81.1% VS SFT 76.3%</text>
        </g>`,
        "FIG 04 · COUNTERFACTUAL STEP INTERVENTION"
      );

    case "optics":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.25">
          <rect class="sch-accent-box" x="24" y="64" width="272" height="24" stroke="var(--accent)" stroke-width="1.4" />
          <rect class="sch-substrate" x="24" y="88" width="272" height="24" />
          <line x1="146" y1="22" x2="180" y2="64" stroke="var(--accent)" stroke-width="1.6" />
          <line x1="180" y1="64" x2="214" y2="24" stroke="var(--accent)" stroke-width="1.35" stroke-dasharray="3 2" />
          <line class="sch-frame" x1="180" y1="64" x2="198" y2="88" />
          <line class="sch-frame" x1="198" y1="88" x2="236" y2="64" />
          <line x1="236" y1="64" x2="268" y2="24" stroke="var(--accent)" stroke-width="1.6" />
          <text class="sch-accent-text" x="32" y="79" font-family="IBM Plex Mono, monospace" font-size="8.2" fill="var(--accent)" stroke="none">PIGMENT LAYER (K, S)</text>
          <text class="sch-label" x="32" y="103" font-family="IBM Plex Mono, monospace" font-size="8.2" fill="currentColor" stroke="none">SUBSTRATE CHROMOPHORE (CIELAB)</text>
          <text class="sch-label" x="24" y="40" font-family="IBM Plex Mono, monospace" font-size="8.2" fill="currentColor" stroke="none">D65 · R(λ) · ΔE00</text>
        </g>`,
        "FIG 05 · FINITE-LAYER KUBELKA-MUNK FLUX"
      );

    case "iching":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.3">
          <g transform="translate(28,28)">
            <line x1="0" y1="0" x2="54" y2="0" stroke-width="3.1" />
            <line x1="0" y1="14" x2="22" y2="14" stroke-width="3.1" /><line x1="32" y1="14" x2="54" y2="14" stroke-width="3.1" />
            <line x1="0" y1="28" x2="54" y2="28" stroke-width="3.2" stroke="var(--accent)" />
            <line x1="0" y1="42" x2="22" y2="42" stroke-width="3.1" /><line x1="32" y1="42" x2="54" y2="42" stroke-width="3.1" />
            <line x1="0" y1="56" x2="22" y2="56" stroke-width="3.1" /><line x1="32" y1="56" x2="54" y2="56" stroke-width="3.1" />
            <line x1="0" y1="70" x2="54" y2="70" stroke-width="3.1" />
          </g>
          <text class="sch-accent-text" x="108" y="66" font-family="IBM Plex Mono, monospace" font-size="11" fill="var(--accent)" stroke="none">⊕ MASK →</text>
          <g class="sch-frame" transform="translate(194,24)">
            <polygon points="36,4 68,20 68,56 36,72 4,56 4,20" />
            <polygon points="36,16 56,26 56,50 36,60 16,50 16,26" stroke="var(--accent)" stroke-width="1.5" />
            <line x1="36" y1="4" x2="36" y2="16" /><line x1="68" y1="20" x2="56" y2="26" />
            <line x1="68" y1="56" x2="56" y2="50" /><line x1="36" y1="72" x2="36" y2="60" />
            <line x1="4" y1="56" x2="16" y2="50" /><line x1="4" y1="20" x2="16" y2="26" />
          </g>
          <text class="sch-label" x="28" y="122" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">STATE 101001 ⊕ 000100 · Z₂⁶ MCP ORACLE</text>
        </g>`,
        "FIG 06 · 6-BIT BOOLEAN HYPERCUBE TRANSITION"
      );

    case "rat":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.25">
          <rect class="sch-frame" x="20" y="54" width="64" height="28" />
          <text class="sch-label" x="29" y="71" font-family="IBM Plex Mono, monospace" font-size="8.2" fill="currentColor" stroke="none">BANDIT</text>
          <path class="sch-frame" d="M84 68 L128 36 M84 68 L128 68 M84 68 L128 100" />
          <rect class="sch-muted" x="128" y="24" width="76" height="22" />
          <rect class="sch-accent-box" x="128" y="57" width="76" height="22" stroke="var(--accent)" stroke-width="1.6" />
          <rect class="sch-muted" x="128" y="90" width="76" height="22" />
          <text class="sch-label" x="136" y="38" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">WORKTREE A</text>
          <text class="sch-accent-text" x="136" y="71" font-family="IBM Plex Mono, monospace" font-size="8" fill="var(--accent)" stroke="none">WORKTREE B</text>
          <text class="sch-label" x="136" y="104" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">WORKTREE C</text>
          <line x1="204" y1="68" x2="236" y2="68" stroke="var(--accent)" stroke-width="1.5" />
          <rect x="236" y="54" width="64" height="28" stroke="var(--accent)" stroke-width="1.45" />
          <text class="sch-label" x="247" y="71" font-family="IBM Plex Mono, monospace" font-size="8.2" fill="currentColor" stroke="none">TESTS ✓</text>
        </g>`,
        "FIG 07 · BANDIT ROUTING & WORKTREE RACE"
      );

    case "tui":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.2">
          <rect class="sch-frame" x="20" y="24" width="66" height="20" />
          <rect class="sch-frame" x="20" y="54" width="66" height="20" />
          <rect class="sch-frame" x="20" y="84" width="66" height="20" />
          <text class="sch-label" x="34" y="37" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">DIRECT</text>
          <text class="sch-label" x="26" y="67" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">MESSENGER</text>
          <text class="sch-label" x="32" y="97" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">MATRIX</text>
          <path d="M86 34 L134 64 M86 64 L134 64 M86 94 L134 64" stroke="var(--accent)" stroke-width="1.35" stroke-dasharray="3 2" />
          <rect x="134" y="24" width="166" height="82" stroke="var(--accent)" stroke-width="1.5" />
          <line class="sch-muted" x1="184" y1="24" x2="184" y2="106" />
          <text class="sch-accent-text" x="142" y="40" font-family="IBM Plex Mono, monospace" font-size="8.2" fill="var(--accent)" stroke="none">TUI</text>
          <text class="sch-label" x="194" y="40" font-family="IBM Plex Mono, monospace" font-size="8.2" fill="currentColor" stroke="none">RATATUI · RUST</text>
          <line class="sch-muted" x1="194" y1="54" x2="284" y2="54" />
          <line class="sch-muted" x1="194" y1="68" x2="270" y2="68" />
          <line class="sch-muted" x1="194" y1="82" x2="288" y2="82" />
          <text class="sch-label" x="142" y="122" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">LOCAL JSON-LINES IPC</text>
        </g>`,
        "FIG 08 · DECOUPLED CONNECTOR PIPELINE"
      );

    case "maker":
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.25">
          <rect class="sch-frame" x="20" y="26" width="76" height="26" />
          <text class="sch-label" x="28" y="42" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">TEACHER 8B</text>
          <line class="sch-frame" x1="96" y1="39" x2="122" y2="39" />
          <rect class="sch-muted" x="122" y="26" width="76" height="26" />
          <text class="sch-label" x="133" y="42" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">EXAMPLES</text>
          <line x1="198" y1="39" x2="224" y2="39" stroke="var(--accent)" stroke-width="1.5" />
          <rect class="sch-accent-box" x="224" y="26" width="76" height="26" stroke="var(--accent)" stroke-width="1.6" />
          <text class="sch-accent-text" x="232" y="42" font-family="IBM Plex Mono, monospace" font-size="8" fill="var(--accent)" stroke="none">SMALL 0.5B</text>
          <line x1="262" y1="52" x2="262" y2="82" stroke="var(--accent)" stroke-width="1.5" />
          <rect class="sch-frame" x="224" y="82" width="76" height="26" />
          <text class="sch-label" x="230" y="98" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">USE / DON'T</text>
          <rect class="sch-frame" x="20" y="82" width="100" height="26" />
          <text class="sch-label" x="28" y="98" font-family="IBM Plex Mono, monospace" font-size="8" fill="currentColor" stroke="none">FROZEN TEST</text>
          <line class="sch-dashed" x1="120" y1="95" x2="224" y2="95" stroke-dasharray="3 3" />
        </g>`,
        "FIG 10 · LOCAL TEACHER, FROZEN TEST"
      );

    default:
      return wrap(
        `<g fill="none" stroke="currentColor" stroke-width="1.25">
          <rect class="sch-frame" x="20" y="46" width="72" height="34" />
          <text class="sch-label" x="31" y="66" font-family="IBM Plex Mono, monospace" font-size="8.2" fill="currentColor" stroke="none">CCCD/MST</text>
          <line class="sch-frame" x1="92" y1="63" x2="128" y2="63" />
          <polygon class="sch-accent-box" points="164,34 202,63 164,92 128,63" stroke="var(--accent)" stroke-width="1.6" />
          <text class="sch-accent-text" x="146" y="66" font-family="IBM Plex Mono, monospace" font-size="8.2" fill="var(--accent)" stroke="none">MOD 11</text>
          <line x1="202" y1="52" x2="236" y2="38" stroke="var(--accent)" stroke-width="1.45" />
          <line class="sch-dashed" x1="202" y1="74" x2="236" y2="88" stroke-dasharray="3 2" />
          <rect x="236" y="26" width="64" height="24" stroke="var(--accent)" stroke-width="1.4" />
          <text class="sch-label" x="249" y="41" font-family="IBM Plex Mono, monospace" font-size="8.2" fill="currentColor" stroke="none">ACCEPT</text>
          <rect class="sch-muted" x="236" y="76" width="64" height="24" />
          <text class="sch-label" x="246" y="91" font-family="IBM Plex Mono, monospace" font-size="8.2" fill="currentColor" stroke="none">ABSTAIN</text>
        </g>`,
        "FIG 09 · DETERMINISTIC VERIFIER GATE"
      );
  }
}

module.exports = { renderSchematic };
