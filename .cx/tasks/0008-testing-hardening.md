# Task 0008: Testing And Hardening

- intent: test_writer
- suggested skill: test-writer
- priority: medium

## Goal

Add tests for ordering edge cases and launch readiness.

## Acceptance criteria

- Duplicate submit, sold-out changes, price changes, permissions, weak network, and status consistency are covered.
- Readiness command has no fatal failures.

## Verification

- `pnpm run typecheck`
- `pnpm run test`