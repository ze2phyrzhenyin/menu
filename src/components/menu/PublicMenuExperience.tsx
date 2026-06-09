"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiClientError, createTableSession, getPublicMenu, submitOrder } from "@/lib/public-api";
import { buildCartLineId, useCartStore } from "@/lib/cart-store";
import { t } from "@/lib/i18n";
import type { CartModifier } from "@/types/cart";
import type { PublicMenuDTO, PublicMenuItemDTO, TableSessionDTO } from "@/types/public-menu";
import type { RecommendationPlanDTO } from "@/types/recommendation";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CategoryNav } from "@/components/menu/CategoryNav";
import { LanguageSelector } from "@/components/menu/LanguageSelector";
import { MenuItemCard } from "@/components/menu/MenuItemCard";
import { MenuItemDetailSheet } from "@/components/menu/MenuItemDetailSheet";
import { OrderAssistantPanel } from "@/components/menu/OrderAssistantPanel";
import { buildAuGasconDemoMenu, buildAuGasconDemoTableSession } from "@/components/menu/demo-menu";
import { MobilePageShell } from "@/components/layout";

type MenuFilter = "all" | "available" | "recommended";

function isAuGascon(restaurantSlug: string) {
  return restaurantSlug === "au-gascon";
}

function restaurantHeroClassName(restaurantSlug: string) {
  return ["restaurant-hero-card", isAuGascon(restaurantSlug) ? "restaurant-hero-au-gascon" : ""]
    .filter(Boolean)
    .join(" ");
}

function userFacingError(error: unknown, locale: string) {
  if (error instanceof ApiClientError) {
    if (error.code === "SOLD_OUT") return t(locale, "soldOutError");
    if (error.code === "TABLE_SESSION_CLOSED") return t(locale, "tableSessionClosed");
    if (error.code === "VALIDATION_ERROR") return t(locale, "validationError");
    if (error.code === "MENU_NOT_READY") return t(locale, "menuNotReady");
    if (error.code === "MENU_ITEM_UNAVAILABLE") return t(locale, "menuItemUnavailable");
    if (error.code === "INVALID_QUANTITY") return t(locale, "invalidQuantity");
    return error.message;
  }
  return t(locale, "orderSubmitFailed");
}

