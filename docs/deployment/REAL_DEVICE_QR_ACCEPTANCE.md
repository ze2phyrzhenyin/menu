# Real Device QR Acceptance

Status: PENDING_REAL_DEVICE

This checklist records a real phone browser rehearsal. It is not replaced by Playwright or API smoke tests.

## Scope

Run against the reviewed staging URL only after `pnpm run readiness:strict` has no non-signoff staging configuration failures.

Do not capture secrets, raw session tokens, reset URLs, invitation URLs, payment data, or customer personal data.

## Required Device Flow

1. Open or scan one table QR URL on a phone browser.
2. Confirm the page shows the restaurant name and table context.
3. Browse at least three categories, including one dense category.
4. Search for one item.
5. Confirm visible allergens remain readable on item cards.
6. Add one normal item.
7. Add one set-menu item with structured choices if the staged menu includes one.
8. Submit the order without any payment button.
9. Open the staff board and accept the order.
10. Open the kitchen board and move the order to preparing, then ready.
11. Return to staff and mark the order served.
12. Close the table session.
13. Confirm a submission from the old session is rejected.

## Evidence Log

| Check | Result | Evidence location | Reviewer |
| --- | --- | --- | --- |
| Phone QR opens correct table | pending real device | Awaiting staging phone screenshot or private evidence path | restaurant/staging reviewer |
| Guest order submit works without payment | pending real device | Awaiting staging phone screenshot or private evidence path | restaurant/staging reviewer |
| Staff accept and served actions work | pending real device | Awaiting staging staff-board evidence path | restaurant/staging reviewer |
| Kitchen preparing and ready actions work | pending real device | Awaiting staging kitchen-board evidence path | restaurant/staging reviewer |
| Old closed session is blocked | pending real device | Awaiting old-session blocked-response evidence path | restaurant/staging reviewer |
| Allergens visible throughout | pending real device | Awaiting phone screenshots showing visible allergen labels | restaurant/staging reviewer |

## Current Local Input

- Browser/API smoke coverage exists, including served, close-session, and old-session rejection.
- Real phone evidence has not been supplied.
- Keep `Status: PENDING_REAL_DEVICE` until the manual phone run is completed.

## Completion Rule

Change the status line to `Status: PASSED_REAL_DEVICE` only after every evidence row is complete and reviewed.
