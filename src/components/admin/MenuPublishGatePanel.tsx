"use client";

import { useEffect, useMemo, useState } from "react";

type PublishIssue = {
  menuItemId: string;
  sku: string;
  category: string;
  itemFr: string;
  code: string;
  severity: "blocker" | "warning";
  message: string;
};

type PublishGateSummary = {
  restaurantSlug: string;
  generatedAt: string;
  publishable: boolean;
  totalItems: number;
  activeItems: number;
  inactiveItems: number;
  soldOutItems: number;
  confirmedItems: number;
  pendingItems: number;
  rejectedItems: number;
  missingTranslationItems: number;
  priceIssueItems: number;
  needsAttentionItems: number;
  issues: PublishIssue[];
};

type GatePayload = { data?: PublishGateSummary; error?: { message: string } };

type MenuPublication = {
  id: string;
  version: number;
  checksum: string;
  totalItems: number;
  activeItems: number;
  notes: string | null;
  createdAt: string;
  publishedBy: { name: string | null; email: string; role: string } | null;
};

type PublicationStatus = {
  currentChecksum: string;
  currentSnapshotLocked: boolean;
  currentPublication: { id: string; version: number; checksum: string; createdAt: string } | null;
  latestPublication: { id: string; version: number; checksum: string; createdAt: string } | null;
  drift?: PublicationDriftSummary;
};

type PublicationsPayload = {
  data?: { publications: MenuPublication[]; publication?: MenuPublication; status?: PublicationStatus };
  error?: { message: string };
};

type PublicationDriftItem = {
  menuItemId: string;
  sku: string | null;
  name: string;
  reasons: string[];
};

type PublicationDriftSummary = {
  status: "no_locked_version" | "current_locked" | "changed_since_latest";
  message: string;
  qrPrintRecommendation: "lock_menu_before_printing" | "safe_to_print_locked_version" | "no_locked_version";
  currentChecksum: string;
  latestChecksum: string | null;
  latestVersion: number | null;
  lockedVersion: number | null;
  counts: {
    currentItems: number;
    currentActiveItems: number;
    latestItems: number;
    latestActiveItems: number;
    addedItems: number;
    removedItems: number;
    changedItems: number;
  };
  addedItems: PublicationDriftItem[];
  removedItems: PublicationDriftItem[];
  changedItems: PublicationDriftItem[];
};

async function readPublishGate(restaurantSlug: string): Promise<PublishGateSummary> {
  const response = await fetch(`/api/admin/menu-review/publish-gate?restaurantSlug=${encodeURIComponent(restaurantSlug)}`, {
    cache: "no-store"
  });
  const payload = (await response.json()) as GatePayload;
  if (!response.ok || payload.error || !payload.data) {
    throw new Error(payload.error?.message ?? "Could not load publish gate");
  }
  return payload.data;
}

async function readPublications(restaurantSlug: string): Promise<{ publications: MenuPublication[]; status: PublicationStatus | null }> {
  const response = await fetch(`/api/admin/menu-review/publications?restaurantSlug=${encodeURIComponent(restaurantSlug)}`, {
    cache: "no-store"
  });
  const payload = (await response.json()) as PublicationsPayload;
  if (!response.ok || payload.error || !payload.data) {
    throw new Error(payload.error?.message ?? "Could not load menu publications");
  }
  return { publications: payload.data.publications, status: payload.data.status ?? null };
}

