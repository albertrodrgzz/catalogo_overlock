---
name: stitch-skills
description: Integrates Google Stitch design, build, and utility skills following the Agent Skills open standard. Use when generating UI designs, extracting design systems, or converting Stitch screens into production components.
---

# Stitch Design Skills

Collection of modular agent skills for **Google Stitch**, enabling design generation, design-system management, and component building.

## Quick Start

Connect Google Stitch via MCP (already available in Antigravity as `StitchMCP`) or explore the skill collection:

```bash
git clone --depth 1 https://github.com/google-labs-code/stitch-skills.git
```

## Procedural Workflow

1. **Design (`stitch-design`):** Generate screens from text prompts, manage design systems (`DESIGN.md`), and iterate on visual variants using `StitchMCP`.
2. **Build (`stitch-build`):** Convert approved Stitch screens and design tokens into clean, responsive frontend components.
3. **Utilities (`stitch-utilities`):** Apply helper workflows for asset handling, layout alignment, and design-to-code handoff.

## Tool Usage & Resources

- Use `StitchMCP` tools (`create_project`, `generate_screen_from_text`, `create_design_system_from_design_md`, `list_screens`, `get_screen`) when interacting with Stitch.
- Source repository: `https://github.com/google-labs-code/stitch-skills`
- Audit any external scripts before executing them.
