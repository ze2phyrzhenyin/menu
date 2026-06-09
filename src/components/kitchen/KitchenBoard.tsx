"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatOpsDuration, localizedAllergenName, opsT } from "@/i18n/ops";
import { playAttentionTone } from "@/lib/attention-sound";
import { formatCurrency, formatDateTime, formatOrderStatus } from "@/lib/format";
import { usePolling } from "@/lib/realtime";
import { LoginForm, LogoutButton } from "@/components/auth";
import { OpsLanguageSwitcher } from "@/components/layout/OpsLanguageSwitcher";

type KitchenOrder = {
  id: string;
  orderCode: string;
  status: string;
  tableLabel: string;
  submittedAt: string;
  updatedAt?: string;
  ageMinutes?: number | null;
  needsAttention?: boolean;
  attentionMessages?: string[];
  currency: string;
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    status: string;
    customerNote?: string | null;
    modifiers: Array<{ name: string; priceDeltaCents: number }>;
    allergens: Array<{ code: string; nameFr: string; nameEn: string; nameZh: string }>;
  }>;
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

function allergensForItem(item: KitchenOrder["items"][number], locale: string) {
  return item.allergens.map((allergen) => localizedAllergenName(allergen, locale)).join(", ");
}

function orderAllergenSummary(order: KitchenOrder, locale: string) {
  const allergens = new Set<string>();
  for (const item of order.items) {
    for (const allergen of item.allergens) allergens.add(localizedAllergenName(allergen, locale));
  }
  return Array.from(allergens).sort().join(", ");
}

