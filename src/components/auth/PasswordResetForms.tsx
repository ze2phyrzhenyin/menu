"use client";

import type { FormEvent } from "react";
import { useState } from "react";

export function PasswordResetRequestForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const response = await fetch("/api/auth/password-reset/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email })
      });
      const payload = (await response.json()) as { error?: { message: string } };
      if (!response.ok || payload.error) throw new Error(payload.error?.message ?? "Could not request reset");
      setMessage("If an active account exists, a reset email has been queued.");
      setError(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not request reset");
      setMessage(null);
    }
  }

  return (
    <form className="ops-form auth-card" onSubmit={submit}>
      <h2>Reset password</h2>
      <label>
        Account email
        <input autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      {message ? <p className="notice">{message}</p> : null}
      {error ? <p className="danger-text">{error}</p> : null}
      <button className="primary-button" type="submit">
        Send reset email
      </button>
    </form>
  );
}

export function PasswordResetConfirmForm({ token }: { token: string }) {
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const response = await fetch("/api/auth/password-reset/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, newPassword })
      });
      const payload = (await response.json()) as { error?: { message: string } };
      if (!response.ok || payload.error) throw new Error(payload.error?.message ?? "Could not reset password");
      setMessage("Password changed. You can now sign in.");
      setError(null);
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : "Could not reset password");
      setMessage(null);
    }
  }

  return (
    <form className="ops-form auth-card" onSubmit={submit}>
      <h2>Choose a new password</h2>
      <label>
        New password
        <input autoComplete="new-password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
      </label>
      {message ? <p className="notice">{message}</p> : null}
      {error ? <p className="danger-text">{error}</p> : null}
      <button className="primary-button" type="submit">
        Reset password
      </button>
    </form>
  );
}
