# Staging Account Cleanup

Status: PENDING_STAGING_ACCOUNTS

This checklist must be completed before staging is shared with restaurant users. Do not record raw passwords, raw session tokens, reset URLs, invitation URLs, MFA secrets, recovery codes, raw IP addresses, or raw user-agent strings.

## Required Checks

1. Replace every seeded demo password.
2. Create scoped owner or manager users for the restaurant.
3. Create scoped waiter users only for staff duties.
4. Create scoped kitchen users only for kitchen duties.
5. Confirm disabled users cannot log in.
6. Confirm disabled users with an existing session cannot call staff or admin APIs.
7. Confirm a waiter cannot access admin-only routes.
8. Confirm a kitchen user cannot accept, reject, cancel, serve, close table sessions, or toggle sold-out state.
9. Confirm cross-restaurant staff access is forbidden.
10. Confirm session revocation signs out the target session.
11. Confirm session trust/risk metadata displays coarse labels only.
12. Confirm invitation tokens and reset tokens are one-time only.
13. Confirm MFA setup, TOTP challenge, recovery code use, and MFA factor deletion work.
14. Confirm recovery codes are shown only at generation and stored only as hashes.
15. Confirm audit logs and email metadata do not include passwords, tokens, MFA secrets, raw IP addresses, or raw user-agent strings.

## Evidence Log

| Check | Result | Evidence location | Reviewer |
| --- | --- | --- | --- |
| Demo passwords replaced | pending staging verification | Awaiting private staging evidence path | staging reviewer |
| Scoped owner/waiter/kitchen accounts created | pending staging verification | Awaiting private staging evidence path | staging reviewer |
| Disabled-user blocking verified | pending staging verification | Awaiting private staging evidence path | staging reviewer |
| Role and restaurant scope verified | pending staging verification | Awaiting private staging evidence path | staging reviewer |
| Session revoke/trust verified | pending staging verification | Awaiting private staging evidence path | staging reviewer |
| Invitation/reset/MFA verified | pending staging verification | Awaiting private staging evidence path | staging reviewer |
| Audit/email metadata redaction verified | pending staging verification | Awaiting private staging evidence path | staging reviewer |

## Current Local Input

- Automated integration coverage exists for disabled-user blocking, role/scope protection, invitation/reset token reuse, MFA, recovery codes, session trust/revoke, and audit/email metadata redaction.
- Staging account evidence has not been supplied.
- Keep `Status: PENDING_STAGING_ACCOUNTS` until staging accounts are reviewed with real scoped users.

## Completion Rule

Change the status line to `Status: CONFIRMED` only after every evidence row is complete and reviewed.
