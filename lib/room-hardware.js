/* Handcrafted editorial-OS architectural SVG desk hardware.
   Zero AI-generated raster art, zero pushpins, zero purple gradients —
   crisp deep-ink linework (#141413), matte archival paper/aluminum fills,
   brushed brass hardware accents, and electric cobalt (#1D4ED8) active details. */

function renderDeskLampSvg() {
  return `<svg class="hw-svg hw-lamp-svg" viewBox="0 0 168 192" fill="none" aria-hidden="true">
  <defs>
    <radialGradient id="lampWarmCone" cx="50%" cy="18%" r="76%">
      <stop offset="0%" stop-color="#ffd580" stop-opacity="0.72"/>
      <stop offset="60%" stop-color="#f59e0b" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <!-- Warm ambient light cone (illuminates in Dusk & Night moods) -->
  <polygon class="lamp-svg-cone" points="98,74 166,184 54,184" fill="url(#lampWarmCone)"/>
  <!-- Crisp flat contact shadow on desk horizon -->
  <rect x="20" y="182" width="76" height="5" rx="2.5" fill="var(--hw-shadow)"/>
  <!-- Articulated twin-strut lower arm -->
  <path d="M52 166 L32 106" stroke="var(--hw-ink)" stroke-width="5.5" stroke-linecap="round"/>
  <path d="M58 166 L40 110" stroke="var(--hw-arm-sub)" stroke-width="2" stroke-linecap="round"/>
  <!-- Articulated upper arm -->
  <path d="M34 104 L90 42" stroke="var(--hw-ink)" stroke-width="5" stroke-linecap="round"/>
  <path d="M40 108 L94 48" stroke="var(--hw-arm-sub)" stroke-width="1.8" stroke-linecap="round"/>
  <!-- Machined brass tension joints -->
  <circle cx="34" cy="105" r="7" fill="var(--hw-brass)" stroke="var(--hw-ink)" stroke-width="1.75"/>
  <circle cx="34" cy="105" r="2.2" fill="var(--hw-paper)"/>
  <circle cx="91" cy="43" r="5.5" fill="var(--hw-brass)" stroke="var(--hw-ink)" stroke-width="1.6"/>
  <!-- Weighted editorial metal base -->
  <rect x="20" y="166" width="74" height="16" rx="4" fill="var(--hw-metal-hi)" stroke="var(--hw-ink)" stroke-width="1.75"/>
  <rect x="38" y="159" width="38" height="8" rx="3" fill="var(--hw-metal-lo)" stroke="var(--hw-ink)" stroke-width="1.6"/>
  <!-- Tactile toggle switch pip -->
  <circle cx="80" cy="174" r="3" fill="var(--accent)" stroke="var(--hw-ink)" stroke-width="1.1"/>
  <!-- Lamp collar & spun architectural shade -->
  <rect x="88" y="34" width="15" height="12" rx="3" transform="rotate(34 88 34)" fill="var(--hw-brass)" stroke="var(--hw-ink)" stroke-width="1.6"/>
  <path d="M94 37 C 114 31, 134 45, 146 67 L 99 91 C 88 72, 83 52, 94 37 Z" fill="var(--hw-shade)" stroke="var(--hw-ink)" stroke-width="1.85" stroke-linejoin="round"/>
  <!-- Inner shade rim & glowing filament bulb -->
  <ellipse cx="122" cy="79" rx="25" ry="9.5" transform="rotate(-27.5 122 79)" fill="var(--hw-shade-inner)" stroke="var(--hw-ink)" stroke-width="1.6"/>
  <circle class="lamp-svg-bulb" cx="121" cy="78" r="8" fill="#ffe08a"/>
  <circle cx="121" cy="78" r="4" fill="var(--hw-bulb-core)" stroke="var(--hw-ink)" stroke-width="1.1"/>
</svg>`;
}

function renderTempoTecSvg() {
  return `<svg class="hw-svg hw-dap-svg" viewBox="0 0 112 138" fill="none" aria-hidden="true">
  <!-- Crisp flat contact shadow -->
  <rect x="18" y="128" width="74" height="5" rx="2.5" fill="var(--hw-shadow)"/>
  <!-- 3.5mm brass jack & USB-C port cap -->
  <rect x="30" y="6" width="12" height="7" rx="2" fill="var(--hw-brass)" stroke="var(--hw-ink)" stroke-width="1.5"/>
  <rect x="70" y="7" width="14" height="6" rx="2" fill="var(--hw-metal-lo)" stroke="var(--hw-ink)" stroke-width="1.5"/>
  <!-- Side knurled volume wheel & transport buttons -->
  <rect x="93" y="33" width="5" height="22" rx="1.5" fill="var(--hw-brass)" stroke="var(--hw-ink)" stroke-width="1.35"/>
  <rect x="93" y="65" width="4" height="11" rx="1.5" fill="var(--hw-metal-lo)" stroke="var(--hw-ink)" stroke-width="1.2"/>
  <rect x="93" y="80" width="4" height="11" rx="1.5" fill="var(--hw-metal-lo)" stroke="var(--hw-ink)" stroke-width="1.2"/>
  <!-- Matte anodized aluminum chassis -->
  <rect x="17" y="13" width="76" height="114" rx="8" fill="var(--hw-metal-hi)" stroke="var(--hw-ink)" stroke-width="1.85"/>
  <line x1="23" y1="91" x2="87" y2="91" stroke="var(--hw-rule)" stroke-width="1"/>
  <!-- High-contrast monochrome OLED screen with cobalt 5-band Q28/Q30 EQ curve -->
  <rect x="25" y="21" width="60" height="63" rx="4" fill="#141413" stroke="var(--hw-ink)" stroke-width="1.5"/>
  <line x1="29" y1="52" x2="81" y2="52" stroke="rgba(251,249,245,0.2)" stroke-width="1" stroke-dasharray="2 2"/>
  <path d="M29 59 C 37 59, 41 41, 49 44 C 57 47, 61 36, 69 42 C 74 46, 77 43, 81 45" stroke="#60a5fa" stroke-width="2.1" stroke-linecap="round" fill="none"/>
  <circle cx="38" cy="52" r="2.2" fill="#fbf9f5"/>
  <circle cx="49" cy="44" r="2.2" fill="#60a5fa"/>
  <circle cx="62" cy="40" r="2.2" fill="#fbf9f5"/>
  <circle cx="74" cy="44" r="2.2" fill="#60a5fa"/>
  <!-- Crisp minimalist spectrum bars -->
  <rect x="30" y="70" width="6" height="9" rx="1" fill="#fbf9f5" opacity="0.65"/>
  <rect x="39" y="66" width="6" height="13" rx="1" fill="#60a5fa"/>
  <rect x="48" y="68" width="6" height="11" rx="1" fill="#fbf9f5" opacity="0.85"/>
  <rect x="57" y="63" width="6" height="16" rx="1" fill="#60a5fa"/>
  <rect x="66" y="69" width="6" height="10" rx="1" fill="#fbf9f5" opacity="0.72"/>
  <rect x="75" y="72" width="5" height="7" rx="1" fill="#fbf9f5" opacity="0.5"/>
  <!-- Tactile mechanical play/select dial -->
  <circle cx="55" cy="108" r="11" fill="var(--hw-paper)" stroke="var(--hw-ink)" stroke-width="1.6"/>
  <polygon points="52,103.5 60,108 52,112.5" fill="var(--accent)"/>
</svg>`;
}

