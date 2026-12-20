/* Tiny Classic Macintosh Desktop Icons (1-bit Editorial Ink style).
   Crisp deep-ink borders (#141413), archival paper fills (#FBF9F5), subtle cobalt accents,
   and playful indie-web personality — replacing overly serious hardware props. */

function renderMacLightsIcon() {
  return `<svg class="mac-icon-svg mac-lights-svg" viewBox="0 0 56 56" fill="none" aria-hidden="true">
  <!-- Hard classic-Mac offset shadow (unified bottom y=50) -->
  <rect x="10" y="10" width="40" height="40" rx="6" fill="var(--hw-ink)"/>
  <!-- Crisp classic-Mac icon tile (40x40, bottom y=47) -->
  <rect x="7" y="7" width="40" height="40" rx="6" fill="var(--hw-paper)" stroke="var(--hw-ink)" stroke-width="1.8"/>
  <!-- Diagonal day/night split -->
  <path d="M47 13 V41 C47 44.3 44.3 47 41 47 H13 Z" fill="var(--hw-metal-lo)"/>
  <!-- Sun icon (top-left half) -->
  <circle cx="20.5" cy="20.5" r="4.6" fill="var(--hw-brass)" stroke="var(--hw-ink)" stroke-width="1.6"/>
  <path d="M20.5 12.2 V14 M20.5 27 V28.8 M12.2 20.5 H14 M27 20.5 H28.8 M14.6 14.6 L15.9 15.9 M25.1 25.1 L26.4 26.4 M26.4 14.6 L25.1 15.9 M15.9 25.1 L14.6 26.4" stroke="var(--hw-ink)" stroke-width="1.5" stroke-linecap="round"/>
  <!-- Crescent moon (bottom-right half) -->
  <path d="M37 31.2 C34.2 31.9 32.6 34.6 33.4 37.4 C34.1 40.2 36.8 41.8 39.6 41 C36.8 41.4 34.5 39.2 34.9 36.3 C35.2 34.2 36.3 32.4 37 31.2 Z" fill="var(--accent)" stroke="var(--hw-ink)" stroke-width="1.5" stroke-linejoin="round"/>
  <!-- Crisp pixel sparkle -->
  <rect x="37.5" y="29" width="2.2" height="2.2" fill="var(--hw-ink)"/>
</svg>`;
}

function renderMacDiceIcon() {
  return `<svg class="mac-icon-svg mac-dice-svg" viewBox="0 0 56 56" fill="none" aria-hidden="true">
  <!-- Hard classic-Mac offset shadow (unified bottom y=50) -->
  <rect x="10" y="10" width="40" height="40" rx="6" fill="var(--hw-ink)"/>
  <!-- Die body (40x40, bottom y=47) -->
  <rect x="7" y="7" width="40" height="40" rx="6" fill="var(--hw-paper)" stroke="var(--hw-ink)" stroke-width="1.8"/>
  <!-- Subtle inner bevel line -->
  <rect x="11" y="11" width="32" height="32" rx="3.5" stroke="var(--hw-rule)" stroke-width="1.1"/>
  <!-- 7 pip slots toggled dynamically by data-face="1..6" in CSS -->
  <circle class="die-pip p-tl" cx="18" cy="18" r="3.1" fill="var(--hw-ink)"/>
  <circle class="die-pip p-tr" cx="36" cy="18" r="3.1" fill="var(--hw-ink)"/>
  <circle class="die-pip p-ml" cx="18" cy="27" r="3.1" fill="var(--hw-ink)"/>
  <circle class="die-pip p-mc" cx="27" cy="27" r="3.3" fill="var(--accent)"/>
  <circle class="die-pip p-mr" cx="36" cy="27" r="3.1" fill="var(--hw-ink)"/>
  <circle class="die-pip p-bl" cx="18" cy="36" r="3.1" fill="var(--hw-ink)"/>
  <circle class="die-pip p-br" cx="36" cy="36" r="3.1" fill="var(--hw-ink)"/>
</svg>`;
}

