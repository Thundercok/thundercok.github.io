---
title: kubelka-munk lipstick optics in a static pwa
date: 2026-12-18
tags: optics, browser, vision, typescript
demo: glowup
arc: browser ml & optics
stage: live
takeaway: normalize scene white balance first, then composite finite-layer K/S scattering instead of RGB alpha
description: replacing chalky RGB alpha blending with MediaPipe 478-point landmarks, Bradford D65 chromatic adaptation, finite-layer Kubelka-Munk physics, and CIEDE2000 shade matching.
---

Try overlaying a lipstick shade onto a webcam selfie with `ctx.globalAlpha = 0.45` and the result immediately gives itself away: it looks like someone taped a translucent colored sticker across the face.

The reason is pure physics. Cosmetic pigments do not add RGB channels linearly. Incident room light penetrates a thin film of wax and dye, scatters off titanium dioxide particles, absorbs selectively inside the pigment chromophores, reflects off the underlying lip tissue, and passes back through the film a second time. **GlowUp Optical Try-On** (`beauty-ai-consultant`) models that optical pipeline directly in a static Progressive Web App—with **zero photo uploads** and **100% client-side WebAssembly + Canvas 2D execution**.

## step 1: fixing bedroom lighting before sampling skin

A selfie shot under a warm 2700 K bedroom lamp shifts skin and lip undertone dramatically compared to D65 daylight. If you match cosmetic shades directly in raw camera RGB, the recommendation engine ends up matching the *light bulb* rather than the person's undertone.

Using **MediaPipe's 478-point Face Landmarker** running in WebAssembly, GlowUp isolates clean cheek, forehead, and lip patches, estimates the scene illuminant via **Planckian Grey-Edge**, and maps the sampled color coordinates back to standard **D65 daylight** using a **Bradford chromatic adaptation** transform before running any shade comparison.

## step 2: finite-layer kubelka-munk two-flux reflectance

Instead of additive alpha blending, each cosmetic formula is parameterized by spectral absorption `K(λ)` and scattering `S(λ)` over a finite film thickness `d`, composited over the measured bare-lip substrate reflectance `R_g`:

```ts
// Finite-layer Kubelka-Munk reflectance over bare-lip substrate R_g
export function kmReflectance(K: number, S: number, d: number, Rg: number): number {
  const a = 1 + K / Math.max(S, 1e-5);
  const b = Math.sqrt(Math.max(a * a - 1, 1e-8));
  const sh = Math.sinh(b * S * d);
  const ch = Math.cosh(b * S * d);
  const num = 1 - Rg * (a - b * (ch / Math.max(sh, 1e-6)));
  const den = a - Rg + b * (ch / Math.max(sh, 1e-6));
  return Math.max(0, Math.min(1, 1 - num / Math.max(den, 1e-6)));
}
```

One parameter (`S * d`, optical thickness) naturally unifies completely different finishes:

| finish type | optical thickness (`S · d`) | visual behavior over natural lip texture |
| :--- | :--- | :--- |
| sheer gloss / tint | low `S · d` | underlying lip creases and natural undertone bleed cleanly through |
| satin cream | medium `S · d` | balanced pigment opacity while keeping natural micro-contrast |
| matte velvet | high `S · d` | strong hiding power over `R_g` without blowing out specular highlights |

## step 3: perceptual ranking with ciede2000

Euclidean distance in sRGB treats perceptual color jumps wildly unevenly—especially in red-rose and warm-terracotta regions where cosmetic undertones live. Once the calibrated **CIELAB** vector is extracted from the adapted frame, GlowUp ranks the **457 colour-cosmetic shades** of its 495-product catalog using **CIEDE2000 (ΔE₀₀)** perceptual distance right inside the browser tab.

## why I loved building this

Most of my projects live in C, Rust, or Python CLIs, so spending a sprint on optical physics and perceptual color spaces inside a static PWA was a blast—and it obeyed the exact same rule as the rest of my builds: **use a real physical model instead of throwing a bigger neural network at a problem physics already solved.**

Try the [live GlowUp PWA](https://thundercok.github.io/beauty-ai-consultant/), inspect the [GlowUp architecture dossier](/#glowup), or read the source in [beauty-ai-consultant](https://github.com/Thundercok/beauty-ai-consultant).