function renderNotebookSvg() {
  return `<svg class="hw-svg hw-book-svg" viewBox="0 0 184 128" fill="none" aria-hidden="true">
  <!-- Crisp flat desk contact shadow -->
  <rect x="14" y="114" width="156" height="5" rx="2.5" fill="var(--hw-shadow)"/>
  <!-- Editorial charcoal cloth hardcover boards -->
  <rect x="12" y="24" width="160" height="88" rx="5" fill="var(--hw-book-cover)" stroke="var(--hw-ink)" stroke-width="1.85"/>
  <!-- Open warm archival paper spreads -->
  <path d="M19 20 C 44 16, 72 18, 92 25 L 92 104 C 72 98, 44 97, 19 102 Z" fill="var(--hw-paper)" stroke="var(--hw-ink)" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M165 20 C 140 16, 112 18, 92 25 L 92 104 C 112 98, 140 97, 165 102 Z" fill="var(--hw-page-alt)" stroke="var(--hw-ink)" stroke-width="1.5" stroke-linejoin="round"/>
  <!-- Spine crease -->
  <line x1="92" y1="25" x2="92" y2="104" stroke="var(--hw-ink)" stroke-width="1.3" opacity="0.65"/>
  <!-- Left page: crisp ink routing graph diagram -->
  <circle cx="42" cy="46" r="3" fill="var(--accent)"/>
  <circle cx="67" cy="39" r="2.4" fill="var(--hw-ink)"/>
  <circle cx="72" cy="60" r="2.4" fill="var(--hw-ink)"/>
  <circle cx="48" cy="66" r="2.4" fill="var(--accent)"/>
  <path d="M42 46 L67 39 L72 60 L48 66 Z" stroke="var(--hw-ink)" stroke-width="1.25" fill="none"/>
  <line x1="30" y1="79" x2="78" y2="79" stroke="var(--hw-ink-line)" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="30" y1="87" x2="68" y2="87" stroke="var(--hw-ink-line)" stroke-width="1.5" stroke-linecap="round"/>
  <!-- Right page: crisp editorial manuscript rules -->
  <line x1="104" y1="36" x2="148" y2="36" stroke="var(--hw-ink)" stroke-width="2.1" stroke-linecap="round"/>
  <line x1="104" y1="47" x2="154" y2="47" stroke="var(--hw-ink-line)" stroke-width="1.4" stroke-linecap="round"/>
  <line x1="104" y1="55" x2="149" y2="55" stroke="var(--hw-ink-line)" stroke-width="1.4" stroke-linecap="round"/>
  <line x1="104" y1="63" x2="152" y2="63" stroke="var(--hw-ink-line)" stroke-width="1.4" stroke-linecap="round"/>
  <line x1="104" y1="75" x2="144" y2="75" stroke="var(--hw-ink-line)" stroke-width="1.4" stroke-linecap="round"/>
  <line x1="104" y1="83" x2="150" y2="83" stroke="var(--hw-ink-line)" stroke-width="1.4" stroke-linecap="round"/>
  <!-- Electric cobalt bookmark ribbon -->
  <path d="M126 19 L135 19 L135 119 L130.5 113 L126 119 Z" fill="var(--accent)" stroke="var(--hw-ink)" stroke-width="1.2"/>
</svg>`;
}

function renderMonitorStandSvg() {
  return `<svg class="hw-stand-svg" viewBox="0 0 220 42" fill="none" aria-hidden="true">
  <rect x="34" y="36" width="152" height="4" rx="2" fill="var(--hw-shadow)"/>
  <path d="M92 0 L128 0 L135 28 L85 28 Z" fill="var(--hw-metal-lo)" stroke="var(--hw-ink)" stroke-width="1.6"/>
  <rect x="40" y="27" width="140" height="9" rx="3" fill="var(--hw-metal-hi)" stroke="var(--hw-ink)" stroke-width="1.6"/>
</svg>`;
}

module.exports = {
  renderDeskLampSvg,
  renderTempoTecSvg,
  renderNotebookSvg,
  renderMonitorStandSvg,
};
