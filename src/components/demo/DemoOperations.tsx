"use client";

import { useMemo, useState } from "react";
import { buildAuGasconDemoMenu, buildAuGasconDemoTableSession } from "@/components/menu/demo-menu";
import { formatCurrency, formatOrderStatus } from "@/lib/format";
import { normalizeLocale } from "@/lib/i18n";
import type { PublicMenuItemDTO } from "@/types/public-menu";

type DemoStatus = "BUILDING" | "SUBMITTED" | "ACCEPTED" | "PREPARING" | "READY" | "SERVED" | "REJECTED";

type DemoOrderItem = {
  menuItem: PublicMenuItemDTO;
  quantity: number;
};

const copy = {
  fr: {
    title: "Demo operations sans connexion",
    subtitle: "Parcours local pour presenter commande QR, acceptation serveur, cuisine et service. Aucun ticket reel n'est envoye.",
    notice: "Mode demonstration public: donnees en memoire du navigateur, sans paiement, sans POS et sans base de donnees.",
    guest: "Client",
    staff: "Serveur",
    kitchen: "Cuisine",
    status: "Statut client",
    add: "Ajouter",
    soldOut: "Epuise",
    submit: "Envoyer la commande demo",
    accept: "Accepter",
    reject: "Refuser",
    start: "Demarrer",
    ready: "Marquer prete",
    serve: "Servir",
    reset: "Nouvelle demo",
    table: "Table",
    order: "Commande",
    empty: "Ajoutez des plats pour lancer la demo.",
    allergens: "Allergenes",
    payment: "Paiement au terminal ou en caisse du restaurant.",
    localOnly: "Cette page ne contourne pas les APIs staff/admin protegees."
  },
  en: {
    title: "No-login operations demo",
    subtitle: "Local walkthrough for QR ordering, staff acceptance, kitchen progress, and serving. No real ticket is sent.",
    notice: "Public demo mode: browser-memory data only, no payment, no POS, and no database writes.",
    guest: "Guest",
    staff: "Staff",
    kitchen: "Kitchen",
    status: "Guest status",
    add: "Add",
    soldOut: "Sold out",
    submit: "Submit demo order",
    accept: "Accept",
    reject: "Reject",
    start: "Start",
    ready: "Mark ready",
    serve: "Serve",
    reset: "New demo",
    table: "Table",
    order: "Order",
    empty: "Add items to start the demo.",
    allergens: "Allergens",
    payment: "Payment stays at the restaurant terminal or cash desk.",
    localOnly: "This page does not bypass protected staff/admin APIs."
  },
  zh: {
    title: "免登录操作演示",
    subtitle: "本地演示扫码点餐、服务员接单、厨房制作和上菜流程，不发送真实厨房单。",
    notice: "公开演示模式：数据只存在浏览器内存，不付款、不接 POS、不写数据库。",
    guest: "顾客",
    staff: "服务员",
    kitchen: "厨房",
    status: "顾客状态",
    add: "加入",
    soldOut: "已售罄",
    submit: "提交演示订单",
    accept: "接单",
    reject: "拒单",
    start: "开始制作",
    ready: "标记出餐",
    serve: "上菜完成",
    reset: "重新演示",
    table: "桌台",
    order: "订单",
    empty: "先加入菜品再开始演示。",
    allergens: "过敏原",
    payment: "付款仍在餐厅终端或收银处处理。",
    localOnly: "此页面不会绕过受保护的 staff/admin API。"
  }
} as const;

const demoItemIds = ["demo-confit-canard", "demo-menu-gascon", "demo-limonade", "demo-poisson"];
const statusSteps: DemoStatus[] = ["SUBMITTED", "ACCEPTED", "PREPARING", "READY", "SERVED"];

function statusForDisplay(status: DemoStatus) {
  return status === "BUILDING" ? "PENDING" : status;
}

