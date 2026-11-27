# Deployment Configuration Review

This checklist prepares staging manually. It does not itself deploy, release, push, create PRs, or upload secrets. Vercel demo/staging deployments are governed by the explicit target plus `--yes` gates in `AGENTS.md`.

## Required Environment Variables

- `DATABASE_URL`: staging PostgreSQL connection string managed by the hosting provider.
- `NEXT_PUBLIC_APP_URL`: public staging origin.
- `AUTH_SECRET`: strong random value, at least 32 bytes, distinct from development.
- `EMAIL_PROVIDER`: `resend` for staging email rehearsal, `console` or `outbox` for local/test.
- `EMAIL_FROM`: verified sender for invitation and password reset email.
- `RESEND_API_KEY`: staging-only transactional email key.
- `STORAGE_PROVIDER`: `local` until image upload is designed.
- `SENTRY_DSN`: optional, no user secrets in breadcrumbs.

Optional disposable public demo variable:

- `DEMO_SEED_PASSWORD`: only for seeding scoped throwaway users in a self-test public demo. Must not be the local demo password.
- `NEXT_PUBLIC_DEMO_LOGIN_PASSWORD`: only for showing the same self-test public demo password in the browser. It is intentionally exposed to browsers, must match `DEMO_SEED_PASSWORD`, must not be the local demo password, and must not be used for restaurant staging or production data.

Planned passkey variables, not active until WebAuthn is implemented:

- `WEBAUTHN_RP_ID`
- `WEBAUTHN_RP_NAME`
- `WEBAUTHN_ORIGIN`
- `WEBAUTHN_TIMEOUT_MS`

## Forbidden Configuration

- Do not commit `.env`.
- Do not use demo passwords in staging.
- Do not reuse development `AUTH_SECRET`.
- Do not configure Stripe, POS, AI provider keys, release tokens, committed deploy tokens, or production payment credentials for v1.
- Do not run integration tests against shared staging data.

## Database Backup And Rollback

Before a manual staging migration:

1. Confirm the migration SQL was reviewed.
2. Create or verify a provider-level database backup.
3. Record the migration names being applied.
4. Run migration replay on a disposable staging-like database first.
5. Apply to staging only after backup confirmation.
6. Run smoke validation.

Rollback is provider/manual only for now. This repository intentionally does not implement automated rollback, merge, or release commands.

## Demo Password Gate

Before sharing staging:

1. Replace seeded demo passwords.
2. Create scoped owner/manager/waiter/kitchen accounts.
3. Verify `assertSafeRuntimeConfig` blocks the demo password in production-style runtime.
4. Confirm disabled users cannot log in or call staff/admin APIs.

## Manual Review Evidence

Capture these before a staging handoff:

- Migration replay output.
- `pnpm run typecheck`, `pnpm run test`, integration, E2E, lint, and build results.
- Auth rehearsal notes for invitation, reset, MFA, recovery codes, session trust, session revoke, and logout.
- Admin audit screenshots showing before/after summaries without secrets.
- Guest/staff/kitchen screenshots at mobile/tablet sizes.

## Stop Conditions

- Missing backup.
- Migration drift.
- Demo password accepted in production-style runtime.
- Any raw token, password, MFA secret, IP, or user-agent in logs/audit/email metadata.
- Any live Stripe/POS/AI/release configuration, or deployment configuration outside the `AGENTS.md` gates, appearing in staging.
