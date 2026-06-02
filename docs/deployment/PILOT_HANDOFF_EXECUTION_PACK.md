# Pilot Handoff Execution Pack

This pack prepares a restaurant pilot handoff. It does not deploy, release, push, connect payment, connect POS, activate external AI, or create real restaurant sign-off evidence.

## Status Command

Run the handoff report before sharing staging access:

```bash
pnpm run pilot:handoff
pnpm run pilot:handoff:strict
pnpm run pilot:handoff:write
```

`pilot:handoff` prints the current pass/blocked status for:

- Au Gascon restaurant sign-off.
- Staging strict readiness.
- Real phone QR acceptance.
- Production-style account cleanup.
- Operations exception rehearsal.

`pilot:handoff:strict` exits non-zero while any gate remains blocked.
`pilot:handoff:write` refreshes the local status file with the latest safe-to-record gate inputs.

Record the current local handoff state in:

```text
docs/deployment/PILOT_HANDOFF_STATUS.md
```

Record the latest test delivery candidate result in:

```text
docs/deployment/DELIVERY_CANDIDATE_REPORT.md
```

## 1. Restaurant Sign-Off

Required files:

- `docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv`
- `docs/product/AU_GASCON_HUMAN_DECISION_INPUT.csv`
- `docs/product/AU_GASCON_PILOT_REVIEW_REQUEST.md`

Dry-run the returned pilot CSV first:

```bash
DATABASE_URL="postgresql://..." pnpm run menu:decisions:au-gascon -- --file docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv --dry-run
```

Do not use `--apply` until the owner, kitchen, and accounting rows have real reviewer names, roles, source notes, `CONFIRMED` statuses, and no structured conflicts.

## 2. Staging Strict Readiness

Configure outside the repository:

- `DATABASE_URL`
- `TEST_DATABASE_URL`
- `NEXT_PUBLIC_APP_URL`
- `E2E_BASE_URL`
- `AUTH_SECRET`
- `EMAIL_PROVIDER=resend`
- `EMAIL_FROM`
- `RESEND_API_KEY`

Then run:

```bash
pnpm run readiness:strict
```

Keep Stripe, POS, payment, deploy, release, and external AI provider keys unset for V1.

## 3. Real Phone QR Acceptance

Use `docs/deployment/REAL_DEVICE_QR_ACCEPTANCE.md`.

The status must remain `PENDING_REAL_DEVICE` until a real phone browser completes the QR flow against a reviewed staging URL.

## 4. Account Cleanup

Use `docs/security/STAGING_ACCOUNT_CLEANUP.md`.

The status must remain `PENDING_STAGING_ACCOUNTS` until staging accounts, demo-password replacement, disabled-user blocking, session revoke, reset, invitation, and MFA checks are confirmed.

## 5. Operations Exception Rehearsal

Run against a disposable local database:

```bash
DATABASE_URL="postgresql://..." pnpm run test:e2e:ops-pressure
```

Review:

- `test-results/ops-pressure-staff.png`
- `test-results/ops-pressure-kitchen.png`

Confirm dense queues remain readable, allergen warnings are visible, disabled actions are clear, and search/sort controls work.

## Stop Conditions

- `pnpm run pilot:handoff:strict` reports any blocked gate.
- Real restaurant review rows still contain placeholders or `NEEDS_REVIEW`.
- `pnpm run readiness:strict` fails.
- Real phone QR evidence is not completed.
- Staging account cleanup is not confirmed.
- Any payment, POS, receipt, invoice, release, deploy, or external AI path is enabled.