async function lockPublication(restaurantSlug: string, notes: string): Promise<MenuPublication> {
  const response = await fetch(`/api/admin/menu-review/publications?restaurantSlug=${encodeURIComponent(restaurantSlug)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ notes: notes.trim() || undefined })
  });
  const payload = (await response.json()) as PublicationsPayload;
  if (!response.ok || payload.error || !payload.data?.publication) {
    throw new Error(payload.error?.message ?? "Could not lock menu publication");
  }
  return payload.data.publication;
}

export function MenuPublishGatePanel({ restaurantSlug }: { restaurantSlug: string }) {
  const [summary, setSummary] = useState<PublishGateSummary | null>(null);
  const [publications, setPublications] = useState<MenuPublication[]>([]);
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus | null>(null);
  const [publicationNotes, setPublicationNotes] = useState("");
  const [publicationMessage, setPublicationMessage] = useState<string | null>(null);
  const [selectedIssueCode, setSelectedIssueCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [locking, setLocking] = useState(false);

  useEffect(() => {
    const queryIssueCode =
      typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("blockerCode")?.trim() || null;
    setSelectedIssueCode(queryIssueCode);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        setLoading(true);
        const [next, nextPublications] = await Promise.all([readPublishGate(restaurantSlug), readPublications(restaurantSlug)]);
        if (!cancelled) {
          setSummary(next);
          setPublications(nextPublications.publications);
          setPublicationStatus(nextPublications.status);
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load publish gate");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [restaurantSlug]);

  const filteredIssues = useMemo(() => {
    const issues = summary?.issues ?? [];
    return selectedIssueCode ? issues.filter((issue) => issue.code === selectedIssueCode) : issues;
  }, [selectedIssueCode, summary?.issues]);
  const visibleIssues = useMemo(() => filteredIssues.slice(0, 80), [filteredIssues]);
  const issueCodeSummary = useMemo(() => {
    const counts = new Map<string, number>();
    for (const issue of summary?.issues ?? []) counts.set(issue.code, (counts.get(issue.code) ?? 0) + 1);
    return Array.from(counts.entries())
      .map(([code, count]) => ({ code, count }))
      .sort((left, right) => right.count - left.count || left.code.localeCompare(right.code));
  }, [summary?.issues]);
  const blockedItemSummary = useMemo(() => {
    const grouped = new Map<
      string,
      {
        menuItemId: string;
        sku: string;
        category: string;
        itemFr: string;
        count: number;
        codes: Set<string>;
      }
    >();
    for (const issue of filteredIssues) {
      const current =
        grouped.get(issue.menuItemId) ??
        {
          menuItemId: issue.menuItemId,
          sku: issue.sku,
          category: issue.category,
          itemFr: issue.itemFr,
          count: 0,
          codes: new Set<string>()
        };
      current.count += 1;
      current.codes.add(issue.code);
      grouped.set(issue.menuItemId, current);
    }
    return Array.from(grouped.values())
      .map((item) => ({
        ...item,
        codes: Array.from(item.codes).sort()
      }))
      .sort((left, right) => right.count - left.count || left.itemFr.localeCompare(right.itemFr));
  }, [filteredIssues]);
  const visibleBlockedItems = useMemo(() => blockedItemSummary.slice(0, 40), [blockedItemSummary]);
  const lockDisabled = !summary?.publishable || locking || Boolean(publicationStatus?.currentSnapshotLocked);
  const publishGateReturnUrl = selectedIssueCode
    ? `/fr/admin/menu-review/publish-gate?restaurantSlug=${encodeURIComponent(restaurantSlug)}&blockerCode=${encodeURIComponent(selectedIssueCode)}`
    : `/fr/admin/menu-review/publish-gate?restaurantSlug=${encodeURIComponent(restaurantSlug)}`;

  async function handleLockPublication() {
    if (!summary?.publishable) return;
    try {
      setLocking(true);
      setPublicationMessage(null);
      const publication = await lockPublication(restaurantSlug, publicationNotes);
      const nextPublications = await readPublications(restaurantSlug);
      setPublications(nextPublications.publications);
      setPublicationStatus(nextPublications.status);
      setPublicationNotes("");
      setPublicationMessage(`Menu version ${publication.version} locked. Checksum ${publication.checksum.slice(0, 12)}...`);
    } catch (lockError) {
      setPublicationMessage(lockError instanceof Error ? lockError.message : "Could not lock menu publication");
    } finally {
      setLocking(false);
    }
  }

  function selectIssueCode(code: string | null) {
    setSelectedIssueCode(code);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set("blockerCode", code);
    } else {
      url.searchParams.delete("blockerCode");
    }
    window.history.replaceState(null, "", `${url.pathname}?${url.searchParams.toString()}`);
  }

  return (
    <main className="ops-page publish-gate-page">
      <header className="ops-header">
        <div>
          <p className="eyebrow">Guest menu readiness</p>
          <h1>Ready for guest menu</h1>
          <p className="muted">
            Restaurant: <strong>{restaurantSlug}</strong>
            {summary?.generatedAt ? <> | Checked: {new Date(summary.generatedAt).toLocaleString("fr-FR")}</> : null}
          </p>
        </div>
        <div className="inline-actions">
          <a className="secondary-button" href={`/fr/admin/menu-review?restaurantSlug=${encodeURIComponent(restaurantSlug)}`}>
            Back to review
          </a>
          <a className="secondary-button" href={`/fr/admin/menu-review/sign-off?restaurantSlug=${encodeURIComponent(restaurantSlug)}`}>
            Sign-off summary
          </a>
          <a
            className="secondary-button"
            href={`/api/admin/menu-review/publish-gate?restaurantSlug=${encodeURIComponent(restaurantSlug)}&format=csv`}
          >
            Blockers CSV
          </a>
          <a
            className="secondary-button"
            href={`/api/admin/menu-review/publish-gate?restaurantSlug=${encodeURIComponent(restaurantSlug)}&format=item-summary-csv`}
          >
            Item summary CSV
          </a>
          <a
            className="secondary-button"
            href={`/api/admin/menu-review/publish-gate?restaurantSlug=${encodeURIComponent(restaurantSlug)}&format=html`}
          >
            Print blockers
          </a>
        </div>
      </header>

      {error ? <p className="danger-text">{error}</p> : null}
      {loading ? <p className="muted">Checking publish readiness...</p> : null}

      {summary ? (
        <>
          <section className={summary.publishable ? "notice" : "ops-card publish-blocked"} data-testid="menu-publish-gate-status">
            <h2>{summary.publishable ? "Guest menu can be published" : "Guest menu is blocked"}</h2>
            <p>
              Production public menu access is blocked while active items have pending/rejected compliance review, unresolved structured
              allergen/dietary/TVA flags, missing supported translations, or invalid prices.
            </p>
          </section>

          <section className="ops-card final-publish-checklist" data-testid="final-publish-checklist">
            <div className="section-heading-row">
              <div>
                <h2>Final publication checklist</h2>
                <p className="muted">Use this before printing QR cards or treating a menu snapshot as restaurant evidence.</p>
              </div>
            </div>
            <div className="checklist-grid">
              <div className={summary.publishable ? "checklist-item checklist-ok" : "checklist-item checklist-blocked"}>
                <strong>Structured blockers</strong>
                <span>{summary.publishable ? "No active publish blockers." : `${summary.issues.length} blocker(s) remain.`}</span>
              </div>
              <div className={summary.pendingItems + summary.rejectedItems === 0 ? "checklist-item checklist-ok" : "checklist-item checklist-blocked"}>
                <strong>Restaurant review</strong>
                <span>
                  {summary.pendingItems + summary.rejectedItems === 0
                    ? "All active rows are confirmed."
                    : `${summary.pendingItems} pending, ${summary.rejectedItems} rejected.`}
                </span>
              </div>
              <div className={publicationStatus?.drift?.status === "current_locked" ? "checklist-item checklist-ok" : "checklist-item checklist-blocked"}>
                <strong>Locked snapshot</strong>
                <span>
                  {publicationStatus?.drift?.status === "current_locked"
                    ? `Locked version v${publicationStatus.drift.lockedVersion}.`
                    : "Lock a reviewed snapshot before QR printing."}
                </span>
              </div>
              <div className="checklist-item checklist-ok">
                <strong>V1 boundary</strong>
                <span>No online payment, POS integration, receipt issuing, or external AI approval is part of this gate.</span>
              </div>
            </div>
          </section>

          <section className="ops-card">
            <div className="ops-card-header">
              <div>
                <h2>Locked menu versions</h2>
                <p className="muted">
                  Lock a reviewed guest-menu snapshot before printing QR codes or asking the restaurant to sign off.
                </p>
              </div>
            </div>
            <div className="publication-lock-panel">
              <label>
                Version notes
                <textarea
                  value={publicationNotes}
                  maxLength={1000}
                  onChange={(event) => setPublicationNotes(event.target.value)}
                  placeholder="Optional: owner/kitchen/accounting sign-off context."
                />
              </label>
              <button
                className="primary-button"
                type="button"
                disabled={lockDisabled}
                onClick={handleLockPublication}
              >
                {locking ? "Locking..." : "Lock menu version"}
              </button>
            </div>
            {publicationStatus ? (
              <p className="muted">
                Current checksum: <code>{publicationStatus.currentChecksum.slice(0, 12)}</code>
                {publicationStatus.currentSnapshotLocked && publicationStatus.currentPublication ? (
                  <> | already locked as v{publicationStatus.currentPublication.version}</>
                ) : publicationStatus.latestPublication ? (
                  <> | latest locked version: v{publicationStatus.latestPublication.version}</>
                ) : null}
              </p>
            ) : null}
            {!summary.publishable ? (
              <p className="muted">Resolve blocking issues before locking a public menu version.</p>
            ) : publicationStatus?.currentSnapshotLocked ? (
              <p className="review-ok">The current menu snapshot is already locked. Edit the menu before creating another version.</p>
            ) : null}
            {publicationStatus?.drift ? (
              <div
                className={publicationStatus.drift.status === "current_locked" ? "notice" : "ops-card publish-blocked"}
                data-testid="publication-drift-summary"
              >
                <h3>QR print readiness</h3>
                <p>{publicationStatus.drift.message}</p>
                <div className="ops-grid ops-summary-grid">
                  <div>
                    <span className="muted">Current items</span>
                    <strong>{publicationStatus.drift.counts.currentItems}</strong>
                  </div>
                  <div>
                    <span className="muted">Changed</span>
                    <strong>{publicationStatus.drift.counts.changedItems}</strong>
                  </div>
                  <div>
                    <span className="muted">Added</span>
                    <strong>{publicationStatus.drift.counts.addedItems}</strong>
                  </div>
                  <div>
                    <span className="muted">Removed</span>
                    <strong>{publicationStatus.drift.counts.removedItems}</strong>
                  </div>
                </div>
                {publicationStatus.drift.status !== "current_locked" ? (
                  <p className="danger-text">
                    Do not print or hand out new QR materials until the restaurant signs off and a fresh menu version is locked.
                  </p>
                ) : (
                  <p className="review-ok">
                    QR materials can reference locked version v{publicationStatus.drift.lockedVersion}. Keep the evidence HTML with the signed copy.
                  </p>
                )}
                {publicationStatus.drift.changedItems.length > 0 ? (
                  <details>
                    <summary>Changed items to review</summary>
                    <ul className="compact-list">
                      {publicationStatus.drift.changedItems.slice(0, 8).map((item) => (
                        <li key={item.menuItemId}>
                          <strong>{item.name}</strong>
                          {item.sku ? <> ({item.sku})</> : null}: {item.reasons.join(", ")}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </div>
            ) : null}
            {publicationMessage ? <p className={publicationMessage.startsWith("Menu version") ? "review-ok" : "danger-text"}>{publicationMessage}</p> : null}

            {publications.length === 0 ? (
              <p className="muted">No locked versions yet.</p>
            ) : (
              <div className="review-table-wrap">
                <table className="review-table publication-table">
                  <thead>
                    <tr>
                      <th>Version</th>
                      <th>Locked at</th>
                      <th>Items</th>
                      <th>Checksum</th>
                      <th>Locked by</th>
                      <th>Notes</th>
                      <th>Export</th>
                    </tr>
                  </thead>
                  <tbody>
                    {publications.map((publication) => (
                      <tr key={publication.id}>
                        <td>
                          <strong>v{publication.version}</strong>
                        </td>
                        <td>{new Date(publication.createdAt).toLocaleString("fr-FR")}</td>
                        <td>
                          {publication.activeItems}/{publication.totalItems}
                        </td>
                        <td>
                          <code>{publication.checksum.slice(0, 12)}</code>
                        </td>
                        <td>{publication.publishedBy?.name ?? publication.publishedBy?.email ?? "Unknown"}</td>
                        <td>{publication.notes ?? "-"}</td>
	                        <td>
	                          <div className="inline-actions">
	                            <a
	                              className="secondary-button"
	                              href={`/api/admin/menu-review/publications/${publication.id}?restaurantSlug=${encodeURIComponent(restaurantSlug)}&format=evidence-html`}
	                            >
	                              Evidence HTML
	                            </a>
	                            <a
	                              className="secondary-button"
	                              href={`/api/admin/menu-review/publications/${publication.id}?restaurantSlug=${encodeURIComponent(restaurantSlug)}&format=snapshot-json`}
	                            >
	                              Snapshot JSON
	                            </a>
	                          </div>
	                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="ops-grid ops-summary-grid" aria-label="Publish gate summary">
            <article className="ops-card">
              <h2>Active items</h2>
              <strong>{summary.activeItems}</strong>
            </article>
            <article className="ops-card">
              <h2>Pending</h2>
              <strong>{summary.pendingItems}</strong>
            </article>
            <article className="ops-card">
              <h2>Rejected</h2>
              <strong>{summary.rejectedItems}</strong>
            </article>
            <article className="ops-card">
              <h2>Confirmed</h2>
              <strong>{summary.confirmedItems}</strong>
            </article>
            <article className="ops-card">
              <h2>Needs attention</h2>
              <strong>{summary.needsAttentionItems}</strong>
            </article>
            <article className="ops-card">
              <h2>Sold out</h2>
              <strong>{summary.soldOutItems}</strong>
              <p className="muted">Tracked, but not a blocker by itself.</p>
            </article>
          </section>

          <section className="ops-card">
            <div className="ops-card-header">
              <div>
                <h2>Blocking issues</h2>
                <p className="muted">
                  Showing first {visibleIssues.length} of {filteredIssues.length} filtered issue(s).
                  {selectedIssueCode ? <> Filtered by <strong>{selectedIssueCode}</strong>.</> : null}
                </p>
              </div>
            </div>
            {visibleIssues.length === 0 ? (
              <p className="review-ok">No blocking issues found.</p>
            ) : (
              <>
                <div className="issue-code-summary" aria-label="Blocking issue code summary">
                  <button
                    className={selectedIssueCode ? "secondary-button" : "primary-button"}
                    type="button"
                    onClick={() => selectIssueCode(null)}
                  >
                    All blockers: {summary.issues.length}
                  </button>
                  {issueCodeSummary.map((issue) => (
                    <button
                      className={selectedIssueCode === issue.code ? "primary-button" : "secondary-button"}
                      key={issue.code}
                      type="button"
                      onClick={() => selectIssueCode(issue.code)}
                    >
                      {issue.code}: {issue.count}
                    </button>
                  ))}
                </div>
                <section className="ops-card nested-card blocked-item-summary" data-testid="blocked-item-summary">
                  <div className="ops-card-header">
                    <div>
                      <h3>Blocked item summary</h3>
                      <p className="muted">
                        {visibleBlockedItems.length} item(s) shown from {blockedItemSummary.length} affected item(s). Use this before the
                        detailed issue log when a large menu has repeated blockers.
                      </p>
                    </div>
                  </div>
                  <div className="review-table-wrap">
                    <table className="review-table compact-review-table">
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th>Category</th>
                          <th>Blockers</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleBlockedItems.map((item) => (
                          <tr data-testid="blocked-item-row" key={item.menuItemId}>
                            <td>
                              <strong>{item.itemFr}</strong>
                              <span className="muted">{item.sku}</span>
                            </td>
                            <td>{item.category}</td>
                            <td>
                              <strong>{item.count}</strong>
                              <span className="muted">{item.codes.join(", ")}</span>
                            </td>
                            <td>
                              <div className="inline-actions">
                                <a
                                  className="secondary-button"
                                  href={`/fr/admin/menu-review?restaurantSlug=${encodeURIComponent(restaurantSlug)}&focusItemId=${encodeURIComponent(item.menuItemId)}&returnTo=${encodeURIComponent(publishGateReturnUrl)}`}
                                >
                                  Review item
                                </a>
                                <a
                                  className="secondary-button"
                                  href={`/fr/admin/menu-items/${item.menuItemId}?restaurantSlug=${encodeURIComponent(restaurantSlug)}${item.codes[0] ? `&blockerCode=${encodeURIComponent(item.codes[0])}` : ""}&returnTo=${encodeURIComponent(publishGateReturnUrl)}`}
                                >
                                  Edit item
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                <div className="review-table-wrap">
                  <table className="review-table publish-gate-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Category</th>
                        <th>Code</th>
                        <th>Message</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleIssues.map((issue, index) => (
                        <tr key={`${issue.menuItemId}-${issue.code}-${index}`}>
                          <td>
                            <strong>{issue.itemFr}</strong>
                            <span className="muted">{issue.sku}</span>
                          </td>
                          <td>{issue.category}</td>
                          <td>
                            <span className="review-flag">{issue.code}</span>
                          </td>
                          <td>{issue.message}</td>
                          <td>
                            <div className="inline-actions">
                              <a
                                className="secondary-button"
                                href={`/fr/admin/menu-review?restaurantSlug=${encodeURIComponent(restaurantSlug)}&focusItemId=${encodeURIComponent(issue.menuItemId)}&returnTo=${encodeURIComponent(publishGateReturnUrl)}`}
                              >
                                Review item
                              </a>
                              <a
                                className="secondary-button"
                                href={`/fr/admin/menu-items/${issue.menuItemId}?restaurantSlug=${encodeURIComponent(restaurantSlug)}&blockerCode=${encodeURIComponent(issue.code)}&returnTo=${encodeURIComponent(publishGateReturnUrl)}`}
                              >
                                Edit item
                              </a>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}
