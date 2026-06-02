import { formatCurrency, formatOrderStatus } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { PublicOrderStatusItemDTO } from "@/types/order";

export function OrderItemStatusList({
  items,
  currency,
  locale
}: {
  items: PublicOrderStatusItemDTO[];
  currency: string;
  locale: string;
}) {
  return (
    <section>
      <h2 className="section-title">{t(locale, "items")}</h2>
      {items.map((item) => (
        <article className="cart-row" key={item.id}>
          <h3>
            {item.quantity} × {item.name}
          </h3>
          <p className="muted">{formatOrderStatus(item.status, locale)}</p>
          {item.modifiers.length > 0 ? (
            <ul className="cart-modifier-list">
              {item.modifiers.map((modifier) => (
                <li key={modifier.name}>
                  {modifier.name}
                  {modifier.priceDeltaCents > 0 ? ` +${formatCurrency(modifier.priceDeltaCents, currency, locale)}` : ""}
                </li>
              ))}
            </ul>
          ) : null}
          {item.customerNote ? <p>{item.customerNote}</p> : null}
          <strong>{formatCurrency(item.totalPriceCents, currency, locale)}</strong>
        </article>
      ))}
    </section>
  );
}
