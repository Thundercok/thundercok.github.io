---
title: fixed-point 5-band eq without an fpu
date: 2026-11-18
tags: dsp, systems, embedded
demo: tempotec
description: packing biquad coefficients into q28 and q30 integers for the tempotec v1 music player.
---

When writing a standalone C audio player for the TempoTec V1, there is no hardware floating-point unit on the target path. Running software-emulated `double` biquads per sample burns cycles quickly at 48 kHz.

The fix is straightforward: design the 5-band RBJ cookbook filters offline (or on control change), normalize by `a0`, and quantize into signed 32-bit fixed-point (`Q28` for `b0`, `Q30` for `b1/b0`, `b2/b0`, `-a1`, and `-a2`).

## why q28 and q30

- `b0` can exceed `1.0` when boosting a shelf or peaking filter up to `+12 dB`, so `Q28` gives enough headroom without saturating an `int32_t`.
- `b1/b0`, `b2/b0`, `-a1`, and `-a2` stay bounded within `[-2, 2)`, which fits cleanly inside `Q30` with two extra bits of precision.
- Any `0 dB` band is skipped completely—no multiply-accumulate needed.

```c
static inline int32_t to_fixed(double v, int q) {
  double s = v * (double)(1ULL << q);
  s = (s < 0.0) ? (s - 0.5) : (s + 0.5);
  if (s >= 2147483647.0 || s <= -2147483647.0) return 0;
  return (int32_t)s;
}
```

You can test the exact coefficient math and live pink-noise filtering by opening the **tempotec** card (`/#tempotec:demo`) and launching its interactive demo.
