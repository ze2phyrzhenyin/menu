# Migration Strategy

This project does not deploy or migrate databases automatically. Database changes must be reviewed and applied manually.

## Local Development

Use `db:push` only for disposable local databases while the model is still changing quickly:

```bash
DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_dev" pnpm run db:push
DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_dev" pnpm run db:seed
```

Do not point local `db:push` at staging or production.

## Integration Test Database

Use a disposable PostgreSQL database:

```bash
createdb smart_menu_mvp_test
DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_test" pnpm run db:push
TEST_DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_test" pnpm run test:integration
```

Integration tests truncate application tables and must never run against shared staging or production data.

## Formal Migration Path

The current initial migration is:

- `prisma/migrations/20260527230000_initial_smart_menu/migration.sql`
- `prisma/migrations/20260527231000_auth_hardening/migration.sql`
- `prisma/migrations/20260527232000_recovery_codes_rate_limits/migration.sql`
- `prisma/migrations/20260527233000_session_device_and_order_idempotency/migration.sql`
- `prisma/migrations/20260528001000_session_trust_review/migration.sql`
- `prisma/migrations/20260528082000_menu_compliance_review/migration.sql`
- `prisma/migrations/20260528123000_menu_publications/migration.sql`
- `prisma/migrations/20260530145000_recommendation_feedback/migration.sql`

The auth hardening migration adds invitation, password reset, MFA, and email delivery tables. It was replayed from scratch on a disposable local PostgreSQL database with `prisma migrate deploy`, then seeded successfully.
The recovery/rate-limit migration adds hashed MFA recovery codes and hashed-key auth rate limits. It was replayed from scratch on a disposable local PostgreSQL database with `prisma migrate deploy`, then seeded successfully.
The session/idempotency migration adds hashed session metadata and `Order.clientRequestId` uniqueness per table session. It was replayed from scratch on a disposable local PostgreSQL database with `prisma migrate deploy`, then seeded successfully.
The session trust migration adds session trust/risk review fields.
The menu compliance review migration adds restaurant review state for allergens, dietary tags, and TVA.
The menu publications migration adds immutable locked menu snapshots and publish-gate evidence exports.
The recommendation feedback migration adds structured feedback and reporting for the reserved recommendation assistant.
Before staging, replay the full migration chain from scratch on a disposable local PostgreSQL database with `prisma migrate deploy`, then seed successfully.

Before staging:

1. Generate a reviewed Prisma migration with `pnpm run db:migrate` against a local development database when schema changes continue.
2. Inspect the generated SQL for destructive operations.
3. Run `pnpm run db:generate`, `pnpm run typecheck`, `pnpm run test`, and integration tests with `TEST_DATABASE_URL`.
4. Back up the staging database.
5. Apply migrations to staging manually with Prisma's deploy command from the deployment environment.
6. Run the staging smoke checklist from `STAGING_READINESS.md` and auth rehearsal from `STAGING_RUNBOOK.md`.

Do not run release, force-push, or PR creation commands from this project. Vercel demo/staging deployments are governed by the explicit target plus `--yes` gates in `AGENTS.md`; database migrations remain manual and require backup review.

## Data Safety Rules

- Money remains integer cents.
- `TaxRate.rate` remains Decimal.
- `OrderItem` snapshots must never be dropped without a replacement migration plan.
- Payment, POS, receipt, invoice, and AI tables are inactive reservations until explicit future design work.
- Demo passwords must not reach staging.
- Integration and Playwright E2E databases are disposable only.
- `Order.clientRequestId` and its table-session uniqueness guard must not be removed without replacing duplicate-submit protection.
- Auth sessions must store only hashed UA/IP fingerprints, never raw user-agent or IP values.
- Session trust/risk fields are review aids only; they must not bypass MFA, password, role, restaurant scope, or disabled-user checks.
