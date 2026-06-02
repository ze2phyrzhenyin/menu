"use client";

import { useEffect, useState } from "react";
import { formatDateTime } from "@/lib/format";

type AuthSessionSummary = {
  id: string;
  createdAt: string;
  expiresAt: string;
  lastSeenAt?: string | null;
  revokedAt?: string | null;
  revokedReason?: string | null;
  deviceLabel?: string | null;
  trustStatus?: string | null;
  riskLevel?: string | null;
  riskReason?: string | null;
  trustedAt?: string | null;
  userAgentFingerprint?: string | null;
  ipFingerprint?: string | null;
  isCurrent: boolean;
};

async function readSessions() {
  const response = await fetch("/api/auth/sessions");
  const payload = (await response.json()) as { data?: { sessions: AuthSessionSummary[] }; error?: { message: string } };
  if (!response.ok || payload.error) throw new Error(payload.error?.message ?? "Could not load sessions");
  return payload.data?.sessions ?? [];
}

export function SessionManagementPanel() {
  const [sessions, setSessions] = useState<AuthSessionSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      setSessions(await readSessions());
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load sessions");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function revoke(sessionId: string) {
    try {
      const response = await fetch("/api/auth/sessions", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId })
      });
      if (!response.ok) throw new Error("Could not revoke session");
      await load();
      setError(null);
    } catch (revokeError) {
      setError(revokeError instanceof Error ? revokeError.message : "Could not revoke session");
    }
  }

  async function trust(sessionId: string) {
    try {
      const response = await fetch("/api/auth/sessions", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId, action: "trust" })
      });
      if (!response.ok) throw new Error("Could not trust session");
      await load();
      setError(null);
    } catch (trustError) {
      setError(trustError instanceof Error ? trustError.message : "Could not trust session");
    }
  }

  return (
    <article className="ops-card">
      <h2>Session management</h2>
      <p className="muted">Active browser sessions for the current user. Expired sessions require signing in again.</p>
      {error ? <p className="danger-text">{error}</p> : null}
      <div className="ops-list">
        {sessions.length === 0 ? <p className="muted">No active sessions found.</p> : null}
        {sessions.map((session) => (
          <div className="ops-row" key={session.id}>
            <div>
              <strong>{session.isCurrent ? "Current session" : "Other session"}</strong>
              <p className="muted">
                Created {formatDateTime(session.createdAt, "fr")} · Expires {formatDateTime(session.expiresAt, "fr")}
              </p>
              <p className="muted">
                {session.deviceLabel ?? "Unknown browser"} · Last seen {formatDateTime(session.lastSeenAt, "fr") || "not recorded"}
              </p>
              <p className="muted">
                UA {session.userAgentFingerprint ?? "unknown"} · IP {session.ipFingerprint ?? "unknown"}
              </p>
              <p className={session.riskLevel === "medium" || session.riskLevel === "high" ? "danger-text" : "muted"}>
                Trust {session.trustStatus ?? "untrusted"} · Risk {session.riskLevel ?? "unknown"}
                {session.riskReason ? ` · ${session.riskReason}` : ""}
                {session.trustedAt ? ` · Trusted ${formatDateTime(session.trustedAt, "fr")}` : ""}
              </p>
            </div>
            <div className="inline-actions">
              {session.trustStatus !== "trusted" ? (
                <button className="secondary-button" type="button" onClick={() => trust(session.id)}>
                  Trust
                </button>
              ) : null}
              <button className="secondary-button" type="button" onClick={() => revoke(session.id)}>
                {session.isCurrent ? "Sign out this session" : "Revoke"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}
