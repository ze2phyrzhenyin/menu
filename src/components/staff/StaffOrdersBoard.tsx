"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatOpsDuration, localizedAllergenName, opsT } from "@/i18n/ops";
import { playAttentionTone } from "@/lib/attention-sound";
import { formatCurrency, formatDateTime, formatOrderStatus } from "@/lib/format";
import { usePolling } from "@/lib/realtime";
import { LoginForm, LogoutButton } from "@/components/auth";
import { OpsLanguageSwitcher } from "@/components/layout/OpsLanguageSwitcher";

type StaffOrderItem = {
  id: string;
  name: string;
  quantity: number;
  status: string;
  customerNote?: string | null;
  kitchenNote?: string | null;
  modifiers: Array<{ name: string; priceDeltaCents: number }>;
  allergens: Array<{ code: string; nameFr: string; nameEn: string; nameZh: string }>;
};

type StaffOrder = {
  id: string;
  orderCode: string;
  status: string;
  paymentStatus: string;
  tableSessionId?: string | null;
  tableCode: string;
  tableLabel: string;
  customerNote?: string | null;
  submittedAt: string;
  updatedAt?: string;
  ageMinutes?: number | null;
  needsAttention?: boolean;
  attentionMessages?: string[];
  tableSessionStatus?: string | null;
  tableSessionOpenedAt?: string | null;
  tableSessionAgeMinutes?: number | null;
  grandTotalCents: number;
  currency: string;
  items: StaffOrderItem[];
};

async function readJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {})
    }
  });
  const payload = (await response.json()) as { data?: T; error?: { message: string } };
  if (!response.ok || payload.error) {
    throw new Error(payload.error?.message ?? "Request failed");
  }
  return payload.data as T;
}

function allergenText(item: StaffOrderItem, locale: string) {
  return item.allergens.map((allergen) => localizedAllergenName(allergen, locale)).join(", ");
}

function orderAllergenSummary(order: StaffOrder, locale: string) {
  const allergens = new Set<string>();
  for (const item of order.items) {
    for (const allergen of item.allergens) allergens.add(localizedAllergenName(allergen, locale));
  }
  return Array.from(allergens).sort().join(", ");
}

function attentionRank(order: StaffOrder) {
  if (!order.needsAttention) return 1;
  if (order.status === "SUBMITTED") return 0;
  if (order.status === "READY") return 0.2;
  return 0.4;
}

function canCancelOrder(status: string) {
  return ["SUBMITTED", "ACCEPTED", "PREPARING", "READY"].includes(status);
}

function staffOrderMotionSignature(order: StaffOrder) {
  return [
    order.status,
    order.updatedAt ?? "",
    order.items.map((item) => `${item.id}:${item.status}:${item.quantity}`).join("|")
  ].join("::");
}

function isAuthenticationError(message: string | null) {
  return message?.toLowerCase().includes("authentication") ?? false;
}

function isOperationalOrdersRoleError(message: string | null) {
  const normalized = message?.toLowerCase() ?? "";
  return (
    normalized.includes("actor cannot list operational orders") ||
    normalized.includes("actor cannot access this restaurant") ||
    normalized.includes("forbidden")
  );
}

