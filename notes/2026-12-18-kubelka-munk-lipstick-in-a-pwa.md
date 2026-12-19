---
title: kubelka-munk lipstick optics in a static pwa
date: 2026-12-18
tags: optics, browser, vision
description: why rgb alpha blending looks fake on lips, and how finite-layer kubelka-munk reflectance + ciede2000 runs client-side.
---

Overlaying a lipstick color on a selfie with `globalAlpha = 0.45` looks like someone painted a sticker onto a screen. Real cosmetic pigments do not add RGB channels linearly; light enters a thin translucent film, scatters off titanium dioxide particles, absorbs selectively inside the dye, hits the underlying lip tissue, and exits back through the film.

In **glowup** (`beauty-ai-consultant`), the entire optical pipeline runs locally in the browser with zero photo uploads.

## lighting normalization before sampling

Selfies under bedroom tungsten lamps shift skin undertone hundreds of Kelvin away from daylight. Before sampling lip and cheek patches from MediaPipe's 478-point Face Landmarker mesh, the pipeline estimates the scene illuminant with Planckian Grey-Edge and maps the frame back to D65 via Bradford chromatic adaptation.

## finite-layer two-flux reflectance

Instead of alpha compositing, each catalog pigment is parameterized by absorption `K(λ)` and scattering `S(λ)` over a finite film thickness `d`, evaluated over the measured lip substrate reflectance `R_g`:

```ts
// Finite-layer Kubelka-Munk reflectance over substrate R_g
export function kmReflectance(K: number, S: number, d: number, Rg: number): number {
  const a = 1 + K / Math.max(S, 1e-5);
  const b = Math.sqrt(Math.max(a * a - 1, 1e-8));
  const sh = Math.sinh(b * S * d);
  const ch = Math.cosh(b * S * d);
  const num = (1 - Rg * (a - b * (ch / Math.max(sh, 1e-6))));
  const den = a - Rg + b * (ch / Math.max(sh, 1e-6));
  return Math.max(0, Math.min(1, 1 - num / Math.max(den, 1e-6)));
}
```

Sheer glosses map to smaller `S * d` so natural lip creases and undertone bleed through; matte velvets increase `S * d` so the pigment hides `R_g` without blowing out specular highlights.

Once the user's calibrated CIELAB skin vector is extracted, 465 catalog shades are ranked using **CIEDE2000** perceptual distance rather than Euclidean RGB error. You can test the live PWA directly at [glowup optics](https://thundercok.github.io/beauty-ai-consultant/).
