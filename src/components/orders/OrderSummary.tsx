import { formatCurrency } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { PublicOrderStatusDTO } from "@/types/order";

export function OrderSummary({ order, locale }: { order: PublicOrderStatusDTO; locale: string }) {
  return (
    <section>
      <h2 className="section-title">{t(locale, "summary")}</h2>
      <div className="total-row">
        <span>{t(locale, "subtotal")}</span>
        <strong>{formatCurrency(order.subtotalCents, order.currency, locale)}</strong>
      </div>
      <div className="total-row">
        <span>{t(locale, "tax")}</span>
        <strong>{formatCurrency(order.taxTotalCents, order.currency, locale)}</strong>
      </div>
      <div className="total-row">
        <span>{t(locale, "total")}</span>
        <strong>{formatCurrency(order.grandTotalCents, order.currency, locale)}</strong>
      </div>
      <p className="guest-payment-note">
        <strong>
          {t(locale, "paymentStatusLabel")}: {order.paymentStatus}. {t(locale, "payAtRestaurantNotice")}
        </strong>
        <span>{t(locale, "noOnlinePaymentNotice")}</span>
      </p>
    </section>
  );
}