export function StaffOrdersBoard({
  locale,
  restaurantSlug,
  focusOrderId
}: {
  locale: string;
  restaurantSlug?: string;
  focusOrderId?: string;
}) {
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [recentlyUpdatedOrderIds, setRecentlyUpdatedOrderIds] = useState<Set<string>>(() => new Set());
  const soundEnabledRef = useRef(false);
  const previousAttentionCountRef = useRef(0);
  const previousOrderSignaturesRef = useRef<Map<string, string>>(new Map());
  const updatedOrderTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restaurantQuery = restaurantSlug ? `?restaurantSlug=${encodeURIComponent(restaurantSlug)}` : "";

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      if (updatedOrderTimer.current) clearTimeout(updatedOrderTimer.current);
    };
  }, []);

  const markChangedOrders = useCallback((nextOrders: StaffOrder[]) => {
    const previous = previousOrderSignaturesRef.current;
    const nextSignatures = new Map(nextOrders.map((order) => [order.id, staffOrderMotionSignature(order)]));
    if (previous.size > 0) {
      const changedIds = nextOrders
        .filter((order) => {
          const previousSignature = previous.get(order.id);
          return !previousSignature || previousSignature !== nextSignatures.get(order.id);
        })
        .map((order) => order.id);
      if (changedIds.length > 0) {
        setRecentlyUpdatedOrderIds(new Set(changedIds));
        if (updatedOrderTimer.current) clearTimeout(updatedOrderTimer.current);
        updatedOrderTimer.current = setTimeout(() => setRecentlyUpdatedOrderIds(new Set()), 600);
      }
    }
    previousOrderSignaturesRef.current = nextSignatures;
  }, []);

  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (restaurantSlug) params.set("restaurantSlug", restaurantSlug);
    if (statusFilter) params.set("status", statusFilter);
    const query = params.toString();
    const data = await readJson<{ orders: StaffOrder[] }>(`/api/staff/orders${query ? `?${query}` : ""}`);
    const nextAttentionCount = data.orders.filter((order) => order.needsAttention).length;
    if (soundEnabledRef.current && nextAttentionCount > previousAttentionCountRef.current) {
      playAttentionTone();
    }
    markChangedOrders(data.orders);
    previousAttentionCountRef.current = nextAttentionCount;
    setOrders(data.orders);
    setLastRefreshedAt(new Date());
    setRefreshError(null);
  }, [markChangedOrders, restaurantSlug, statusFilter]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        await loadOrders();
        if (!cancelled) setError(null);
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : opsT(locale, "couldNotLoadOrders"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [loadOrders, locale]);

  usePolling(async () => {
    try {
      await loadOrders();
    } catch (pollError) {
      setRefreshError(pollError instanceof Error ? pollError.message : opsT(locale, "refreshFailed"));
    }
  }, 7000);

  const visibleOrders = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return [...(focusOrderId ? orders.filter((order) => order.id === focusOrderId) : orders)]
      .filter((order) => (!attentionOnly ? true : order.needsAttention))
      .filter((order) => {
        if (!normalizedQuery) return true;
        return `${order.tableLabel} ${order.tableCode} ${order.orderCode}`.toLowerCase().includes(normalizedQuery);
      })
      .sort((left, right) => {
        const rank = attentionRank(left) - attentionRank(right);
        if (rank !== 0) return rank;
        return new Date(left.submittedAt).getTime() - new Date(right.submittedAt).getTime();
      });
  }, [attentionOnly, focusOrderId, orders, query]);
  const summary = useMemo(
    () => ({
      submitted: orders.filter((order) => order.status === "SUBMITTED").length,
      ready: orders.filter((order) => order.status === "READY").length,
      allergenNotes: orders.reduce((count, order) => count + order.items.filter((item) => item.allergens.length > 0).length, 0),
      attention: orders.filter((order) => order.needsAttention).length,
      longSessions: orders.filter((order) => (order.tableSessionAgeMinutes ?? 0) >= 120).length
    }),
    [orders]
  );
  const isRoleError = isOperationalOrdersRoleError(error);
  const isRefreshRoleError = isOperationalOrdersRoleError(refreshError);
  const shouldShowLogin = isAuthenticationError(error) || isRoleError;
  const displayedError = isRoleError ? opsT(locale, "staffRoleRequired") : error;
  const displayedRefreshError = isRefreshRoleError ? opsT(locale, "staffRoleRequired") : refreshError;

  async function mutate(path: string, body?: unknown) {
    setBusyId(path);
    try {
      await readJson(path, {
        method: "PATCH",
        body: body ? JSON.stringify(body) : undefined
      });
      await loadOrders();
      setError(null);
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : opsT(locale, "actionFailed"));
    } finally {
      setBusyId(null);
    }
  }

  async function closeSession(order: StaffOrder) {
    if (!order.tableSessionId) return;
    const confirmed = window.confirm(
      `${opsT(locale, "closeTableConfirmPrefix")} ${order.tableLabel}? ${opsT(locale, "closeTableConfirmSuffix")}`
    );
    if (!confirmed) return;
    setBusyId(order.tableSessionId);
    try {
      await readJson(`/api/staff/table-sessions/${encodeURIComponent(order.tableSessionId)}/close`, {
        method: "POST",
        body: JSON.stringify({})
      });
      await loadOrders();
      setError(null);
    } catch (closeError) {
      setError(closeError instanceof Error ? closeError.message : opsT(locale, "couldNotCloseTableSession"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="ops-page">
      <header className="ops-header">
        <div>
          <p className="eyebrow">{opsT(locale, "staffMvp")}</p>
          <h1>{opsT(locale, "staffBoardTitle")}</h1>
          <p className="muted">{opsT(locale, "staffBoardDescription")}</p>
        </div>
        <div className="ops-header-actions">
          <OpsLanguageSwitcher locale={locale} />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">{opsT(locale, "activeOrders")}</option>
            <option value="SUBMITTED">{formatOrderStatus("SUBMITTED", locale)}</option>
            <option value="ACCEPTED">{formatOrderStatus("ACCEPTED", locale)}</option>
            <option value="PREPARING">{formatOrderStatus("PREPARING", locale)}</option>
            <option value="READY">{formatOrderStatus("READY", locale)}</option>
            <option value="SERVED,REJECTED,CANCELLED">{opsT(locale, "closedOrders")}</option>
          </select>
          <LogoutButton locale={locale} />
        </div>
      </header>
      <section className="ops-toolbar" aria-label={opsT(locale, "staffQueueTools")}>
        <input
          aria-label={opsT(locale, "searchTableOrOrder")}
          placeholder={opsT(locale, "tableOrOrder")}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button className="secondary-button" type="button" onClick={() => void loadOrders()}>
          {opsT(locale, "refresh")}
        </button>
        <label className="toggle-row">
          <input type="checkbox" checked={attentionOnly} onChange={(event) => setAttentionOnly(event.target.checked)} />
          {opsT(locale, "attentionOnly")}
        </label>
        <label className="toggle-row">
          <input type="checkbox" checked={soundEnabled} onChange={(event) => setSoundEnabled(event.target.checked)} />
          {opsT(locale, "alertSound")}
        </label>
        <span className="ops-refresh-status">
          {lastRefreshedAt
            ? `${opsT(locale, "lastRefresh")} ${formatDateTime(lastRefreshedAt.toISOString(), locale)}`
            : opsT(locale, "notRefreshedYet")}
        </span>
      </section>

      {loading ? <p className="muted">{opsT(locale, "loadingOrders")}</p> : null}
      {error ? <p className="danger-text">{displayedError}</p> : null}
      {refreshError ? (
        <p className="notice">
          {opsT(locale, "refreshWarning")}: {displayedRefreshError}
        </p>
      ) : null}
      {shouldShowLogin ? (
        <LoginForm
          defaultEmail={restaurantSlug === "au-gascon" ? "au-waiter@example.invalid" : "waiter@example.invalid"}
          locale={locale}
          redirectTo={`/${locale}/staff/orders${restaurantQuery}`}
          title={opsT(locale, "staffLogin")}
        />
      ) : null}
      {summary.attention > 0 ? (
        <section className="attention-banner" role="status">
          <strong>
            {summary.attention} {opsT(locale, "orderNeedsAttention")}
          </strong>
          <span>{opsT(locale, "staffAttentionHint")}</span>
        </section>
      ) : null}
      <section className="ops-grid ops-summary-grid" aria-label={opsT(locale, "staffQueueTools")}>
        <article className="ops-card">
          <h2>{opsT(locale, "needsAcceptance")}</h2>
          <strong>{summary.submitted}</strong>
        </article>
        <article className="ops-card">
          <h2>{opsT(locale, "readyToServe")}</h2>
          <strong>{summary.ready}</strong>
        </article>
        <article className="ops-card">
          <h2>{opsT(locale, "allergenNotes")}</h2>
          <strong>{summary.allergenNotes}</strong>
        </article>
        <article className="ops-card">
          <h2>{opsT(locale, "needsAttention")}</h2>
          <strong>{summary.attention}</strong>
        </article>
        <article className="ops-card">
          <h2>{opsT(locale, "longSessions")}</h2>
          <strong>{summary.longSessions}</strong>
        </article>
      </section>
      {visibleOrders.length === 0 && !loading ? <p className="muted">{opsT(locale, "noOrdersInView")}</p> : null}

      <section className="ops-grid">
        {visibleOrders.map((order) => {
          const cardClassName = [
            "ops-card",
            order.needsAttention ? "ops-card-attention" : "",
            recentlyUpdatedOrderIds.has(order.id) ? "ops-card-updated" : ""
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <article className={cardClassName} key={order.id}>
              <div className="ops-card-header">
                <div>
                  <strong>{order.tableLabel}</strong>
                  <p className="muted">{order.orderCode}</p>
                </div>
                <span className="badge">{formatOrderStatus(order.status, locale)}</span>
              </div>
              <p className="muted">
                {formatDateTime(order.submittedAt, locale)}
                {formatOpsDuration(order.ageMinutes, locale) ? ` · ${opsT(locale, "age")} ${formatOpsDuration(order.ageMinutes, locale)}` : ""}
                {formatOpsDuration(order.tableSessionAgeMinutes, locale)
                  ? ` · ${opsT(locale, "tableOpen")} ${formatOpsDuration(order.tableSessionAgeMinutes, locale)}`
                  : ""}
              </p>
              {order.needsAttention && order.attentionMessages?.length ? (
                <div className="attention-alert" role="alert">
                  <strong>{opsT(locale, "attention")}</strong>
                  <span>{order.attentionMessages.join("; ")}</span>
                </div>
              ) : null}
              {orderAllergenSummary(order, locale) ? (
                <div className="allergen-alert" role="alert">
                  <strong>{opsT(locale, "allergenCheck")}</strong>
                  <span>{orderAllergenSummary(order, locale)}</span>
                </div>
              ) : null}
              {order.customerNote ? (
                <p className="notice">
                  {opsT(locale, "guestNote")}: {order.customerNote}
                </p>
              ) : null}
              <div className="ops-list">
                {order.items.map((item) => (
                  <div className="ops-row" key={item.id}>
                    <div>
                      <strong>
                        {item.quantity}x {item.name}
                      </strong>
                      {item.customerNote ? (
                        <p className="muted">
                          {opsT(locale, "note")}: {item.customerNote}
                        </p>
                      ) : null}
                      {item.modifiers.length > 0 ? (
                        <ul className="cart-modifier-list">
                          {item.modifiers.map((modifier) => (
                            <li key={modifier.name}>
                              {modifier.name}
                              {modifier.priceDeltaCents > 0 ? ` +${formatCurrency(modifier.priceDeltaCents, order.currency, locale)}` : ""}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {item.allergens.length > 0 ? (
                        <p className="danger-text">
                          {opsT(locale, "allergens")}: {allergenText(item, locale)}
                        </p>
                      ) : null}
                    </div>
                    <span>{formatOrderStatus(item.status, locale)}</span>
                  </div>
                ))}
              </div>
              <div className="total-row">
                <span>{opsT(locale, "total")}</span>
                <strong>{formatCurrency(order.grandTotalCents, order.currency, locale)}</strong>
              </div>
              <div className="ops-actions">
                <button
                  className="primary-button"
                  type="button"
                  disabled={order.status !== "SUBMITTED" || Boolean(busyId)}
                  onClick={() => mutate(`/api/staff/orders/${order.id}/accept`)}
                >
                  {opsT(locale, "accept")}
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={order.status !== "SUBMITTED" || Boolean(busyId)}
                  onClick={() => {
                    const reason = window.prompt(opsT(locale, "reasonForRejection"));
                    if (
                      reason &&
                      window.confirm(`${opsT(locale, "rejectConfirmPrefix")} ${order.orderCode}? ${opsT(locale, "rejectConfirmSuffix")}`)
                    ) {
                      mutate(`/api/staff/orders/${order.id}/reject`, { reason });
                    }
                  }}
                >
                  {opsT(locale, "reject")}
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={order.status !== "READY" || Boolean(busyId)}
                  onClick={() => {
                    if (
                      window.confirm(
                        `${opsT(locale, "servedConfirmPrefix")} ${order.orderCode} ${opsT(locale, "servedConfirmSuffix")} ${order.tableLabel}?`
                      )
                    ) {
                      mutate(`/api/staff/orders/${order.id}/status`, { status: "SERVED" });
                    }
                  }}
                >
                  {opsT(locale, "servedAction")}
                </button>
                <button
                  className="secondary-button danger-button"
                  type="button"
                  disabled={!canCancelOrder(order.status) || Boolean(busyId)}
                  onClick={() => {
                    const reason = window.prompt(opsT(locale, "reasonForCancellation"));
                    if (
                      reason &&
                      window.confirm(`${opsT(locale, "cancelConfirmPrefix")} ${order.orderCode}? ${opsT(locale, "cancelConfirmSuffix")}`)
                    ) {
                      mutate(`/api/staff/orders/${order.id}/status`, { status: "CANCELLED", reason });
                    }
                  }}
                >
                  {opsT(locale, "cancel")}
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={!order.tableSessionId || Boolean(busyId)}
                  onClick={() => closeSession(order)}
                >
                  {opsT(locale, "closeTable")}
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