function kitchenOrderMotionSignature(order: KitchenOrder) {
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

export function KitchenBoard({ locale, restaurantSlug }: { locale: string; restaurantSlug?: string }) {
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<"attention" | "oldest" | "table">("attention");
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

  const markChangedOrders = useCallback((nextOrders: KitchenOrder[]) => {
    const previous = previousOrderSignaturesRef.current;
    const nextSignatures = new Map(nextOrders.map((order) => [order.id, kitchenOrderMotionSignature(order)]));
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
    const params = new URLSearchParams({ view: "kitchen" });
    if (restaurantSlug) params.set("restaurantSlug", restaurantSlug);
    const data = await readJson<{ orders: KitchenOrder[] }>(`/api/staff/orders?${params.toString()}`);
    const nextAttentionCount = data.orders.filter((order) => order.needsAttention).length;
    if (soundEnabledRef.current && nextAttentionCount > previousAttentionCountRef.current) {
      playAttentionTone();
    }
    markChangedOrders(data.orders);
    previousAttentionCountRef.current = nextAttentionCount;
    setOrders(data.orders);
    setLastRefreshedAt(new Date());
    setRefreshError(null);
  }, [markChangedOrders, restaurantSlug]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        await loadOrders();
        if (!cancelled) setError(null);
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : opsT(locale, "couldNotLoadKitchenOrders"));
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
  }, 6000);

  const summary = useMemo(
    () => ({
      accepted: orders.filter((order) => order.status === "ACCEPTED").length,
      preparing: orders.filter((order) => order.status === "PREPARING").length,
      allergenNotes: orders.reduce((count, order) => count + order.items.filter((item) => item.allergens.length > 0).length, 0),
      attention: orders.filter((order) => order.needsAttention).length
    }),
    [orders]
  );
  const visibleOrders = useMemo(
    () => {
      const normalizedQuery = query.trim().toLowerCase();
      return [...orders]
        .filter((order) => (!statusFilter ? true : order.status === statusFilter))
        .filter((order) => (!attentionOnly ? true : order.needsAttention))
        .filter((order) => {
          if (!normalizedQuery) return true;
          return `${order.tableLabel} ${order.orderCode}`.toLowerCase().includes(normalizedQuery);
        })
        .sort((left, right) => {
          if (sortMode === "table") return left.tableLabel.localeCompare(right.tableLabel);
          if (sortMode === "attention" && Boolean(left.needsAttention) !== Boolean(right.needsAttention)) return left.needsAttention ? -1 : 1;
          return new Date(left.submittedAt).getTime() - new Date(right.submittedAt).getTime();
        });
    },
    [attentionOnly, orders, query, sortMode, statusFilter]
  );
  const isRoleError = isOperationalOrdersRoleError(error);
  const isRefreshRoleError = isOperationalOrdersRoleError(refreshError);
  const shouldShowLogin = isAuthenticationError(error) || isRoleError;
  const displayedError = isRoleError ? opsT(locale, "kitchenRoleRequired") : error;
  const displayedRefreshError = isRefreshRoleError ? opsT(locale, "kitchenRoleRequired") : refreshError;

  async function updateOrder(orderId: string, status: "PREPARING" | "READY") {
    setBusyId(orderId);
    try {
      await readJson(`/api/staff/orders/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      await loadOrders();
      setError(null);
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : opsT(locale, "couldNotUpdateKitchenStatus"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="ops-page kitchen-board">
      <header className="ops-header">
        <div>
          <p className="eyebrow">{opsT(locale, "kitchenMvp")}</p>
          <h1>{opsT(locale, "kitchenBoardTitle")}</h1>
          <p className="muted">{opsT(locale, "kitchenBoardDescription")}</p>
        </div>
        <div className="ops-header-actions">
          <OpsLanguageSwitcher locale={locale} />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">{opsT(locale, "allKitchenOrders")}</option>
            <option value="ACCEPTED">{opsT(locale, "waitingStart")}</option>
            <option value="PREPARING">{formatOrderStatus("PREPARING", locale)}</option>
            <option value="READY">{formatOrderStatus("READY", locale)}</option>
          </select>
          <LogoutButton locale={locale} />
        </div>
      </header>
      <section className="ops-toolbar" aria-label={opsT(locale, "kitchenQueueTools")}>
        <input
          aria-label={opsT(locale, "searchTableOrOrder")}
          placeholder={opsT(locale, "tableOrOrder")}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select
          aria-label={opsT(locale, "kitchenSort")}
          value={sortMode}
          onChange={(event) => setSortMode(event.target.value as "attention" | "oldest" | "table")}
        >
          <option value="attention">{opsT(locale, "attentionFirst")}</option>
          <option value="oldest">{opsT(locale, "oldestFirst")}</option>
          <option value="table">{opsT(locale, "tableName")}</option>
        </select>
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

      {loading ? <p className="muted">{opsT(locale, "loadingKitchenOrders")}</p> : null}
      {error ? <p className="danger-text">{displayedError}</p> : null}
      {refreshError ? (
        <p className="notice">
          {opsT(locale, "refreshWarning")}: {displayedRefreshError}
        </p>
      ) : null}
      {shouldShowLogin ? (
        <LoginForm
          defaultEmail={restaurantSlug === "au-gascon" ? "au-kitchen@example.invalid" : "kitchen@example.invalid"}
          locale={locale}
          redirectTo={`/${locale}/kitchen${restaurantQuery}`}
          title={opsT(locale, "kitchenLogin")}
        />
      ) : null}
      {summary.attention > 0 ? (
        <section className="attention-banner" role="status">
          <strong>
            {summary.attention} {opsT(locale, "orderNeedsAttention")}
          </strong>
          <span>{opsT(locale, "kitchenAttentionHint")}</span>
        </section>
      ) : null}
      <section className="ops-grid ops-summary-grid" aria-label={opsT(locale, "kitchenQueueTools")}>
        <article className="ops-card">
          <h2>{opsT(locale, "waitingStart")}</h2>
          <strong>{summary.accepted}</strong>
        </article>
        <article className="ops-card">
          <h2>{formatOrderStatus("PREPARING", locale)}</h2>
          <strong>{summary.preparing}</strong>
        </article>
        <article className="ops-card">
          <h2>{opsT(locale, "allergenNotes")}</h2>
          <strong>{summary.allergenNotes}</strong>
        </article>
        <article className="ops-card">
          <h2>{opsT(locale, "needsAttention")}</h2>
          <strong>{summary.attention}</strong>
        </article>
      </section>
      {visibleOrders.length === 0 && !loading ? <p className="muted">{opsT(locale, "noAcceptedKitchenOrders")}</p> : null}

      <section className="ops-grid kitchen-grid">
        {visibleOrders.map((order) => {
          const cardClassName = [
            "ops-card",
            "kitchen-card",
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
              </p>
              {order.needsAttention && order.attentionMessages?.length ? (
                <div className="attention-alert" role="alert">
                  <strong>{opsT(locale, "attention")}</strong>
                  <span>{order.attentionMessages.join("; ")}</span>
                </div>
              ) : null}
              {orderAllergenSummary(order, locale) ? (
                <div className="allergen-alert" role="alert">
                  <strong>{opsT(locale, "allergenCheckBeforeCooking")}</strong>
                  <span>{orderAllergenSummary(order, locale)}</span>
                </div>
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
                          {opsT(locale, "allergens")}: {allergensForItem(item, locale)}
                        </p>
                      ) : null}
                    </div>
                    <span>{formatOrderStatus(item.status, locale)}</span>
                  </div>
                ))}
              </div>
              <div className="ops-actions">
                <button
                  className="primary-button"
                  type="button"
                  disabled={order.status !== "ACCEPTED" || Boolean(busyId)}
                  onClick={() => updateOrder(order.id, "PREPARING")}
                >
                  {opsT(locale, "start")}
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={order.status !== "PREPARING" || Boolean(busyId)}
                  onClick={() => updateOrder(order.id, "READY")}
                >
                  {opsT(locale, "readyAction")}
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
