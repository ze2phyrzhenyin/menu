"use client";

import type { FormEvent } from "react";
import { useState } from "react";

export function InvitationAcceptForm({ token }: { token: string }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setBusy(true);
      const response = await fetch("/api/auth/invitations/accept", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, name: name || undefined, password })
      });
      const payload = (await response.json()) as { error?: { message: string } };
      if (!response.ok || payload.error) throw new Error(payload.error?.message ?? "Could not accept invitation");
      window.location.href = "/fr/admin";
    } catch (acceptError) {
      setError(acceptError instanceof Error ? acceptError.message : "Could not accept invitation");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="ops-form auth-card" onSubmit={submit}>
      <h2>Accept invitation</h2>
      <p className="muted">Set a production-safe password. Demo passwords are blocked outside local development.</p>
      <label>
        Display name
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label>
        New password
        <input autoComplete="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      {error ? <p className="danger-text">{error}</p> : null}
      <button className="primary-button" disabled={busy} type="submit">
        {busy ? "Accepting..." : "Accept invitation"}
      </button>
    </form>
  );
}
