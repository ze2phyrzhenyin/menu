---
name: smart-menu-order-flow
description: Use this skill when implementing or reviewing QR table entry, cart submission, waiter confirmation, kitchen status, sold-out validation, and guest order status. Do not use it for payment, POS, admin-only CRUD, or broad UI review. Key trigger scenarios include "扫码下单", "订单提交", and "厨房状态".
---

# smart-menu-order-flow

## Goal

Build a safe ordering loop from QR table session through order submission, staff confirmation, kitchen status, and guest status.

## Trigger examples

- "实现客人扫码下单流程"
- "服务员确认订单"
- "厨房状态更新"

## Do not use when

- The user asks for admin menu CRUD only.
- The request asks for online payment, POS, or complex AI.

## Workflow

1. Inspect routes, services, repositories, and data model.
2. Keep core rules in server services.
3. Revalidate table session, sold-out state, price, tax, and modifiers server-side.
4. Save order snapshots and status logs.
5. Add tests for closed sessions, sold-out changes, price changes, and invalid transitions.

## Boundaries

- Do not modify unrelated files.
- Do not add production dependencies unless explicitly approved.
- Do not execute destructive git commands.
- Do not read, print, commit, or otherwise expose secrets.
- Do not push, create PRs, merge, release, or deploy unless explicitly approved.
- Do not trust client-submitted price, tax, sold-out, or session state.

## Required output

- Flow summary.
- Files changed.
- Server-side validation covered.
- Tests and commands.
- Risks and next action.
