"use client";

import { useEffect, useMemo, useState } from "react";
import { summarizeMenuReviewByCategory, summarizeMenuReviewTotals } from "@/lib/menu-review-summary";

type ReviewStatus = "NEEDS_REVIEW" | "CONFIRMED" | "REJECTED";
type ReviewDecision = "UNREVIEWED" | "PARTIAL" | "CONFIRMED";

type ExportRow = {
  category: string;
  allergenStatus: ReviewStatus;
  dietaryTagStatus: ReviewStatus;
  tvaStatus: ReviewStatus;
  reviewDecision: ReviewDecision;
  reviewFlags: string;
};

type ExportPayload = {
  data?: {
    generatedAt: string;
    rows: ExportRow[];
  };
  error?: { message: string };
};

async function readReviewRows(restaurantSlug: string): Promise<{ generatedAt: string; rows: ExportRow[] }> {
  const response = await fetch(`/api/admin/menu-review/export?restaurantSlug=${encodeURIComponent(restaurantSlug)}&format=json&filter=all`, {
    cache: "no-store"
  });
  const payload = (await response.json()) as ExportPayload;
  if (!response.ok || payload.error || !payload.data) {
    throw new Error(payload.error?.message ?? "Could not load sign-off summary");
  }
  return payload.data;
}

function SignatureLine({ label }: { label: string }) {
  return (
    <div className="signoff-line">
      <strong>{label}</strong>
      <span>Name</span>
      <span>Date</span>
      <span>Signature</span>
    </div>
  );
}

export function MenuReviewSignOffSummary({ restaurantSlug }: { restaurantSlug: string }) {
  const [rows, setRows] = useState<ExportRow[]>([]);
  const [generatedAt, setGeneratedAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        setLoading(true);
        const payload = await readReviewRows(restaurantSlug);
        if (!cancelled) {
          setRows(payload.rows);
          setGeneratedAt(payload.generatedAt);
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load sign-off summary");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [restaurantSlug]);

  const categorySummaries = useMemo(() => summarizeMenuReviewByCategory(rows), [rows]);
  const totals = useMemo(() => summarizeMenuReviewTotals(rows), [rows]);

  return (
    <main className="ops-page signoff-page">
      <header className="ops-header">
        <div>
          <p className="eyebrow">Restaurant review</p>
          <h1>Allergens / dietary tags / TVA sign-off summary</h1>
          <p className="muted">
            Restaurant: <strong>{restaurantSlug}</strong>
            {generatedAt ? <> | Generated: {new Date(generatedAt).toLocaleString("fr-FR")}</> : null}
          </p>
        </div>
        <div className="inline-actions no-print">
          <button className="secondary-button" type="button" onClick={() => window.print()}>
            Print summary
          </button>
          <a className="secondary-button" href={`/fr/admin/menu-review?restaurantSlug=${encodeURIComponent(restaurantSlug)}`}>
            Back to review
          </a>
        </div>
      </header>

      {error ? <p className="danger-text">{error}</p> : null}
      {loading ? <p className="muted">Loading sign-off summary...</p> : null}

      <section className="ops-grid ops-summary-grid" aria-label="Sign-off totals">
        <article className="ops-card">
          <h2>Total rows</h2>
          <strong>{totals.total}</strong>
        </article>
        <article className="ops-card">
          <h2>Pending</h2>
          <strong>{totals.pending}</strong>
        </article>
        <article className="ops-card">
          <h2>Rejected</h2>
          <strong>{totals.rejected}</strong>
        </article>
        <article className="ops-card">
          <h2>Confirmed</h2>
          <strong>{totals.confirmed}</strong>
        </article>
        <article className="ops-card">
          <h2>Needs attention</h2>
          <strong>{totals.needsAttention}</strong>
        </article>
        <article className="ops-card">
          <h2>Allergen open</h2>
          <strong>{totals.allergenOpen}</strong>
        </article>
        <article className="ops-card">
          <h2>Dietary tag open</h2>
          <strong>{totals.dietaryTagOpen}</strong>
        </article>
        <article className="ops-card">
          <h2>TVA open</h2>
          <strong>{totals.tvaOpen}</strong>
        </article>
        <article className="ops-card">
          <h2>Set-menu issues</h2>
          <strong>{totals.choiceIssues}</strong>
        </article>
      </section>

      <section className="ops-card">
        <div className="ops-card-header">
          <div>
            <h2>Category sign-off counts</h2>
            <p className="muted">Pending means not fully confirmed and not explicitly rejected.</p>
          </div>
        </div>
        <div className="review-table-wrap">
          <table className="review-table signoff-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Total</th>
                <th>Pending</th>
                <th>Rejected</th>
                <th>Confirmed</th>
                <th>Needs attention</th>
                <th>Allergen open</th>
                <th>Dietary tag open</th>
                <th>TVA open</th>
                <th>Set-menu issues</th>
              </tr>
            </thead>
            <tbody>
              {categorySummaries.map((summary) => (
                <tr key={summary.category}>
                  <td>
                    <strong>{summary.category}</strong>
                  </td>
                  <td>{summary.total}</td>
                  <td>{summary.pending}</td>
                  <td>{summary.rejected}</td>
                  <td>{summary.confirmed}</td>
                  <td>{summary.needsAttention}</td>
                  <td>{summary.allergenOpen}</td>
                  <td>{summary.dietaryTagOpen}</td>
                  <td>{summary.tvaOpen}</td>
                  <td>{summary.choiceIssues}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ops-card signature-block">
        <h2>Final restaurant sign-off</h2>
        <p className="muted">
          Sign only after kitchen recipe review, allergen verification, dietary tag confirmation, and accounting review of TVA assignments.
        </p>
        <SignatureLine label="Owner / manager" />
        <SignatureLine label="Kitchen lead" />
        <SignatureLine label="Accounting / TVA reviewer" />
      </section>
    </main>
  );
}
