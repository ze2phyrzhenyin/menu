---
name: smart-menu-data-model
description: Use this skill when designing or reviewing Smart Menu Prisma schema, tax rates, allergens, order snapshots, table sessions, translations, and restaurant scoping. Do not use it for UI-only work, payment integration, or POS integration. Key trigger scenarios include "Prisma schema", "菜品和订单 schema", and "tax snapshot".
---

# smart-menu-data-model

## Goal

Design a restaurant-scoped data model that supports multilingual menu, allergens, cents pricing, tax snapshots, explicit payment status, and table sessions.

## Trigger examples

- "设计 Prisma 菜品和订单 schema"
- "检查 tax snapshot 和 allergens"
- "补 table session 数据模型"

## Do not use when

- The request is UI-only.
- The request asks to activate online payment, POS, or AI integrations.

## Workflow

1. Inspect schema, docs, and order flow requirements.
2. Confirm `restaurantId` scoping for multi-store readiness.
3. Verify cents pricing and `TaxRate` decimal usage.
4. Verify `OrderItem` snapshots for name, unit price, tax rate, and tax amount.
5. Verify allergens and translations are structured.
6. Confirm payment status is explicit, not boolean.

## Boundaries

- Do not modify unrelated files.
- Do not add production dependencies unless explicitly approved.
- Do not execute destructive git commands.
- Do not read, print, commit, or otherwise expose secrets.
- Do not push, create PRs, merge, release, or deploy unless explicitly approved.
- Do not activate payment, POS, receipt, invoice, or AI flows.

## Required output

- Schema summary.
- Files changed or reviewed.
- Snapshot and allergen decision.
- Tests or validation commands.
- Risks and next action.
