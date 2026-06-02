# Pilot Handoff Status

Generated at: 2026-06-02T20:41:49.221Z

This file records current handoff inputs that can be stated from local validation. It does not create restaurant sign-off evidence, staging secrets, real-device evidence, or account-cleanup confirmation.

## Summary

- Gate pass: 1
- Gate blocked: 4
- Strict readiness pass: 2
- Strict readiness warn: 0
- Strict readiness fail: 8

## Current Gate Status

| Gate | Status | Current input recorded | Evidence | Required next input |
| --- | --- | --- | --- | --- |
| Au Gascon restaurant sign-off | blocked | Au Gascon pilot CSV still contains placeholder or NEEDS_REVIEW rows; real restaurant sign-off is still required. Au Gascon full review sheet still has 145 open review markers; do not lock publication as real evidence yet. | docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv; docs/product/AU_GASCON_HUMAN_DECISION_INPUT.csv; docs/product/AU_GASCON_PILOT_REVIEW_REQUEST.md | Have owner, kitchen, and accounting reviewers replace placeholder rows with sourced decisions. |
| Staging strict readiness | blocked | 6 staging configuration blocker(s): database-url, test-database-url, app-url, e2e-base-url, auth-secret, email-provider. | pnpm run readiness:strict; docs/deployment/STAGING_READINESS.md; docs/deployment/CONFIG_REVIEW.md | Configure staging DATABASE_URL, TEST_DATABASE_URL, NEXT_PUBLIC_APP_URL, E2E_BASE_URL, AUTH_SECRET, and real email delivery outside the repo. |
| Real phone QR acceptance | blocked | Real-device QR evidence is still pending; browser/mobile smoke is not a substitute for the physical phone check. | docs/deployment/REAL_DEVICE_QR_ACCEPTANCE.md; pnpm run test:e2e:smoke | Run the QR flow on a real phone against the reviewed staging URL. |
| Production-style account cleanup | blocked | Staging account cleanup is pending; demo passwords and scoped users must be reviewed before handoff. | docs/security/STAGING_ACCOUNT_CLEANUP.md; docs/security/AUTH_HARDENING.md | Replace demo passwords and create scoped owner, waiter, and kitchen users. |
| Operations exception rehearsal | pass | Ops pressure test script and latest screenshots are present. | pnpm run test:e2e:ops-pressure; test-results/ops-pressure-staff.png; test-results/ops-pressure-kitchen.png | Run `DATABASE_URL=... pnpm run test:e2e:ops-pressure` against a disposable database. |

## Commands To Recheck

```bash
pnpm run pilot:handoff
pnpm run pilot:handoff:strict
pnpm run readiness:strict
```

## Blocked Gate Inputs

### Au Gascon restaurant sign-off

- Have owner, kitchen, and accounting reviewers replace placeholder rows with sourced decisions.
- Run `DATABASE_URL=... pnpm run menu:decisions:au-gascon -- --file docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv --dry-run`.
- Apply only after dry-run reports ready rows and no structured conflicts.

### Staging strict readiness

- Configure staging DATABASE_URL, TEST_DATABASE_URL, NEXT_PUBLIC_APP_URL, E2E_BASE_URL, AUTH_SECRET, and real email delivery outside the repo.
- Keep Stripe, POS, payment, deploy, release, and external AI provider variables unset for V1.
- Rerun `pnpm run readiness:strict` before sharing staging access.

### Real phone QR acceptance

- Run the QR flow on a real phone against the reviewed staging URL.
- Capture guest, staff, kitchen, served, close-session, and blocked-old-session evidence without secrets or customer personal data.
- Change the evidence document status to `PASSED_REAL_DEVICE` only after the manual run completes.

### Production-style account cleanup

- Replace demo passwords and create scoped owner, waiter, and kitchen users.
- Confirm disabled users cannot log in or call staff/admin APIs.
- Confirm session revoke, trust state, MFA setup, reset, and invitation flows do not expose raw secrets.

## Safe-To-Input Now

- Ops pressure screenshot evidence paths.
- Current blocker descriptions.
- Commands to re-run.
- Pending status markers for items requiring real-world completion.

## Do Not Input Without Real Evidence

- `PASSED_REAL_DEVICE`
- `CONFIRMED` for staging account cleanup
- `--apply` for Au Gascon CSV decisions
- Real staging secrets or database URLs inside repository files
- Any payment, POS, deploy, release, receipt, invoice, or external AI provider credentials
