---
name: smart-menu-admin-crud
description: Use this skill when building or reviewing Smart Menu admin CRUD for categories, menu items, translations, prices, tax rates, allergens, tables, QR codes, staff, sold-out state, and recommendations. Do not use it for payment, POS, guest order flow, or kitchen workflow. Key trigger scenarios include "后台菜品管理" and "admin menu management".
---

# smart-menu-admin-crud

## Goal

Build admin maintenance surfaces and APIs for structured restaurant menu and operating data.

## Trigger examples

- "实现后台菜品管理"
- "管理桌台二维码"
- "维护过敏原和税率"

## Do not use when

- The request is primarily guest order submission or kitchen status.
- The user asks to integrate payment or POS.

## Workflow

1. Inspect admin routes, services, repositories, and schema.
2. Keep restaurant scoping and role checks explicit.
3. Validate prices as cents and tax rate references.
4. Keep allergens, translations, sold-out, and recommendation flags structured.
5. Add focused CRUD and validation tests.

## Boundaries

- Do not modify unrelated files.
- Do not add production dependencies unless explicitly approved.
- Do not execute destructive git commands.
- Do not read, print, commit, or otherwise expose secrets.
- Do not push, create PRs, merge, release, or deploy unless explicitly approved.
- Do not activate payment or POS settings.

## Required output

- Admin scope summary.
- Files changed.
- Validation rules.
- Tests and commands.
- Risks and next action.
