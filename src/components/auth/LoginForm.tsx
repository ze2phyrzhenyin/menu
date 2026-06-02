"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { opsT } from "@/i18n/ops";
import { normalizeLocale } from "@/lib/i18n";
import { OpsLanguageSwitcher } from "@/components/layout/OpsLanguageSwitcher";

type LoginPayload = {
  data?: { mfaRequired?: boolean; challengeToken?: string };
  error?: { message: string };
};

async function login(email: string, password: string) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  const payload = (await response.json()) as LoginPayload;
  if (!response.ok || payload.error) {
    throw new Error(payload.error?.message ?? "LOGIN_FAILED");
  }
  return payload.data ?? {};
}

async function completeMfa(challengeToken: string, code: string) {
  const response = await fetch("/api/auth/mfa/challenge", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ challengeToken, code })
  });
  const payload = (await response.json()) as { error?: { message: string } };
  if (!response.ok || payload.error) {
    throw new Error(payload.error?.message ?? "MFA_FAILED");
  }
}

export function LoginForm({
  title = "Staff login",
  defaultEmail = "waiter@example.invalid",
  redirectTo,
  locale = "fr"
}: {
  title?: string;
  defaultEmail?: string;
  redirectTo?: string;
  locale?: string;
}) {
  const normalizedLocale = normalizeLocale(locale);
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("demo-password-replace-before-use");
  const [mfaCode, setMfaCode] = useState("");
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setSubmitting(true);
      if (challengeToken) {
        await completeMfa(challengeToken, mfaCode);
      } else {
        const result = await login(email, password);
        if (result.mfaRequired && result.challengeToken) {
          setChallengeToken(result.challengeToken);
          setError(null);
          return;
        }
      }
      window.location.href = redirectTo ?? window.location.pathname;
    } catch (loginError) {
      if (loginError instanceof Error && loginError.message === "LOGIN_FAILED") {
        setError(opsT(locale, "loginFailed"));
      } else if (loginError instanceof Error && loginError.message === "MFA_FAILED") {
        setError(opsT(locale, "mfaVerificationFailed"));
      } else {
        setError(loginError instanceof Error ? loginError.message : opsT(locale, "loginFailed"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="ops-form auth-card" onSubmit={submit}>
      <OpsLanguageSwitcher locale={locale} />
      <h2>{title}</h2>
      <p className="muted">{opsT(locale, "localCredentialsNotice")}</p>
      <label>
        {opsT(locale, "email")}
        <input autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label>
        {opsT(locale, "password")}
        <input
          autoComplete="current-password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {challengeToken ? (
        <label>
          {opsT(locale, "mfaCode")}
          <input
            autoComplete="one-time-code"
            maxLength={32}
            value={mfaCode}
            onChange={(event) => setMfaCode(event.target.value)}
          />
        </label>
      ) : null}
      {error ? <p className="danger-text">{error}</p> : null}
      <button className="primary-button" disabled={submitting} type="submit">
        {submitting ? opsT(locale, "signingIn") : challengeToken ? opsT(locale, "verifyCode") : opsT(locale, "signIn")}
      </button>
      <p className="muted">
        <a href={`/${normalizedLocale}/forgot-password`}>{opsT(locale, "forgotPassword")}</a>
      </p>
    </form>
  );
}
