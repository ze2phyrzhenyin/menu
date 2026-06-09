---
name: smart-menu-ui-motion
description: Use this skill when planning, researching, implementing, or reviewing Smart Menu frontend interaction motion and page animation, including web inspiration research, motion tokens, reduced-motion accessibility, guest menu/cart/order status, staff, kitchen, and admin UI motion. Do not use it for payment, POS, AI, backend data model, or visual polish that changes menu facts.
---

# smart-menu-ui-motion

## Goal

Turn external UI inspiration into guarded, repeatable Smart Menu interaction work: research first, record evidence, adapt patterns without copying, implement scoped motion, and verify with tests and screenshots.

## Trigger examples

- "前端页面动画"
- "交互动效优化"
- "UI 灵感调研"
- "把网上好看的菜单交互整理后实现"
- "mobile menu motion"
- "cart drawer animation"
- "staff/kitchen board interaction motion"

## Boundaries

- Do not implement payment, POS, receipt, invoice, deployment, or AI features.
- Do not change price, tax, allergen, sold-out, table-session, order snapshot, or authorization rules.
- Do not copy proprietary UI source code, image assets, illustrations, brand identity, or copyrighted page layouts.
- Do not add production dependencies unless the user explicitly approves a separate design task.
- Do not hide or delay critical text: price, allergens, sold-out state, table context, no-online-payment notice, order status, and staff/kitchen irreversible actions must remain visible.
- Motion must respect `prefers-reduced-motion`.

## Workflow

1. Run `pnpm run ui:motion:inventory` to inspect current surfaces and existing motion.
2. Run `pnpm run ui:motion:research` to produce the repeatable research brief from `docs/product/UI_MOTION_RESEARCH_QUERIES.json`.
3. Use web/search tooling to gather sources from the brief. Record every candidate in a research ledger before implementation.
4. Run `pnpm run ui:motion:research:check -- --ledger <path>` against the completed ledger.
5. Read `docs/product/UI_MOTION_SYSTEM.md` and implement only allowed motion primitives.
6. Run `pnpm run ui:motion:check`, `pnpm run typecheck`, and focused UI tests. For guest/order changes, also run the relevant order/pricing tests.
7. Capture browser evidence for changed UI states when the change is visual or interactive.

## Research ledger rules

Each source entry must include:

- Source URL and source type.
- Query ID from `UI_MOTION_RESEARCH_QUERIES.json`.
- Pattern name and why it helps this Smart Menu surface.
- Component paths where the pattern may be adapted.
- Accessibility notes that explicitly cover reduced motion.
- Copyright risk and final decision: `adopt`, `adapt`, or `reject`.

Adopt means use the general interaction principle. Adapt means reshape the pattern to Smart Menu constraints. Reject means preserve the reason in the ledger and do not implement it.

## Agent roles

- Research agent: searches approved source categories and writes the ledger only.
- Motion implementation agent: changes scoped React/CSS files using approved ledger entries and motion tokens.
- Review agent: verifies reduced motion, critical information visibility, and Smart Menu domain boundaries.

These roles can be run by Codex sub-agents or by one Codex session, but their artifacts must stay separate: research ledger first, implementation diff second, verification report last.

## Required output

- Files reviewed or changed.
- Research ledger path or a note that implementation did not require new research.
- Tests and motion checks run.
- UI/domain risks, especially around allergens, sold-out state, table context, no-payment boundary, and staff/kitchen action clarity.
