---
title: verified document intake and explicit abstain gates
date: 2026-12-09
tags: verification, symbolic, python
demo: doc-intake
arc: symbolic & verification
stage: frozen
takeaway: guessing silently on a 1-digit ID typo is always worse than abstaining loudly with a proof
description: separating probabilistic OCR extraction from deterministic CCCD, MST mod-11, and Vietnamese amount-in-words verifiers.
---

When an OCR model or vision-language pipeline misreads a single digit on a scanned Vietnamese citizen ID or invoice tax code, it rarely looks broken. A `3` misread as an `8` inside a 12-digit number still looks completely plausible to a human skimming a table—until payroll, tax filing, or onboarding fails downstream.

**Verified Document Intake** (`verified-document-intake`) was built around one stubborn rule: **probabilistic extractors are allowed to propose candidates, but only deterministic mathematical verifiers are allowed to emit `ACCEPT`.** If any structural invariant fails, the pipeline must return `ABSTAIN` with the exact broken rule so a human reviewer sees it immediately.

## the three administrative invariants

Vietnamese administrative forms actually carry strong mathematical redundancy that raw LLM prompts routinely ignore:

| field | deterministic invariant enforced |
| :--- | :--- |
| **CCCD (12-digit citizen ID)** | valid 3-digit province prefix (`001–096`), valid century + gender digit (`0–9`), consistent 2-digit birth year |
| **MST (10-digit tax code)** | weighted modulo-11 check digit over the first 9 digits; exact match on digit 10 |
| **amount in words (Vietnamese)** | deterministic parser converting Vietnamese currency prose (*một triệu hai trăm nghìn đồng*) back into exact integer VND and asserting equality with the numeric invoice total |

## weighted mod-11 check digit verification

The Vietnamese tax code (`MST`) check digit is a textbook example of an invariant that should never be delegated to a language model. Multiplying the first nine digits by the fixed weight vector `[31, 29, 23, 19, 17, 13, 7, 5, 3]` and checking the residue modulo 11 catches every single-digit transcription error and almost all adjacent digit transpositions instantly:

```python
MST_WEIGHTS = (31, 29, 23, 19, 17, 13, 7, 5, 3)

def verify_mst(raw: str) -> dict:
    digits = "".join(ch for ch in raw if ch.isdigit())
    if len(digits) not in (10, 13):
        return {"verdict": "ABSTAIN", "reason": "invalid_length"}
    core = [int(d) for d in digits[:10]]
    weighted = sum(d * w for d, w in zip(core[:9], MST_WEIGHTS))
    expected = 10 - (weighted % 11)
    if expected != core[9]:
        return {
            "verdict": "ABSTAIN",
            "reason": f"checksum_mismatch(expected={expected}, got={core[9]})",
        }
    return {"verdict": "ACCEPT", "normalized": digits}
```

## knowing when to freeze scope

Early on, it was tempting to bolt on heuristic OCR post-correction—trying to guess whether a failed checksum meant a blurry `5` should become a `6`. I deliberately rejected that path and **froze the repository** around pure verification.

The moment a verifier starts silently mutating extracted IDs to make a checksum pass, it stops being a verifier and becomes another source of silent corruption. Keeping the contract strictly binary (`ACCEPT` with structured proof vs. `ABSTAIN` with failure reason) makes the component composable inside any downstream intake pipeline without hiding risk.

Inspect the [Verified Document Intake dossier](/#doc-intake) or view the frozen validator suite in [verified-document-intake](https://github.com/Thundercok/verified-document-intake).
