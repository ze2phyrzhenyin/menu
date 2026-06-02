# Auth Hardening

This MVP has real database-backed sessions and restaurant-scoped authorization, but it is not a complete production identity system.

## Implemented

- Email/password login backed by `User.passwordHash`.
- Password hashing with Node `scrypt`.
- HTTP-only session cookie with hashed server-side session tokens.
- Session expiry and revoked-session rejection.
- Logout UI on staff, kitchen, and admin surfaces.
- Current-user password change.
- Admin-created staff accounts with an initial password.
- Staff invitation records with hashed invitation tokens.
- Password reset records with hashed one-time tokens and generic request responses.
- Email delivery audit records. Local mode records attempts without printing secrets; staging/production should use Resend.
- Authenticator-app MFA using TOTP. Secrets are encrypted at rest with `AUTH_SECRET`.
- MFA login challenge: users with an enabled MFA factor do not receive a session cookie until the challenge is verified.
- One-time MFA recovery codes. Raw codes are returned only at generation time, stored as hashes, and marked used after a successful challenge.
- Persistent hashed-key rate limits for login, password reset request, and MFA challenge endpoints.
- Admin enable/disable for users.
- Active session listing and revocation.
- Session metadata with hashed user-agent fingerprint, hashed IP fingerprint, coarse device label, last-seen timestamp, and revocation reason. Raw user agents and IP addresses are not stored.
- Manual device trust review: new or unrecognized session fingerprints are flagged as medium risk until the user trusts that session from session management.
- Restaurant-scoped authorization for staff, kitchen, and admin APIs.
- Local demo password blocked for production-style runtime configuration.
- Admin mutation audit logs for category, menu item, table, and user changes.

## Not Yet Implemented

- Automatic suspicious-login notifications.
- WebAuthn or hardware-key MFA.
- Approval workflows for sensitive admin changes.

Passkey/WebAuthn is documented in `docs/security/WEBAUTHN_PASSKEY_DESIGN.md` but is not implemented yet.

## Staging Gate

Before staging is shared:

1. Replace all demo passwords.
2. Create scoped staff users manually through admin.
3. Verify disabled users cannot access staff/admin APIs.
4. Verify session metadata shows a device label, trust state, risk state, and short fingerprints without raw user-agent or IP values.
5. Mark the current session trusted and confirm the risk state drops to low.
6. Verify session revocation signs out the revoked browser and records a revocation reason.
7. Verify audit logs do not contain raw passwords, reset tokens, session tokens, or secrets.
8. Configure `EMAIL_PROVIDER=resend`, `EMAIL_FROM`, and `RESEND_API_KEY` for real email delivery.
9. Configure a strong `AUTH_SECRET` before enabling MFA outside local development.
10. Run a manual invitation, password reset, MFA setup, MFA login, logout, and session revocation smoke test.

Do not represent this MVP auth layer as production-ready until automatic suspicious-login notifications, operational audit review, and staging-specific monitoring are implemented and tested.

## Email Provider Decision

Use Resend for staging/production email delivery because it is simple for transactional invitation and reset messages. The project does not add a runtime SDK dependency; it calls the provider over `fetch` only when `EMAIL_PROVIDER=resend` is configured.

Local and test environments should keep `EMAIL_PROVIDER=console` or `outbox`. Those modes record an `EmailDelivery` row with `SKIPPED` status and intentionally do not print full invitation or password reset URLs.

## MFA Design

- Supported factor: TOTP authenticator app.
- Secret storage: encrypted `MfaFactor.secretCiphertext`.
- Setup: authenticated user starts setup, receives a manual secret/otpauth URI, then confirms with a six-digit code.
- Recovery: setup generates one-time recovery codes. Users must store them offline; the database stores only hashes.
- Login: password verification creates a short-lived `MfaChallenge` and returns no cookie. The session cookie is issued only after a valid TOTP code or unused recovery code.
- Current gaps: no automatic suspicious-login notifications and no WebAuthn/passkey factor.

## Rate Limits

- Login uses a hashed client/email key with a small rolling window.
- Password reset request uses a hashed client/email key and keeps generic responses.
- MFA challenge uses a hashed client/challenge key.
- Rate-limit rows must not store raw email/IP combinations or secrets.
