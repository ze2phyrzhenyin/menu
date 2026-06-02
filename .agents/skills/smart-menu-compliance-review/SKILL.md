---
name: smart-menu-compliance-review
description: Use this skill for read-only engineering review of Smart Menu allergen display, TVA snapshots, payment boundary, receipt reservations, and AI privacy boundaries. Do not use it as legal advice or for implementing payment/POS/AI. Key trigger scenarios include "过敏原", "TVA", "合规预留", and "AI 隐私".
---

# smart-menu-compliance-review

## Goal

Review product and engineering compliance risks without giving legal advice.

## Trigger examples

- "检查法国过敏原和 TVA 预留"
- "审查 payment boundary"
- "看 AI 隐私风险"

## Do not use when

- The user asks for formal legal advice.
- The task asks to activate payment, POS, electronic receipt, or AI workflows.

## Workflow

1. Stay read-only unless explicitly asked for docs edits.
2. Check allergen data is specific and guest-visible.
3. Check tax rates and order item tax snapshots.
4. Check payment and POS are out of v1 execution scope.
5. Check AI reservations do not call external AI or invent menu data.

## Boundaries

- Do not modify unrelated files.
- Do not add production dependencies unless explicitly approved.
- Do not execute destructive git commands.
- Do not read, print, commit, or otherwise expose secrets.
- Do not push, create PRs, merge, release, or deploy unless explicitly approved.
- Do not present engineering notes as legal advice.

## Required output

- Findings by severity.
- Evidence and affected files.
- Product boundary decision.
- Docs decision.
- Risks and next action.
