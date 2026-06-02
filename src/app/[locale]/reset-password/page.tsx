import { PasswordResetConfirmForm } from "@/components/auth";

export default function ResetPasswordPage({ searchParams }: { searchParams: { token?: string } }) {
  return (
    <main className="ops-page">
      {searchParams.token ? (
        <PasswordResetConfirmForm token={searchParams.token} />
      ) : (
        <article className="ops-card">
          <h1>Reset link missing</h1>
          <p className="muted">Request a fresh password reset email.</p>
        </article>
      )}
    </main>
  );
}
