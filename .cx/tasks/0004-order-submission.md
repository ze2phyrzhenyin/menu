# Task 0004: Order Submission

- intent: feature
- suggested skill: smart-menu-order-flow
- priority: high

## Goal

Submit orders and show guest order status.

## Acceptance criteria

- Backend revalidates table session, sold-out state, price, tax rate, and modifiers.
- Order items save name, price, tax rate, and tax amount snapshots.
- Order status log is created.

## Verification

- Tests for closed session, sold-out item, and changed price.