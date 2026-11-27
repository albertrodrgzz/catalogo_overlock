---
name: impeccable
description: Provides a structured design vocabulary (bolder, quieter, polish, critique, audit, harden) and deterministic slop-detection rules for reviewing and refining UI. Use when critiquing, auditing, polishing, or iterating on existing web interfaces.
---

# Impeccable

A design vocabulary and deterministic quality detector for steering, reviewing, and hardening user interfaces.

## Quick Start

Run the deterministic slop detector on a source directory or live URL:

```bash
npx impeccable detect src/
```

## Procedural Workflow

1. **Establish Context:** Document product goals (`PRODUCT.md`) and visual system (`DESIGN.md`) so every iteration stays on-brand.
2. **Steer Direction:** Use targeted moves on specific components rather than whole pages:
   - `bolder` / `quieter` / `distill` / `colorize` / `typeset` / `layout` / `animate` / `delight`
3. **Review & Audit:**
   - **Critique:** Score the UI against usability heuristics and rank fixes.
   - **Audit:** Check accessibility, performance, theming, and responsiveness (ranked P0–P3).
4. **Finish & Harden:** Run `polish`, `harden` (errors, i18n, overflow, edge cases), `clarify`, `adapt`, and `optimize` before shipping.

## Tool Usage & Resources

- Source repository: `https://github.com/pbakaus/impeccable`
- Documentation: `https://impeccable.style/docs`
- Audit any CLI or live-mode scripts before executing them in your workspace.
