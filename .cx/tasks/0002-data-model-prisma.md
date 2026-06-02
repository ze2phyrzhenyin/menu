# Task 0002: Data Model And Prisma

- intent: feature
- suggested skill: smart-menu-data-model
- priority: high

## Goal

Implement and review the complete schema and seed data.

## Acceptance criteria

- Schema has orders, allergens, tax snapshots, payment status, reserved POS, AI, and receipt structures.
- All money is stored as cents.
- Multi-restaurant scoping uses `restaurantId`.

## Verification

- `pnpm run db:generate`
- focused schema tests when available