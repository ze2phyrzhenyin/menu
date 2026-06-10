# Operations Readiness

This checklist is for local rehearsal and staging preparation. It does not itself deploy, release, push, connect payment, connect POS, or activate external AI. Vercel demo/staging deployments are governed by the explicit target plus `--yes` gates in `AGENTS.md`.

## Automated Gate

Run the readiness check before a shared staging rehearsal:

```bash
pnpm run readiness
pnpm run readiness:strict
pnpm run pilot:handoff:strict
pnpm run test:e2e:ops-pressure
```

`readiness` reports local-development warnings. `readiness:strict` fails when staging-style blockers remain:

- `DATABASE_URL` is missing.
- `TEST_DATABASE_URL` is missing, equals `DATABASE_URL`, or does not look disposable.
- `NEXT_PUBLIC_APP_URL` is local or non-HTTPS.
- `AUTH_SECRET` is missing, short, or still a placeholder.
- `EMAIL_PROVIDER` is still local-only for shared staging.
- `E2E_PASSWORD` is the local demo password.
- Au Gascon pilot or full review sheets still contain placeholder or open review rows.

The strict gate intentionally blocks real publication evidence until the restaurant has completed structured allergen, dietary tag, TVA, price, and source-note review.
The pilot handoff gate intentionally remains blocked until the restaurant sign-off, staging configuration, real phone QR evidence, staging account cleanup, and operations pressure evidence are all complete.

## Operations Checks

Before a pilot service:

1. Confirm the admin overview shows `Operations attention` at zero.
2. Confirm `Open sessions` has no long-open table sessions from previous tests.
3. Confirm the admin table-session center can identify the latest order per open table and close only test sessions with a written reason.
4. Confirm staff board filters can show attention-only orders.
5. Confirm kitchen board filters can show attention-only orders.
6. Confirm staff can cancel a test exception order only after entering a reason.
7. Confirm the guest status page displays the restaurant reason for a rejected or cancelled test order.
8. Confirm staff and kitchen boards show last refresh time, allow manual refresh, and surface refresh warnings while keeping the last readable queue.
9. Confirm optional alert sound is user-enabled only and does not play until a staff/kitchen operator turns it on.
10. Confirm allergen alerts are visible on staff and kitchen cards when ordered items carry allergens.
11. Confirm the guest menu can switch between all, available-only, and recommended filters without hiding allergen details on visible cards.
12. Confirm the publish gate final checklist shows no structured blockers before locking any QR print version.
13. Confirm no online payment button or payment-provider setup appears in guest, staff, kitchen, or admin flows.

For dense service rehearsal, run `pnpm run test:e2e:ops-pressure` against a disposable database. It creates a multi-table queue, leaves some orders submitted, accepts others, moves part of the kitchen queue to preparing, and writes `test-results/ops-pressure-staff.png` plus `test-results/ops-pressure-kitchen.png`.

## Real Device Evidence

Use a phone browser against the staging URL:

1. Scan or open one table QR URL.
2. Create a table session.
3. Browse at least three categories, including a category with many rows.
4. Search for one dish.
5. Add a normal item and a set-menu item with structured choices.
6. Submit the order.
7. Accept the order from the staff board.
8. Move it to preparing and ready from the kitchen board.
9. Mark it served from the staff board.
10. Close the table session and confirm a new submission from the old session is blocked.

Store screenshots in the local `test-results/` folder or a private staging evidence folder. Do not include secrets, raw session tokens, raw reset URLs, or customer personal data.

## Backup And Restore Rehearsal

Before running database migrations or applying real restaurant decisions:

1. Take a database backup using the hosting provider or `pg_dump`.
2. Record the database name, backup timestamp, and migration command to be run.
3. Restore the backup into a disposable database.
4. Run migration rehearsal only against the disposable database.
5. Run `pnpm run test:integration` with `TEST_DATABASE_URL` pointing at that disposable database.
6. Keep old `MenuPublication` snapshots immutable; menu edits must create a new version and audit trail.

Do not run migration commands against staging or production without an explicit request and a backup plan.

## Human Sign-Off Boundary

Codex may prepare CSVs, dry-run reviews, UI workflows, and synthetic local test data. Codex must not create real restaurant sign-off evidence.

Restaurant reviewers must provide the final structured data for:

- Allergens.
- Dietary tags.
- TVA names.
- Price corrections.
- Set-menu choice structure.
- Source notes.
- Reviewer identity and decision source.
