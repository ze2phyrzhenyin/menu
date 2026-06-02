"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";

type Invitation = {
  id: string;
  email: string;
  name: string;
  role: string;
  acceptedAt?: string | null;
  revokedAt?: string | null;
  expiresAt: string;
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

export function InvitationPanel({ query }: { query: string }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("WAITER");
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await readJson<{ invitations: Invitation[] }>(`/api/admin/invitations?${query}`);
    setInvitations(data.invitations);
  }, [query]);

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load invitations"));
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await readJson(`/api/admin/invitations?${query}`, {
        method: "POST",
        body: JSON.stringify({ email, name, role })
      });
      setEmail("");
      setName("");
      setMessage("Invitation queued. Configure EMAIL_PROVIDER=resend for real email delivery.");
      setError(null);
      await load();
    } catch (inviteError) {
      setError(inviteError instanceof Error ? inviteError.message : "Could not invite user");
      setMessage(null);
    }
  }

  return (
    <article className="ops-card">
      <h2>Invite staff</h2>
      <form className="ops-form" onSubmit={submit}>
        <label>
          Email
          <input value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label>
          Name
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          Role
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="WAITER">WAITER</option>
            <option value="KITCHEN">KITCHEN</option>
            <option value="MANAGER">MANAGER</option>
            <option value="OWNER">OWNER</option>
          </select>
        </label>
        <button className="primary-button" type="submit">
          Send invitation
        </button>
      </form>
      {message ? <p className="notice">{message}</p> : null}
      {error ? <p className="danger-text">{error}</p> : null}
      <div className="ops-list">
        {invitations.map((invitation) => (
          <div className="ops-row" key={invitation.id}>
            <div>
              <strong>{invitation.name}</strong>
              <p className="muted">
                {invitation.email} · {invitation.role} · {invitation.acceptedAt ? "accepted" : invitation.revokedAt ? "revoked" : "pending"}
              </p>
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}
