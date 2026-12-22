---
title: fixed-point 5-band eq without an fpu
date: 2026-11-18
tags: dsp, systems, embedded, c
demo: tempotec
arc: hardware & dsp
stage: prototype
takeaway: split b0 into q28 and normalized taps into q30 so +12 dB boosts never saturate int32
description: building a standalone C music player and zero-heap Q28/Q30 RBJ biquad equalizer for a $60 pocket audio player with no hardware FPU.
---

This project started out of mild annoyance with a $60 pocket digital audio player: the **TempoTec V1**. The DAC stage inside the little box is surprisingly capable, yet the stock firmware UX felt sluggish and opaque. Once I got root tooling working and mapped how ALSA drove the audio path, the natural next question was whether I could write a standalone C music player with a real-time 5-band parametric equalizer that never drops a buffer.

The catch was immediate: there is **no hardware floating-point unit** on the target execution path. Writing textbook `double` RBJ biquads per stereo sample at 48 kHz forces every multiply-accumulate through software-emulated IEEE-754 routines. Even a simple 5-band cascade burns cycles fast enough to risk audio dropouts whenever the player also reads flash storage or refreshes the screen.

## why naive fixed-point breaks at +12 dB

My first integer prototype packed every biquad coefficient into a single uniform `Q30` format (`[-2.0, 2.0)`). That worked fine for gentle cuts and flat curves—and promptly blew up on a `+12 dB` bass shelf boost.

In a Direct Form I biquad normalized by `a0`:

```text
y[n] = b0·x[n] + b1·x[n-1] + b2·x[n-2] - a1·y[n-1] - a2·y[n-2]
```

When you boost a shelf or high-Q peaking band up to `+12 dB`, the forward gain `b0` can climb well above `2.0`, overflowing `Q30` before a single sample even enters the loop. Lowering every coefficient down to `Q28` avoids saturation, but throwing away two bits of precision on the feedback poles (`-a1`, `-a2`) pushes low-frequency filters at 60–120 Hz dangerously close to limit-cycle noise and pole drift near the unit circle.

## splitting the precision budget: Q28 + Q30

Factoring `b0` out of the feed-forward taps solves both constraints simultaneously:

| coefficient group | dynamic range | fixed format | reason |
| :--- | :--- | :--- | :--- |
| `b0` (forward gain) | up to `±8.0` | `Q28` | safe headroom for `+12 dB` shelf/peaking boosts |
| `b1/b0`, `b2/b0` | strictly `[-2, 2)` | `Q30` | two extra fractional bits for crisp zero placement |
| `-a1`, `-a2` (poles) | strictly `[-2, 2)` | `Q30` | preserves low-frequency stability at 48 kHz |
| intermediate MAC | 64-bit signed | `int64_t` | absorbs full product sum before final shift + saturate |

Every band configured to `0 dB` is bypassed completely before entering the per-sample loop. That means flat playback is **bit-exact**—zero rounding noise, zero unnecessary multiplies.

```c
static inline int32_t to_fixed(double v, int q) {
  double s = v * (double)(1ULL << q);
  s = (s < 0.0) ? (s - 0.5) : (s + 0.5);
  if (s >= 2147483647.0) return 2147483647;
  if (s <= -2147483648.0) return -2147483647;
  return (int32_t)s;
}

/* Per-sample Direct Form I step with 64-bit accumulator and Q30/Q28 shifts */
static inline int32_t biquad_step(biquad_q_t *f, int32_t x) {
  int64_t ff = ((int64_t)x << 30)
             + (int64_t)f->b1_norm * f->x1
             + (int64_t)f->b2_norm * f->x2;
  int64_t scaled = (ff >> 30) * f->b0_q28;
  int64_t fb = (int64_t)f->neg_a1_q30 * f->y1
             + (int64_t)f->neg_a2_q30 * f->y2;
  int64_t acc = (scaled >> 28) + (fb >> 30);
  int32_t y = clamp_i32(acc);
  f->x2 = f->x1; f->x1 = x;
  f->y2 = f->y1; f->y1 = y;
  return y;
}
```

## headroom, zero heap, and verifying the curves

Fixed-point precision means nothing if the user cranks three bands to `+9 dB` and clips the DAC output rail. Before updating the active filter bank, the player computes the peak positive boost across active bands and applies an automatic preamp attenuation multiplier in fixed-point ahead of stage one.

Two implementation rules kept the embedded audio loop predictable:

- **Zero dynamic allocation in the audio thread.** All filter state structs, ring buffers, and coefficient tables live in pre-allocated static memory. Control changes swap an atomic generation counter so the playback callback never blocks on a mutex.
- **Offline curve verification against floating-point reference.** Every quantized `Q28`/`Q30` filter bank is swept with an impulse response and compared in magnitude and phase against a `double`-precision RBJ reference at 48 kHz before shipping to the device.

## what this build taught me

Working without an FPU forced a habit that ended up shaping almost every project after it: **make the numeric invariant explicit in the type layout instead of hoping the runtime hides it.** Inspect the full architecture schematic in the [TempoTec V1 dossier](/#tempotec) or browse the C source and root firmware scripts in [tempotec-v1-multitool](https://github.com/Thundercok/tempotec-v1-multitool).
