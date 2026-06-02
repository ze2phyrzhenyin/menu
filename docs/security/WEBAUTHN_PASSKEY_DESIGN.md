# WebAuthn / Passkey Design

This is a design document only. It does not enable passkeys, deploy anything, or add a runtime dependency.

## Goal

Add passkeys as a stronger MFA option for owner, manager, waiter, kitchen, and admin users without weakening the existing email/password, TOTP, recovery-code, session, and restaurant-scoped authorization controls.

## Non-goals

- No passwordless-only login in the first passkey phase.
- No automatic account recovery through passkey alone.
- No cross-restaurant privilege elevation.
- No bypass of disabled-user checks, MFA policy, or session revocation.
- No payment, POS, AI, release, or deploy scope.

## Recommended Flow

Phase A should implement passkeys as an additional MFA factor:

1. User signs in with email/password.
2. If passkey is registered and enabled, the server creates a short-lived MFA challenge.
3. Browser calls `navigator.credentials.get`.
4. Server verifies the assertion against the stored credential.
5. Server creates the normal `AuthSession`.

Registration:

1. Authenticated user opens security settings.
2. Server creates a one-time registration challenge.
3. Browser calls `navigator.credentials.create`.
4. Server verifies attestation and stores the credential.
5. Existing TOTP/recovery-code behavior remains available until policy changes.

## Data Model Proposal

Add a new model:

```prisma
model WebAuthnCredential {
  id                 String   @id @default(cuid())
  userId             String
  credentialIdHash   String   @unique
  publicKey          String
  counter            BigInt   @default(0)
  transports         String[] @default([])
  label              String?
  aaguid             String?
  backedUp           Boolean  @default(false)
  deviceType         String?
  lastUsedAt         DateTime?
  revokedAt          DateTime?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, revokedAt])
}
```

Challenge storage can reuse a dedicated table similar to `MfaChallenge`, or add a `challengeType` field later. Challenges must be hashed, short-lived, and single-use.

## API Proposal

- `GET /api/auth/webauthn/credentials`
- `POST /api/auth/webauthn/register/options`
- `POST /api/auth/webauthn/register/verify`
- `POST /api/auth/webauthn/authenticate/options`
- `POST /api/auth/webauthn/authenticate/verify`
- `DELETE /api/auth/webauthn/credentials/[credentialId]`

All routes must return the existing `{ data }` / `{ error }` response shape.

## Security Requirements

- Require HTTPS in staging/production.
- `rpId` must match the staging/production domain.
- `origin` must match `NEXT_PUBLIC_APP_URL`.
- Store credential ids as hashes for lookup; do not log raw credential material.
- Store public keys, counters, and metadata needed for WebAuthn verification.
- Reject replayed assertions by checking and updating the signature counter when available.
- Keep disabled-user, restaurant-scope, role, session-revocation, and rate-limit checks.
- Do not make trust status bypass passkey or MFA verification.
- Do not include passkey raw client data in audit logs.

## Configuration

Planned staging variables:

```text
WEBAUTHN_RP_ID=staging.example.invalid
WEBAUTHN_RP_NAME=Smart Menu Staging
WEBAUTHN_ORIGIN=https://staging.example.invalid
WEBAUTHN_TIMEOUT_MS=60000
```

Local development can use:

```text
WEBAUTHN_RP_ID=localhost
WEBAUTHN_ORIGIN=http://localhost:3000
```

## UX

- Add passkey setup to the existing MFA panel.
- Show registered passkeys with label, created date, last used date, and revoke action.
- Keep recovery codes visible only at generation time.
- Explain that passkeys are not payment authorization and do not affect order/payment scope.

## Testing Plan

- Unit test challenge generation and validation helpers.
- Integration test registration and authentication with mocked WebAuthn verification.
- Browser E2E should mock WebAuthn in Playwright before using a real browser/passkey device in manual staging.
- Manual staging must test passkey registration, login challenge, revocation, disabled-user blocking, and session revocation.

## Stop Conditions

- Any passkey route issuing a session without email/password or an explicit future passwordless design.
- Any route bypassing restaurant scope, disabled-user checks, or MFA policy.
- Any raw credential, challenge, client data, IP, user-agent, token, or secret appearing in audit/email logs.
- Any dependency or provider requiring network setup without explicit review.
