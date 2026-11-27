# Staging Readiness

This project does not deploy automatically. These notes prepare a guarded staging or public demo deployment that may be run only after an explicit user message names the target and includes `--yes`.

## Required Gates

- `pnpm run db:generate`
- `pnpm run pilot:handoff:strict`
- `pnpm run readiness:strict`
- `pnpm run typecheck`
- `pnpm run test`
- `pnpm run test:integration` with `TEST_DATABASE_URL`
- `pnpm run test:e2e` with `DATABASE_URL` against a disposable local E2E database
- `pnpm run test:e2e:ops-pressure` with `DATABASE_URL` against a disposable local E2E database
- `pnpm run test:e2e:au-gascon` with `DATABASE_URL` against a disposable local Au Gascon E2E database
- `pnpm run test:e2e:smoke` with `E2E_BASE_URL` against a running local or staging-like app
- `pnpm run lint`
- `pnpm run build`
- Manual mobile smoke test on guest, staff, kitchen, and admin screens
- Manual migration review using `docs/deployment/MIGRATION_STRATEGY.md`
- Manual auth review using `docs/security/AUTH_HARDENING.md`
- Deployment configuration review using `docs/deployment/CONFIG_REVIEW.md`
- Passkey design review using `docs/security/WEBAUTHN_PASSKEY_DESIGN.md` before any WebAuthn implementation starts
- Manual auth rehearsal using `docs/deployment/STAGING_RUNBOOK.md`
- Current pilot handoff status recorded in `docs/deployment/PILOT_HANDOFF_STATUS.md`
- Latest test delivery candidate report recorded in `docs/deployment/DELIVERY_CANDIDATE_REPORT.md`
- Real phone QR acceptance using `docs/deployment/REAL_DEVICE_QR_ACCEPTANCE.md`
- Staging account cleanup using `docs/security/STAGING_ACCOUNT_CLEANUP.md`

## Environment

Use `.env.staging.example` as a checklist only. Do not commit real secrets.

Run `pnpm run readiness:strict` before sharing staging access. It is expected to fail while demo credentials, local email delivery, placeholder `AUTH_SECRET`, shared test database URLs, or unfinished Au Gascon review sheets remain.
Run `pnpm run pilot:handoff:strict` before handoff. It is expected to fail until restaurant sign-off, staging configuration, real-device QR evidence, account cleanup, and operations exception rehearsal are complete.

- `DATABASE_URL` must point to a staging PostgreSQL database.
- `NEXT_PUBLIC_APP_URL` must point to the staging web origin.
- `AUTH_SECRET` must be a strong random secret before MFA is enabled.
- Passkey/WebAuthn variables are placeholders only until WebAuthn is implemented; if enabled later, `WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN` must match the staging domain exactly.
- `EMAIL_PROVIDER=resend`, `EMAIL_FROM`, and `RESEND_API_KEY` must be configured before invitation or password reset delivery is expected.
- Staff/admin users must be seeded or created with scoped restaurant roles.
- Demo passwords must be replaced before staging is shared.
- For a disposable public demo that should be self-testable, set `DEMO_SEED_PASSWORD` and `NEXT_PUBLIC_DEMO_LOGIN_PASSWORD` to the same non-local value outside the repo before seeding and building. `NEXT_PUBLIC_DEMO_LOGIN_PASSWORD` is intentionally visible in the browser; do not use it for restaurant staging, production, or any real data.
- Do not create `.env` from automation. Real values belong in the hosting provider or local developer environment.

## Manual Checks

1. Seed staging data or import a restaurant dataset.
2. Open `/fr/r/au-gascon/t/T01` on a mobile device.
3. Submit a test order without any payment action.
4. Log in as waiter and accept/reject orders.
5. Log in as kitchen and move orders through preparing/ready.
6. Log in as owner/manager and verify menu, sold-out, QR, table, and user views.
7. Change the initial password for every seeded or manually created user.
8. Confirm disabled users cannot perform staff/admin actions.
9. Confirm session revocation works and expired sessions show a sign-in prompt.
10. Confirm audit log entries are written for admin category, table, menu item, and user mutations.
11. Confirm invitation email, password reset, MFA setup, recovery codes, MFA login, and logout flows on staging.
12. Confirm no raw invitation tokens, reset tokens, MFA secrets, session tokens, or passwords appear in audit logs or email delivery metadata.
13. Confirm no Stripe, POS, AI, receipt, invoice, merge, release, or automatic deployment path is enabled.
14. Confirm deployment configuration has no real payment provider keys, POS keys, AI keys, release tokens, or committed deploy tokens.
15. Confirm any Vercel deployment protection, bypass-token requirement, missing database, or missing environment variable is documented before sharing the demo URL.

## Rollback

Staging rollback should be handled by the hosting provider and database backup policy. This repository does not implement automatic rollback, release, or deployment automation.
