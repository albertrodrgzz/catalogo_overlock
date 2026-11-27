---
name: emilkowalski-skills
description: Applies senior design-engineering and animation principles (easing curves, duration, choreography, performance, mobile-native polish, and UI stress-testing). Use when building, reviewing, or optimizing UI animations, micro-interactions, and responsive interfaces.
---

# Design Engineering & Animation Skills

Curated design-engineering and motion rules for building crisp, high-craft user interfaces and fluid animations.

## Quick Start

Install the full skill pack via `npx skills`:

```bash
npx skills@latest add emilkowalski/skills
```

## Procedural Workflow

1. **Choose the Right Easing & Duration:** Use `ease-out` for enter animations, `ease-in` for exits, and keep micro-interactions fast (typically 150–300ms).
2. **Animate Compositor Properties:** Prefer `transform` and `opacity` to avoid layout thrashing and dropped frames.
3. **Choreograph Deliberately:** Coordinate what leads, what follows, and what stays still; remove unnecessary animations (e.g., fade-ins on every section or delays on every tooltip).
4. **Polish Mobile-Native Details:** Fix sticky hover states, tap highlight flashes, `100vh` issues, input zoom, and safe areas.
5. **Stress-Test (`break-ui`):** Test layouts with worst-case data: long names, empty lists, huge counts, and single-letter labels.

## Tool Usage & Resources

- Source repository: `https://github.com/emilkowalski/skills`
- Reference catalog: `https://aiforui.dev/skills`
- Audit any external CLI commands before running them.
