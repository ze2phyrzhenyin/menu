"use client";

import { useEffect, useState } from "react";

type MfaFactor = {
  id: string;
  type: string;
  label: string;
  enabledAt?: string | null;
  lastUsedAt?: string | null;
};

async function readJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) }
  });
  const payload = (await response.json()) as { data?: T; error?: { message: string } };
  if (!response.ok || payload.error) throw new Error(payload.error?.message ?? "Request failed");
  return payload.data as T;
}

export function MfaSetupPanel() {
  const [factors, setFactors] = useState<MfaFactor[]>([]);
  const [setup, setSetup] = useState<{ factorId: string; secret: string; otpauthUrl: string } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [recoveryStatus, setRecoveryStatus] = useState<{ unusedCount: number; usedCount: number } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    const data = await readJson<{ factors: MfaFactor[] }>("/api/auth/mfa/factors");
    const status = await readJson<{ unusedCount: number; usedCount: number }>("/api/auth/mfa/recovery-codes");
    setFactors(data.factors);
    setRecoveryStatus(status);
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load MFA factors"));
  }, []);

  async function startSetup() {
    try {
      setSetup(await readJson("/api/auth/mfa/totp/setup", { method: "POST" }));
      setMessage(null);
      setError(null);
    } catch (setupError) {
      setError(setupError instanceof Error ? setupError.message : "Could not start MFA setup");
    }
  }

  async function confirmSetup() {
    if (!setup) return;
    try {
      const result = await readJson<{ recoveryCodes?: string[] }>("/api/auth/mfa/totp/confirm", {
        method: "POST",
        body: JSON.stringify({ factorId: setup.factorId, code })
      });
      setRecoveryCodes(result.recoveryCodes ?? []);
      setSetup(null);
      setCode("");
      await load();
      setMessage("Authenticator MFA enabled. Save the one-time recovery codes now; they are shown only once.");
      setError(null);
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : "Could not confirm MFA");
    }
  }

  async function removeFactor(factorId: string) {
    await readJson("/api/auth/mfa/factors", { method: "DELETE", body: JSON.stringify({ factorId }) });
    setRecoveryCodes([]);
    await load();
  }

  async function regenerateRecoveryCodes() {
    try {
      const result = await readJson<{ recoveryCodes: string[] }>("/api/auth/mfa/recovery-codes", { method: "POST" });
      setRecoveryCodes(result.recoveryCodes);
      await load();
      setMessage("New recovery codes generated. Save them now; old unused codes are no longer valid.");
      setError(null);
    } catch (recoveryError) {
      setError(recoveryError instanceof Error ? recoveryError.message : "Could not generate recovery codes");
    }
  }

  return (
    <article className="ops-card">
      <h2>MFA</h2>
      <p className="muted">Authenticator-app MFA is available for staff/admin accounts. Store the secret in a password manager.</p>
      {message ? <p className="notice">{message}</p> : null}
      {error ? <p className="danger-text">{error}</p> : null}
      {recoveryStatus && factors.length > 0 ? (
        <p className="muted">
          Recovery codes: {recoveryStatus.unusedCount} unused, {recoveryStatus.usedCount} used.
        </p>
      ) : null}
      {recoveryCodes.length > 0 ? (
        <div className="ops-form">
          <strong>One-time recovery codes</strong>
          <p className="muted">Store these offline. Each code can be used once if the authenticator app is unavailable.</p>
          <div className="ops-list">
            {recoveryCodes.map((recoveryCode) => (
              <code key={recoveryCode}>{recoveryCode}</code>
            ))}
          </div>
        </div>
      ) : null}
      <div className="ops-list">
        {factors.length === 0 ? <p className="muted">No MFA factors enabled.</p> : null}
        {factors.map((factor) => (
          <div className="ops-row" key={factor.id}>
            <div>
              <strong>{factor.label}</strong>
              <p className="muted">
                {factor.enabledAt ? `Enabled ${new Date(factor.enabledAt).toLocaleString()}` : "Pending setup"}
              </p>
            </div>
            <button className="secondary-button" type="button" onClick={() => removeFactor(factor.id)}>
              Remove
            </button>
          </div>
        ))}
      </div>
      {setup ? (
        <div className="ops-form">
          <label>
            Manual secret
            <input readOnly value={setup.secret} />
          </label>
          <p className="muted">{setup.otpauthUrl}</p>
          <label>
            6-digit code
            <input inputMode="numeric" maxLength={6} value={code} onChange={(event) => setCode(event.target.value)} />
          </label>
          <button className="primary-button" type="button" onClick={confirmSetup}>
            Confirm MFA
          </button>
        </div>
      ) : (
        <div className="button-row">
          <button className="primary-button" type="button" onClick={startSetup}>
            Set up authenticator MFA
          </button>
          {factors.length > 0 ? (
            <button className="secondary-button" type="button" onClick={regenerateRecoveryCodes}>
              Regenerate recovery codes
            </button>
          ) : null}
        </div>
      )}
    </article>
  );
}
