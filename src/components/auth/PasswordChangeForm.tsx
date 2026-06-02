"use client";

import type { FormEvent } from "react";
import { useState } from "react";

export function PasswordChangeForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setBusy(true);
      const response = await fetch("/api/auth/password", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const payload = (await response.json()) as { error?: { message: string } };
      if (!response.ok || payload.error) throw new Error(payload.error?.message ?? "Password change failed");
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Password changed.");
      setError(null);
    } catch (changeError) {
      setError(changeError instanceof Error ? changeError.message : "Password change failed");
      setMessage(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="ops-form auth-card" onSubmit={submit}>
      <h2>Change password</h2>
      <label>
        Current password
        <input
          autoComplete="current-password"
          type="password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
        />
      </label>
      <label>
        New password
        <input
          autoComplete="new-password"
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
        />
      </label>
      {message ? <p className="notice">{message}</p> : null}
      {error ? <p className="danger-text">{error}</p> : null}
      <button className="primary-button" disabled={busy} type="submit">
        {busy ? "Changing..." : "Change password"}
      </button>
    </form>
  );
}