function nextItemStatus(orderStatus: DemoStatus) {
  if (orderStatus === "BUILDING" || orderStatus === "SUBMITTED") return "PENDING";
  if (orderStatus === "ACCEPTED") return "ACCEPTED";
  if (orderStatus === "PREPARING") return "PREPARING";
  if (orderStatus === "READY") return "READY";
  return orderStatus === "REJECTED" ? "CANCELLED" : "SERVED";
}

function orderTotal(items: DemoOrderItem[]) {
  return items.reduce((total, item) => total + item.menuItem.priceCents * item.quantity, 0);
}

function initialOrderItems(demoItems: PublicMenuItemDTO[]) {
  return [demoItems[0], demoItems[2]].filter((menuItem): menuItem is PublicMenuItemDTO => Boolean(menuItem)).map((menuItem, index) => ({
    menuItem,
    quantity: index === 0 ? 1 : 2
  }));
}

export function DemoOperations({ locale }: { locale: string }) {
  const normalizedLocale = normalizeLocale(locale);
  const text = copy[normalizedLocale];
  const menu = useMemo(() => buildAuGasconDemoMenu(normalizedLocale), [normalizedLocale]);
  const tableSession = useMemo(() => buildAuGasconDemoTableSession("T01"), []);
  const demoItems = useMemo(
    () => demoItemIds.flatMap((id) => menu.categories.flatMap((category) => category.items).filter((item) => item.id === id)),
    [menu]
  );
  const [status, setStatus] = useState<DemoStatus>("BUILDING");
  const [items, setItems] = useState<DemoOrderItem[]>(() => initialOrderItems(demoItems));

  const canEditCart = status === "BUILDING";
  const visibleItems = items.filter((item) => item.menuItem);
  const itemStatus = nextItemStatus(status);

  function addItem(menuItem: PublicMenuItemDTO) {
    if (!canEditCart || menuItem.isSoldOut) return;
    setItems((currentItems) => {
      const existingItem = currentItems.find((item) => item.menuItem.id === menuItem.id);
      if (existingItem) {
        return currentItems.map((item) => (item.menuItem.id === menuItem.id ? { ...item, quantity: item.quantity + 1 } : item));
      }
      return [...currentItems, { menuItem, quantity: 1 }];
    });
  }

  function resetDemo() {
    setStatus("BUILDING");
    setItems(initialOrderItems(demoItems));
  }

  return (
    <main className="ops-page demo-ops-page">
      <header className="ops-header">
        <div>
          <p className="eyebrow">Au Gascon</p>
          <h1>{text.title}</h1>
          <p className="muted">{text.subtitle}</p>
        </div>
        <div className="ops-header-actions">
          <a className="secondary-button" href={`/${normalizedLocale}/r/au-gascon/t/T01`}>
            QR menu
          </a>
          <button className="secondary-button" type="button" onClick={resetDemo}>
            {text.reset}
          </button>
        </div>
      </header>

      <p className="notice demo-ops-notice">
        {text.notice} {text.localOnly}
      </p>

      <section className="demo-ops-board" aria-label={text.title}>
        <article className="ops-card demo-ops-panel">
          <div className="ops-card-header">
            <div>
              <h2>{text.guest}</h2>
              <p className="muted">
                {text.table} {tableSession.tableLabel}
              </p>
            </div>
            <span className="badge">{formatOrderStatus(statusForDisplay(status), normalizedLocale)}</span>
          </div>
          <div className="demo-menu-list">
            {demoItems.map((menuItem) => (
              <div className={menuItem.isSoldOut ? "demo-menu-row demo-menu-row-disabled" : "demo-menu-row"} key={menuItem.id}>
                <div>
                  <strong>{menuItem.name}</strong>
                  <p className="muted">{formatCurrency(menuItem.priceCents, menuItem.currency, normalizedLocale)}</p>
                  {menuItem.allergens.length > 0 ? (
                    <p className="demo-allergen-line">
                      {text.allergens}: {menuItem.allergens.map((allergen) => allergen.name).join(", ")}
                    </p>
                  ) : null}
                </div>
                <button className="secondary-button" disabled={!canEditCart || menuItem.isSoldOut} type="button" onClick={() => addItem(menuItem)}>
                  {menuItem.isSoldOut ? text.soldOut : text.add}
                </button>
              </div>
            ))}
          </div>
          <div className="demo-cart-summary">
            {visibleItems.length > 0 ? (
              visibleItems.map((item) => (
                <div key={item.menuItem.id}>
                  <span>
                    {item.quantity}x {item.menuItem.name}
                  </span>
                  <strong>{formatCurrency(item.menuItem.priceCents * item.quantity, item.menuItem.currency, normalizedLocale)}</strong>
                </div>
              ))
            ) : (
              <p className="muted">{text.empty}</p>
            )}
          </div>
          <div className="total-row">
            <strong>Total</strong>
            <strong>{formatCurrency(orderTotal(visibleItems), menu.restaurant.currency, normalizedLocale)}</strong>
          </div>
          <button className="primary-button" disabled={!canEditCart || visibleItems.length === 0} type="button" onClick={() => setStatus("SUBMITTED")}>
            {text.submit}
          </button>
          <p className="muted">{text.payment}</p>
        </article>

        <article className="ops-card demo-ops-panel">
          <div className="ops-card-header">
            <div>
              <h2>{text.staff}</h2>
              <p className="muted">
                {text.order} DEMO-1024 · {tableSession.tableLabel}
              </p>
            </div>
            <span className="badge">{formatOrderStatus(statusForDisplay(status), normalizedLocale)}</span>
          </div>
          <ul className="demo-order-lines">
            {visibleItems.map((item) => (
              <li key={item.menuItem.id}>
                <span>
                  {item.quantity}x {item.menuItem.name}
                </span>
                <span>{formatOrderStatus(itemStatus, normalizedLocale)}</span>
              </li>
            ))}
          </ul>
          <div className="inline-actions ops-actions">
            <button className="primary-button" disabled={status !== "SUBMITTED"} type="button" onClick={() => setStatus("ACCEPTED")}>
              {text.accept}
            </button>
            <button className="secondary-button danger-button" disabled={status !== "SUBMITTED"} type="button" onClick={() => setStatus("REJECTED")}>
              {text.reject}
            </button>
            <button className="primary-button" disabled={status !== "READY"} type="button" onClick={() => setStatus("SERVED")}>
              {text.serve}
            </button>
          </div>
        </article>

        <article className="ops-card demo-ops-panel">
          <div className="ops-card-header">
            <div>
              <h2>{text.kitchen}</h2>
              <p className="muted">{text.allergens}</p>
            </div>
            <span className="badge">{formatOrderStatus(statusForDisplay(status), normalizedLocale)}</span>
          </div>
          <ul className="demo-order-lines">
            {visibleItems.map((item) => (
              <li key={item.menuItem.id}>
                <span>{item.menuItem.name}</span>
                <span>{item.menuItem.allergens.length > 0 ? item.menuItem.allergens.map((allergen) => allergen.name).join(", ") : "-"}</span>
              </li>
            ))}
          </ul>
          <div className="inline-actions ops-actions">
            <button className="primary-button" disabled={status !== "ACCEPTED"} type="button" onClick={() => setStatus("PREPARING")}>
              {text.start}
            </button>
            <button className="primary-button" disabled={status !== "PREPARING"} type="button" onClick={() => setStatus("READY")}>
              {text.ready}
            </button>
          </div>
        </article>

        <article className="ops-card demo-ops-panel">
          <h2>{text.status}</h2>
          <div className="demo-status-track">
            {statusSteps.map((step) => (
              <div className={statusSteps.indexOf(step) <= statusSteps.indexOf(status) ? "demo-status-step demo-status-step-active" : "demo-status-step"} key={step}>
                {formatOrderStatus(step, normalizedLocale)}
              </div>
            ))}
            {status === "REJECTED" ? <div className="demo-status-step demo-status-step-danger">{formatOrderStatus("REJECTED", normalizedLocale)}</div> : null}
          </div>
        </article>
      </section>
    </main>
  );
}
