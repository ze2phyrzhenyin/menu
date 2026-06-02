import { InvitationAcceptForm } from "@/components/auth";

export default function AcceptInvitationPage({ searchParams }: { searchParams: { token?: string } }) {
  return (
    <main className="ops-page">
      {searchParams.token ? (
        <InvitationAcceptForm token={searchParams.token} />
      ) : (
        <article className="ops-card">
          <h1>Invitation link missing</h1>
          <p className="muted">Ask a manager to send a new invitation.</p>
        </article>
      )}
    </main>
  );
}
