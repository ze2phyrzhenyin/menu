"use client";

import { useState } from "react";
import { opsT } from "@/i18n/ops";

export function LogoutButton({ locale = "fr" }: { locale?: string }) {
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    window.location.reload();
  }

  return (
    <button className="secondary-button" disabled={busy} type="button" onClick={logout}>
      {busy ? opsT(locale, "signingOut") : opsT(locale, "signOut")}
    </button>
  );
}
