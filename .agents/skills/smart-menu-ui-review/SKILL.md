---
name: smart-menu-ui-review
description: Use this skill when reviewing Smart Menu guest mobile menu, staff, kitchen, and admin UI for usability and domain correctness. Do not use it for backend schema work, payment/POS integration, or generic visual polish. Key trigger scenarios include "移动端菜单 UI", "staff UI", and "kitchen UI".
---

# smart-menu-ui-review

## Goal

Review mobile and operations UI for clear language, table context, allergen visibility, sold-out state, cart state, and order status visibility.

## Trigger examples

- "审查移动端菜单 UI"
- "看 staff 页面是否清楚"
- "检查厨房界面"

## Do not use when

- The task is pure data model design.
- The user asks for payment, POS, or AI implementation.

## Workflow

1. Review guest, staff, kitchen, and admin pages in scope.
2. Check locale switching and visible `fr`, `en`, `zh` labels.
3. Check table number, allergens, sold-out state, cart, and order status visibility.
4. Check staff/kitchen actions are understandable and irreversible actions are clear.
5. Report only actionable UI risks and domain issues.

## Boundaries

- Do not modify unrelated files.
- Do not add production dependencies unless explicitly approved.
- Do not execute destructive git commands.
- Do not read, print, commit, or otherwise expose secrets.
- Do not push, create PRs, merge, release, or deploy unless explicitly approved.
- Do not invent menu items, prices, or allergen claims.

## Required output

- UI findings by severity.
- Screens or files reviewed.
- Domain risks.
- Tests or manual checks.
- Next action.
