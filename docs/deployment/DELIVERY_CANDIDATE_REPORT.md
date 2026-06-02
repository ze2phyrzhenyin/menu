# Delivery Candidate Report

Date: 2026-06-02

Status: TEST_DELIVERY_CANDIDATE_READY

This report covers a local test/synthetic delivery candidate. It is not a production launch approval, not a real restaurant sign-off, not real staging evidence, and not real phone acceptance evidence.

## Delivery Decision

The project is ready to package as a local MVP / technical demo / test delivery candidate.

The project is not ready for real restaurant staging handoff or live pilot service until the blocked gates below are completed with real evidence.

## Scope Covered

- Guest QR ordering flow.
- Server-side order validation for table session, sold-out state, price, TVA, and structured modifiers.
- Staff accept/reject/served/cancel/table-close operations.
- Kitchen preparing/ready operations.
- Public order status without internal status logs.
- Admin menu review, publish gate, immutable publication snapshots, QR print readiness, users, tables, audit, and basic reports.
- Au Gascon local menu import and CSV decision dry-run path.
- Synthetic CSV decision workflow.
- Dense staff/kitchen queue pressure rehearsal.
- V1 boundary: no real payment, Stripe, POS, receipt/invoice, deploy/release, or external AI provider activation.

## Validation Results

| Check | Result | Notes |
| --- | --- | --- |
| `pnpm run typecheck` | pass | TypeScript passed. |
| `pnpm run lint` | pass | No ESLint warnings or errors. |
| `pnpm run test` | pass | 144 passed, 35 integration tests skipped without `TEST_DATABASE_URL`. |
| `pnpm run build` | pass | Next.js production build completed. |
| `TEST_DATABASE_URL=... pnpm run test:integration` | pass after DB schema preparation | Initial run failed because the disposable DB had no schema. After `DATABASE_URL=... pnpm prisma db push --force-reset --skip-generate`, 35 integration tests passed. |
| `DATABASE_URL=... pnpm run test:e2e:ops-pressure` | pass | Multi-table dense queue E2E passed and refreshed staff/kitchen screenshots. |
| `E2E_BASE_URL=... pnpm run test:e2e:smoke` | pass | Guest-to-served-and-closed API/browser smoke passed; old closed session returned 409. |
| Au Gascon synthetic pilot CSV dry-run | pass | 10 ready, 0 blocked, no writes. |
| Au Gascon real pilot CSV dry-run | expected blocked | 0 ready, 10 blocked, no writes. Rows still need real kitchen/accounting/owner decisions. |
| `pnpm run readiness` | pass with warnings | Local readiness reports 3 pass, 7 warn, 0 fail. |
| `pnpm run readiness:strict` | expected blocked | 2 pass, 0 warn, 8 fail because real staging env and sign-off are missing. |
| `pnpm run pilot:handoff:write` | pass, with blocked handoff gates | Handoff status refreshed at `docs/deployment/PILOT_HANDOFF_STATUS.md`; current handoff is 1 pass, 4 blocked. |

## Evidence Files

- `docs/deployment/PILOT_HANDOFF_STATUS.md`
- `docs/deployment/PILOT_HANDOFF_EXECUTION_PACK.md`
- `docs/deployment/REAL_DEVICE_QR_ACCEPTANCE.md`
- `docs/security/STAGING_ACCOUNT_CLEANUP.md`
- `test-results/ops-pressure-staff.png`
- `test-results/ops-pressure-kitchen.png`

## Current Blockers

### Au Gascon Restaurant Sign-Off

Status: blocked

Current evidence:

- `docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv` still contains placeholder / `NEEDS_REVIEW` rows.
- `docs/product/AU_GASCON_HUMAN_DECISION_INPUT.csv` still has 145 open review markers.
- Real pilot dry-run reports 10 blocked rows and performs no writes.

Required input:

- Owner/manager must confirm customer-facing labels and online sale scope.
- Kitchen lead must confirm allergens and dietary tags from recipes, preparation practices, or supplier labels.
- Accounting/TVA reviewer must confirm TVA and price decisions.
- Each row must include reviewer name, role, and source notes.

### Staging Strict Readiness

Status: blocked

Missing staging-style configuration:

- `DATABASE_URL`
- `TEST_DATABASE_URL`
- `NEXT_PUBLIC_APP_URL`
- `E2E_BASE_URL`
- `AUTH_SECRET`
- Real email provider configuration

Required input:

- Configure these values outside the repository.
- Keep payment, Stripe, POS, deploy/release, receipt/invoice, and external AI provider variables unset for V1.

### Real Phone QR Acceptance

Status: blocked

Current evidence:

- Browser/API smoke passed.
- `docs/deployment/REAL_DEVICE_QR_ACCEPTANCE.md` remains `PENDING_REAL_DEVICE`.

Required input:

- Run the QR flow on a real phone against reviewed staging.
- Record evidence paths without secrets, session tokens, reset URLs, invitation URLs, payment data, or customer personal data.

### Staging Account Cleanup

Status: blocked

Current evidence:

- Automated integration coverage exists for auth/session/MFA/invitation/reset/disabled-user behavior.
- `docs/security/STAGING_ACCOUNT_CLEANUP.md` remains `PENDING_STAGING_ACCOUNTS`.

Required input:

- Replace demo passwords.
- Create scoped owner, waiter, and kitchen users.
- Verify disabled-user blocking, role scope, session revoke/trust, invitation/reset/MFA, and metadata redaction against staging.

## Product Boundary Decision

V1 remains restaurant ordering and order receiving only.

Do not enable:

- Real online payment.
- Stripe.
- POS integration.
- Full cash register behavior.
- Electronic receipts or invoices.
- External AI provider calls.
- Deploy, release, merge, or automatic production operations.

## Recommended Handoff Label

Use this label for the package:

```text
Smart Menu MVP - Test Delivery Candidate, not production/staging sign-off
```

## Next Command Sequence

For local revalidation:

```bash
pnpm run typecheck
pnpm run lint
pnpm run test
pnpm run build
pnpm run pilot:handoff:write
pnpm run pilot:handoff
```

For disposable database validation:

```bash
DATABASE_URL="postgresql://..." pnpm prisma db push --force-reset --skip-generate
TEST_DATABASE_URL="postgresql://..." pnpm run test:integration
DATABASE_URL="postgresql://..." pnpm run test:e2e:ops-pressure
E2E_BASE_URL="http://127.0.0.1:<port>" pnpm run test:e2e:smoke
```

For Au Gascon decision dry-run:

```bash
DATABASE_URL="postgresql://..." pnpm exec tsx e2e/prepare-au-gascon-e2e.ts
DATABASE_URL="postgresql://..." pnpm run menu:decisions:au-gascon -- --file docs/product/AU_GASCON_PILOT_DECISION_INPUT.synthetic-test.csv --dry-run
DATABASE_URL="postgresql://..." pnpm run menu:decisions:au-gascon -- --file docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv --dry-run
```

## Final Verdict

Test delivery candidate: ready.

Real staging handoff: blocked.

Live restaurant pilot: blocked.