function renderMacFolderIcon() {
  return `<svg class="mac-icon-svg mac-folder-svg" viewBox="0 0 56 56" fill="none" aria-hidden="true">
  <!-- Hard classic-Mac offset shadow (unified bottom y=50) -->
  <path d="M8 16 H23 L27 20 H51 V50 H8 Z" fill="var(--hw-ink)"/>
  <!-- Folder back tab (43x34, bottom y=47) -->
  <path d="M5 13 H20 L24 17 H48 V47 H5 Z" fill="var(--hw-metal-lo)" stroke="var(--hw-ink)" stroke-width="1.8" stroke-linejoin="round"/>
  <!-- Paper sheet peeking inside -->
  <rect x="11" y="20" width="31" height="7" fill="var(--hw-paper)" stroke="var(--hw-ink)" stroke-width="1.4"/>
  <!-- Folder front flap -->
  <path d="M5 23 H48 V47 H5 Z" fill="var(--hw-paper)" stroke="var(--hw-ink)" stroke-width="1.8" stroke-linejoin="round"/>
  <!-- Crisp cobalt label strip -->
  <rect x="12" y="31" width="17" height="3.5" rx="1" fill="var(--accent)"/>
  <line x1="12" y1="39" x2="38" y2="39" stroke="var(--hw-ink-line)" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;
}

function renderMacNoteIcon() {
  return `<svg class="mac-icon-svg mac-note-svg" viewBox="0 0 56 56" fill="none" aria-hidden="true">
  <!-- Hard classic-Mac offset shadow (unified bottom y=50) -->
  <path d="M13 10 H38 L47 19 V50 H13 Z" fill="var(--hw-ink)"/>
  <!-- Classic MacWrite dog-eared page (34x40, bottom y=47) -->
  <path d="M10 7 H35 L44 16 V47 H10 Z" fill="var(--hw-paper)" stroke="var(--hw-ink)" stroke-width="1.8" stroke-linejoin="round"/>
  <!-- Folded corner triangle -->
  <path d="M35 7 V16 H44 Z" fill="var(--hw-metal-lo)" stroke="var(--hw-ink)" stroke-width="1.8" stroke-linejoin="round"/>
  <!-- Cobalt bookmark tab -->
  <path d="M16 7 H22 V19 L19 16.5 L16 19 Z" fill="var(--accent)" stroke="var(--hw-ink)" stroke-width="1.3" stroke-linejoin="round"/>
  <!-- Crisp manuscript lines -->
  <line x1="16" y1="25" x2="37" y2="25" stroke="var(--hw-ink)" stroke-width="1.8" stroke-linecap="round"/>
  <line x1="16" y1="31" x2="38" y2="31" stroke="var(--hw-ink-line)" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="16" y1="36.5" x2="33" y2="36.5" stroke="var(--hw-ink-line)" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="16" y1="42" x2="29" y2="42" stroke="var(--hw-ink-line)" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;
}

function renderMonitorStandSvg() {
  return `<svg class="hw-stand-svg" viewBox="0 0 280 68" fill="none" aria-hidden="true">
  <!-- Clean hard editorial shadow under the plinth base -->
  <rect x="26" y="55" width="232" height="9" rx="3.5" fill="var(--hw-ink)"/>
  <!-- Tall architectural tapered neck column lifting the display clearly above the desk horizon -->
  <path d="M111 0 H169 L179 51 H101 Z" fill="var(--hw-metal-lo)" stroke="var(--hw-ink)" stroke-width="1.8" stroke-linejoin="round"/>
  <!-- Left specular bevel strip on neck -->
  <path d="M116 2 H130 L124 49 H109 Z" fill="var(--hw-paper)" fill-opacity="0.44"/>
  <!-- Subtle shadow band under monitor chin -->
  <rect x="109" y="0" width="62" height="7" fill="var(--hw-ink)" fill-opacity="0.16"/>
  <!-- Wide low-profile machined plinth foot resting solidly on the desk -->
  <rect x="22" y="49" width="236" height="12" rx="3.5" fill="var(--hw-metal-hi)" stroke="var(--hw-ink)" stroke-width="1.8"/>
  <line x1="34" y1="53.5" x2="246" y2="53.5" stroke="var(--hw-paper)" stroke-opacity="0.72" stroke-width="1.2"/>
  <line x1="34" y1="57" x2="246" y2="57" stroke="var(--hw-rule)" stroke-width="1"/>
</svg>`;
}

module.exports = {
  renderMacLightsIcon,
  renderMacDiceIcon,
  renderMacFolderIcon,
  renderMacNoteIcon,
  renderMonitorStandSvg,
};