function menuItemMatchesSearch(item: PublicMenuItemDTO, categoryName: string, query: string): boolean {
  const haystack = [
    categoryName,
    item.name,
    item.description,
    item.highlights,
    ...item.allergens.map((allergen) => allergen.name),
    ...item.dietaryTags.map((tag) => tag.name)
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase();
  return haystack.includes(query);
}

function menuItemMatchesFilter(item: PublicMenuItemDTO, filter: MenuFilter): boolean {
  if (filter === "available") return !item.isSoldOut;
  if (filter === "recommended") return item.isRecommended;
  return true;
}

export function PublicMenuExperience({
  locale,
  restaurantSlug,
  tableCode
}: {
  locale: string;
  restaurantSlug: string;
  tableCode: string;
}) {
  const router = useRouter();
  const [menu, setMenu] = useState<PublicMenuDTO | null>(null);
  const [session, setSession] = useState<TableSessionDTO | null>(null);
  const [selectedItem, setSelectedItem] = useState<PublicMenuItemDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeSubmitRequestId, setActiveSubmitRequestId] = useState<string | null>(null);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [menuFilter, setMenuFilter] = useState<MenuFilter>("all");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const cart = useCartStore({
    restaurantSlug,
    tableCode,
    sessionToken: session?.sessionToken ?? "",
    locale
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (isAuGascon(restaurantSlug)) {
        setLoading(true);
        setSession(buildAuGasconDemoTableSession(tableCode));
        setMenu(buildAuGasconDemoMenu(locale));
        setDemoMode(true);
        setError(null);
        setNotice(t(locale, "demoModeNotice"));
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const [sessionResult, menuResult] = await Promise.all([
          createTableSession(restaurantSlug, tableCode),
          getPublicMenu(restaurantSlug, locale)
        ]);
        if (!cancelled) {
          setSession(sessionResult);
          setMenu(menuResult);
          setError(null);
          setNotice(null);
          setDemoMode(false);
        }
      } catch (loadError) {
        if (!cancelled) {
          if (isAuGascon(restaurantSlug)) {
            setSession(buildAuGasconDemoTableSession(tableCode));
            setMenu(buildAuGasconDemoMenu(locale));
            setDemoMode(true);
            setError(null);
            setNotice(t(locale, "demoModeNotice"));
          } else {
            setSession(null);
            setMenu(null);
            setDemoMode(false);
            setNotice(null);
            setError(userFacingError(loadError, locale));
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [locale, restaurantSlug, tableCode]);

  const allCategories = useMemo(() => menu?.categories ?? [], [menu?.categories]);
  const activeCategory = allCategories.find((category) => category.id === activeCategoryId) ?? allCategories[0] ?? null;
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const normalizedSearchQuery = deferredSearchQuery.trim().toLocaleLowerCase();
  const visibleCategories = useMemo(() => {
    const filterCategoryItems = (category: (typeof allCategories)[number]) => ({
      ...category,
      items: category.items.filter(
        (item) =>
          menuItemMatchesFilter(item, menuFilter) &&
          (!normalizedSearchQuery || menuItemMatchesSearch(item, category.name, normalizedSearchQuery))
      )
    });

    if (normalizedSearchQuery) {
      return allCategories
        .map(filterCategoryItems)
        .filter((category) => category.items.length > 0);
    }
    if (!activeCategory) return [];
    const filteredActiveCategory = filterCategoryItems(activeCategory);
    return filteredActiveCategory.items.length > 0 ? [filteredActiveCategory] : [];
  }, [activeCategory, allCategories, menuFilter, normalizedSearchQuery]);
  const visibleItemCount = useMemo(
    () => visibleCategories.reduce((count, category) => count + category.items.length, 0),
    [visibleCategories]
  );
  const availableItemCount = useMemo(
    () => allCategories.reduce((count, category) => count + category.items.filter((item) => !item.isSoldOut).length, 0),
    [allCategories]
  );
  const recommendedItemCount = menu?.recommendedItems.length ?? 0;
  const signatureItemCount = useMemo(
    () => allCategories.reduce((count, category) => count + category.items.filter((item) => item.isSignature).length, 0),
    [allCategories]
  );
  const title = menu?.restaurant.name ?? restaurantSlug;
  const subtitle = useMemo(() => session?.tableLabel ?? `Table ${tableCode}`, [session?.tableLabel, tableCode]);
  const restaurantEyebrow = isAuGascon(restaurantSlug) ? t(locale, "auGasconHeroEyebrow") : t(locale, "browseMenu");
  const restaurantDescription = isAuGascon(restaurantSlug)
    ? t(locale, "auGasconHeroDescription")
    : t(locale, "payAtRestaurantNotice");
  const restaurantServiceNote = isAuGascon(restaurantSlug)
    ? t(locale, "auGasconHeroServiceNote")
    : t(locale, "noOnlinePaymentNotice");

  useEffect(() => {
    if (allCategories.length === 0) {
      setActiveCategoryId(null);
      return;
    }
    setActiveCategoryId((current) => (current && allCategories.some((category) => category.id === current) ? current : allCategories[0].id));
  }, [allCategories]);

  function addItem(item: PublicMenuItemDTO, quantity = 1, note = "", selectedModifiers: CartModifier[] = []) {
    try {
      for (let index = 0; index < quantity; index += 1) {
        cart.addItem(item, selectedModifiers);
      }
      if (note) {
        cart.updateNote(buildCartLineId(item.id, selectedModifiers), note);
      }
      setSelectedItem(null);
      setError(null);
      if (demoMode) setNotice(null);
    } catch {
      setError(t(locale, "soldOutError"));
    }
  }

  async function addRecommendationPlan(plan: RecommendationPlanDTO) {
    if (demoMode) {
      setNotice(t(locale, "demoModeNotice"));
      return true;
    }
    try {
      const latestMenu = await getPublicMenu(restaurantSlug, locale);
      setMenu(latestMenu);
      const latestMenuItemsById = new Map(latestMenu.categories.flatMap((category) => category.items).map((item) => [item.id, item]));
      const planMenuItems = plan.items.map((planItem) => {
        const menuItem = latestMenuItemsById.get(planItem.menuItemId);
        if (!menuItem || menuItem.isSoldOut) throw new Error("MENU_ITEM_UNAVAILABLE");
        return { planItem, menuItem };
      });
      for (const planItem of plan.items) {
        const match = planMenuItems.find((item) => item.planItem.menuItemId === planItem.menuItemId);
        if (!match) throw new Error("MENU_ITEM_UNAVAILABLE");
        addItem(match.menuItem, planItem.quantity, "", planItem.selectedModifiers);
      }
      setError(null);
      return true;
    } catch {
      setError(t(locale, "menuItemUnavailable"));
      return false;
    }
  }

  async function handleSubmitOrder() {
    if (!session || submitting) return;
    if (demoMode) {
      setSubmitting(true);
      cart.clearCart();
      setNotice(t(locale, "demoOrderSubmitted"));
      setSubmitting(false);
      return;
    }
    const clientRequestId =
      activeSubmitRequestId ??
      (globalThis.crypto?.randomUUID?.() ?? `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
    try {
      setSubmitting(true);
      setActiveSubmitRequestId(clientRequestId);
      const result = await submitOrder({
        restaurantSlug,
        tableCode,
        sessionToken: session.sessionToken,
        clientRequestId,
        locale,
        items: cart.state.items.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          customerNote: item.note,
          modifiers: item.selectedModifiers.map((modifier) => modifier.modifierOptionId)
        }))
      });
      cart.clearCart();
      setActiveSubmitRequestId(null);
      router.push(result.redirectUrl);
    } catch (submitError) {
      setError(userFacingError(submitError, locale));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <MobilePageShell
      eyebrow={restaurantEyebrow}
      title={title}
      subtitle={subtitle}
      variant="restaurant"
      actions={<LanguageSelector locale={locale} restaurantSlug={restaurantSlug} tableCode={tableCode} />}
    >
      {loading ? <p className="muted">{t(locale, "menu")}...</p> : null}
      {notice ? <p className="notice">{notice}</p> : null}
      {error ? <p className="danger-text">{error}</p> : null}
      {menu ? (
        <>
          <section className={restaurantHeroClassName(restaurantSlug)} aria-label="Restaurant ordering intro">
            <div className="restaurant-hero-overlay">
              <div className="restaurant-hero-copy">
                <p className="eyebrow">{restaurantEyebrow}</p>
                <p className="restaurant-hero-title">{title}</p>
                <p className="restaurant-hero-text">{restaurantDescription}</p>
                <div className="restaurant-hero-actions">
                  <a className="hero-anchor-button" href="#menu-discovery">
                    {t(locale, "browseMenu")}
                  </a>
                  <span className="hero-service-note">{restaurantServiceNote}</span>
                </div>
              </div>
              <div className="restaurant-hero-meta" aria-label="Ordering details">
                <span>
                  <strong>{t(locale, "table")} {tableCode}</strong>
                  <small>{t(locale, "menuReady")}</small>
                </span>
                <span>
                  <strong>{allCategories.length}</strong>
                  <small>{t(locale, "sections")}</small>
                </span>
                <span>
                  <strong>{t(locale, "onSitePaymentShort")}</strong>
                  <small>{t(locale, "noOnlinePaymentNotice")}</small>
                </span>
              </div>
            </div>
          </section>
          <section className="guest-trust-strip" aria-label="Menu facts">
            <div>
              <span>{isAuGascon(restaurantSlug) ? t(locale, "auGasconHeritageValue") : t(locale, "menuReady")}</span>
              <strong>{isAuGascon(restaurantSlug) ? t(locale, "auGasconHeritageLabel") : t(locale, "browseMenu")}</strong>
            </div>
            <div>
              <span>{availableItemCount}</span>
              <strong>{t(locale, "availableDishes")}</strong>
            </div>
            <div>
              <span>{recommendedItemCount || signatureItemCount}</span>
              <strong>{recommendedItemCount ? t(locale, "recommended") : t(locale, "signatureDishes")}</strong>
            </div>
            <div>
              <span>{isAuGascon(restaurantSlug) ? t(locale, "auGasconLocalValue") : t(locale, "table")}</span>
              <strong>{isAuGascon(restaurantSlug) ? t(locale, "auGasconLocalLabel") : tableCode}</strong>
            </div>
          </section>
          {demoMode ? null : (
            <OrderAssistantPanel
              locale={locale}
              restaurantSlug={restaurantSlug}
              tableCode={tableCode}
              sessionToken={session?.sessionToken}
              onAddPlan={addRecommendationPlan}
            />
          )}
          <section className="menu-discovery-panel" id="menu-discovery" aria-label={t(locale, "browseMenu")}>
            <div className="menu-discovery-header">
              <div>
                <p className="eyebrow">{t(locale, "menuReady")}</p>
                <h2 className="section-title">{t(locale, "browseMenu")}</h2>
              </div>
              <p className="muted menu-result-count" aria-live="polite">
                {visibleItemCount} {t(locale, "items")}
              </p>
            </div>
            <div className="menu-search-wrap">
              <input
                aria-label={t(locale, "searchMenu")}
                className="menu-search-input"
                placeholder={t(locale, "searchMenu")}
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>
            <div className="menu-filter-pills" role="group" aria-label="Menu filters">
              {[
                { key: "all", label: t(locale, "filterAllItems") },
                { key: "available", label: t(locale, "filterAvailableItems") },
                { key: "recommended", label: t(locale, "filterRecommendedItems") }
              ].map((filter) => (
                <button
                  aria-pressed={menuFilter === filter.key}
                  className={`pill menu-filter-pill ${menuFilter === filter.key ? "pill-active" : ""}`}
                  key={filter.key}
                  type="button"
                  onClick={() => setMenuFilter(filter.key as MenuFilter)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <CategoryNav categories={allCategories} activeCategoryId={activeCategory?.id ?? null} onSelectCategory={setActiveCategoryId} />
          </section>
          {visibleCategories.length === 0 && normalizedSearchQuery ? <p className="notice">{t(locale, "noSearchResults")}</p> : null}
          {visibleCategories.map((category) => (
            <section className="menu-section" id={`category-${category.id}`} key={category.id}>
              <div className="section-heading-row">
                <h2 className="section-title">{category.name}</h2>
                <span className="section-count">{category.items.length}</span>
              </div>
              {category.description ? <p className="muted">{category.description}</p> : null}
              <div className="item-grid">
                {category.items.map((item) => (
                  <MenuItemCard item={item} key={item.id} locale={locale} onAdd={addItem} onViewDetails={setSelectedItem} />
                ))}
              </div>
            </section>
          ))}
          <p className="guest-payment-note">
            <strong>{t(locale, "payAtRestaurantNotice")}</strong>
            <span>{t(locale, "noOnlinePaymentNotice")}</span>
          </p>
        </>
      ) : null}
      {selectedItem ? (
        <MenuItemDetailSheet item={selectedItem} locale={locale} onClose={() => setSelectedItem(null)} onAdd={addItem} />
      ) : null}
      <CartDrawer
        cart={cart.state}
        locale={locale}
        onRemove={cart.removeItem}
        onQuantity={cart.updateQuantity}
        onNote={cart.updateNote}
        onSubmit={handleSubmitOrder}
        submitting={submitting}
        notice={notice}
        error={error}
      />
    </MobilePageShell>
  );
}
