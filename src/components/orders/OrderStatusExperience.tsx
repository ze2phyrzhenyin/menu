"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClientError, getPublicOrder } from "@/lib/public-api";
import { formatDateTime, formatOrderStatus } from "@/lib/format";
import { t } from "@/lib/i18n";
import { usePolling } from "@/lib/realtime";
import { MobilePageShell } from "@/components/layout";
import { OrderItemStatusList } from "@/components/orders/OrderItemStatusList";
import { OrderStatusTimeline } from "@/components/orders/OrderStatusTimeline";
import { OrderSummary } from "@/components/orders/OrderSummary";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { PublicOrderStatusDTO } from "@/types/order";

const orderStageHintKey: Record<string, DictionaryKey> = {
  SUBMITTED: "orderStageSubmittedHint",
  ACCEPTED: "orderStageAcceptedHint",
  PREPARING: "orderStagePreparingHint",
  READY: "orderStageReadyHint",
  SERVED: "orderStageServedHint",
  REJECTED: "orderStageRejectedHint",
  CANCELLED: "orderStageCancelledHint"
};

export function OrderStatusExperience({ locale, orderCode }: { locale: string; orderCode: string }) {
  const [order, setOrder] = useState<PublicOrderStatusDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusChanged, setStatusChanged] = useState(false);
  const previousStatus = useRef<string | null>(null);
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadOrder = useCallback(async () => {
    try {
      setOrder(await getPublicOrder(orderCode));
      setError(null);
    } catch (loadError) {
      if (loadError instanceof ApiClientError && loadError.code === "NOT_FOUND") {
        setError("Order not found.");
      } else {
        setError("Unable to refresh order status.");
      }
    }
  }, [orderCode]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);
  usePolling(loadOrder, 8000);

  useEffect(() => {
    if (!order?.status) return;
    if (previousStatus.current && previousStatus.current !== order.status) {
      setStatusChanged(true);
      if (statusTimer.current) clearTimeout(statusTimer.current);
      statusTimer.current = setTimeout(() => setStatusChanged(false), 240);
    }
    previousStatus.current = order.status;
  }, [order?.status]);

  useEffect(() => {
    return () => {
      if (statusTimer.current) clearTimeout(statusTimer.current);
    };
  }, []);

  return (
    <MobilePageShell
      eyebrow={order?.restaurantName ?? "Smart Menu"}
      title={order ? formatOrderStatus(order.status, locale) : "Order status"}
      subtitle={`Order ${orderCode}${order ? ` · ${order.tableLabel}` : ""}`}
    >
      {error ? <p className="danger-text">{error}</p> : null}
      {order ? (
        <>
          <section className={`order-hero-card ${statusChanged ? "order-status-updated" : ""}`} aria-live="polite">
            <p className="eyebrow">Live order</p>
            <h2>{order.orderCode}</h2>
            <p className="muted">Submitted {formatDateTime(order.submittedAt, locale)}</p>
            <p className="notice">{t(locale, orderStageHintKey[order.status] ?? "waitingForConfirmation")}</p>
            {order.statusReason ? (
              <p className="notice">
                <strong>{t(locale, "orderStatusReasonLabel")}:</strong> {order.statusReason}
              </p>
            ) : null}
          </section>
          <OrderStatusTimeline status={order.status} locale={locale} />
          <OrderItemStatusList items={order.items} currency={order.currency} locale={locale} />
          <OrderSummary order={order} locale={locale} />
        </>
      ) : (
        <p className="muted">Loading order...</p>
      )}
    </MobilePageShell>
  );
}
