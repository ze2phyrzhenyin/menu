"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { localizedTranslationName, opsT } from "@/i18n/ops";
import { parseMoneyToCents } from "@/lib/validation";
import { validateMenuChoiceDrafts } from "@/lib/admin-menu-validation";
import { LoginForm } from "@/components/auth";
import { OpsLanguageSwitcher } from "@/components/layout/OpsLanguageSwitcher";

type AdminMenuItem = {
  id: string;
  basePriceCents: number;
  isActive: boolean;
  isSoldOut: boolean;
  isRecommended: boolean;
  isSignature: boolean;
  isNew: boolean;
  isAlcohol: boolean;
  spiceLevel: number;
  categoryId: string;
  taxRateId: string;
  images: Array<{ url: string; isPrimary: boolean }>;
  allergens: Array<{ allergen: { id: string; nameFr: string } }>;
  tags: Array<{ tag: { id: string; nameFr: string } }>;
  translations: Array<{ locale: "fr" | "en" | "zh"; name: string; description: string }>;
  modifiers: AdminMenuItemModifier[];
};

type AdminMenuItemModifier = {
  modifier: {
    id: string;
    name: string;
    type: string;
    isRequired: boolean;
    minChoices: number;
    maxChoices: number;
    options: AdminMenuItemModifierOption[];
  };
};

type AdminMenuItemModifierOption = {
  id: string;
  name: string;
  priceDeltaCents: number;
  isActive: boolean;
  sortOrder: number;
};

type Bootstrap = {
  categories: Array<{ id: string; translations: Array<{ locale: string; name: string }> }>;
  taxRates: Array<{ id: string; name: string }>;
  allergens: Array<{ id: string; nameFr: string }>;
  dietaryTags: Array<{ id: string; nameFr: string }>;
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

function localizedName(translations: Array<{ locale: string; name: string }>, locale = "fr") {
  return localizedTranslationName(translations, locale, "Untitled");
}

function isAuthenticationError(message: string | null) {
  return message?.toLowerCase().includes("authentication") ?? false;
}

function isAdminAccessError(message: string | null) {
  const normalized = message?.toLowerCase() ?? "";
  return normalized.includes("forbidden") || normalized.includes("actor cannot access this restaurant");
}

function draftId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseDeltaCents(value: string, currentValue: number) {
  if (!value.trim()) return 0;
  try {
    return parseMoneyToCents(value);
  } catch {
    return currentValue;
  }
}

const blockerGuidance: Record<string, string> = {
  review_missing: "Save a restaurant compliance review for allergens, dietary tags, and TVA after the structured fields are correct.",
  review_unconfirmed: "Confirm each review field, or fix the structured data before confirmation.",
  review_rejected: "Resolve the rejected review field, then ask the restaurant reviewer to confirm it again.",
  allergens_to_confirm: "Select concrete allergens or document why the item has no listed allergen before confirming.",
  dietary_tags_to_confirm: "Select dietary tags such as beef, pork, vegetarian, seafood, spicy, signature, or another applicable tag.",
  alcohol_tva_not_20: "Alcohol items should use the configured TVA 20% rate unless accounting explicitly decides otherwise.",
  non_alcohol_tva_20_review: "Non-alcohol items using TVA 20% need accounting review or a different tax rate.",
  alcohol_tag_missing: "Alcohol items should also carry the alcohol dietary tag.",
  alcohol_tag_without_alcohol_flag: "Remove the alcohol tag or mark the item as alcohol.",
  vegetarian_tag_conflict: "Vegetarian tags conflict with meat or seafood tags.",
  vegan_tag_conflict: "Vegan tags conflict with meat, seafood, milk, or egg signals.",
  halal_friendly_conflict: "Halal-friendly tags conflict with pork or alcohol tags.",
  gluten_free_friendly_conflict: "Gluten-free-friendly tags conflict with gluten allergen.",
  modifier_required_options_unavailable: "Required set-menu choice groups must have enough active options for guests to select.",
  modifier_required_min_invalid: "Required set-menu choice groups need at least one required choice.",
  modifier_max_less_than_min: "Set-menu max choices must be greater than or equal to min choices.",
  modifier_option_missing_name: "Every set-menu option needs a guest-facing name.",
  missing_translation: "Add fr, en, and zh guest-facing names and descriptions.",
  invalid_price: "Set a positive cents-safe price before publication."
};

export function AdminMenuItemEditor({
  itemId,
  restaurantSlug = "demo-bistro",
  locale = "fr"
}: {
  itemId: string;
  restaurantSlug?: string;
  locale?: string;
}) {
  const [activeRestaurantSlug, setActiveRestaurantSlug] = useState(restaurantSlug);
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const [blockerCode, setBlockerCode] = useState<string | null>(null);
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null);
  const [item, setItem] = useState<AdminMenuItem | null>(null);
  const [price, setPrice] = useState("0.00");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [allergenIds, setAllergenIds] = useState<string[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const query = `restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`;

  useEffect(() => {
    const searchParams = typeof window === "undefined" ? null : new URLSearchParams(window.location.search);
    const queryRestaurantSlug = searchParams?.get("restaurantSlug")?.trim() || null;
    const queryReturnTo = searchParams?.get("returnTo")?.trim() || null;
    const queryBlockerCode = searchParams?.get("blockerCode")?.trim() || null;
    setActiveRestaurantSlug(queryRestaurantSlug ?? restaurantSlug);
    setReturnTo(queryReturnTo?.startsWith(`/${locale}/admin/`) || queryReturnTo?.startsWith("/fr/admin/") ? queryReturnTo : null);
    setBlockerCode(queryBlockerCode);
  }, [locale, restaurantSlug]);

  const load = useCallback(async () => {
    const [bootstrapData, itemData] = await Promise.all([
      readJson<Bootstrap>(`/api/admin/bootstrap?${query}`),
      readJson<{ items: AdminMenuItem[] }>(`/api/admin/menu-items?${query}`)
    ]);
    const selected = itemData.items.find((candidate) => candidate.id === itemId) ?? null;
    setBootstrap(bootstrapData);
    setItem(selected);
    setPrice(selected ? (selected.basePriceCents / 100).toFixed(2) : "0.00");
    setImageUrl(selected?.images.find((image) => image.isPrimary)?.url ?? "");
    setAllergenIds(selected?.allergens.map(({ allergen }) => allergen.id) ?? []);
    setTagIds(selected?.tags.map(({ tag }) => tag.id) ?? []);
  }, [itemId, query]);

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load menu item"));
  }, [load]);

  const translations = useMemo(() => {
    const rows = item?.translations ?? [];
    return {
      fr: rows.find((row) => row.locale === "fr") ?? { locale: "fr" as const, name: "", description: "" },
      en: rows.find((row) => row.locale === "en") ?? { locale: "en" as const, name: "", description: "" },
      zh: rows.find((row) => row.locale === "zh") ?? { locale: "zh" as const, name: "", description: "" }
    };
  }, [item?.translations]);

  function updateTranslation(locale: "fr" | "en" | "zh", field: "name" | "description", value: string) {
    if (!item) return;
    const nextTranslations = (["fr", "en", "zh"] as const).map((candidate) => ({
      locale: candidate,
      name: candidate === locale ? value : translations[candidate].name,
      description: candidate === locale && field === "description" ? value : translations[candidate].description
    }));
    if (field === "name") {
      nextTranslations.find((row) => row.locale === locale)!.name = value;
    }
    setItem({ ...item, translations: nextTranslations });
  }

  async function save() {
    if (!item) return;
    try {
      const modifierValidation = validateMenuChoiceDrafts(item.modifiers.map(({ modifier }) => modifier));
      if (!modifierValidation.ok) {
        setError(modifierValidation.errors.join(" "));
        setMessage(null);
        return;
      }
      await readJson(`/api/admin/menu-items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          categoryId: item.categoryId,
          taxRateId: item.taxRateId,
          basePriceCents: parseMoneyToCents(price),
          isActive: item.isActive,
          isSoldOut: item.isSoldOut,
          isRecommended: item.isRecommended,
          isSignature: item.isSignature,
          isNew: item.isNew,
          isAlcohol: item.isAlcohol,
          spiceLevel: item.spiceLevel,
          allergenIds,
          tagIds,
          imageUrl: imageUrl || undefined,
          modifiers: modifierValidation.normalized,
          translations: item.translations.map((translation) => ({
            locale: translation.locale,
            name: translation.name,
            description: translation.description || translation.name
          }))
        })
      });
      setMessage("Menu item saved.");
      setError(null);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save menu item");
    }
  }

  function toggleArrayValue(values: string[], value: string) {
    return values.includes(value) ? values.filter((candidate) => candidate !== value) : [...values, value];
  }

  function updateModifier(groupIndex: number, patch: Partial<AdminMenuItemModifier["modifier"]>) {
    if (!item) return;
    setItem({
      ...item,
      modifiers: item.modifiers.map((entry, index) =>
        index === groupIndex
          ? {
              modifier: {
                ...entry.modifier,
                ...patch
              }
            }
          : entry
      )
    });
  }

  function updateModifierOption(groupIndex: number, optionIndex: number, patch: Partial<AdminMenuItemModifierOption>) {
    if (!item) return;
    setItem({
      ...item,
      modifiers: item.modifiers.map((entry, index) =>
        index === groupIndex
          ? {
              modifier: {
                ...entry.modifier,
                options: entry.modifier.options.map((option, candidateIndex) =>
                  candidateIndex === optionIndex ? { ...option, ...patch } : option
                )
              }
            }
          : entry
      )
    });
  }

  function addModifierGroup() {
    if (!item) return;
    setItem({
      ...item,
      modifiers: [
        ...item.modifiers,
        {
          modifier: {
            id: draftId("modifier"),
            name: "Choix du menu",
            type: "single_choice",
            isRequired: true,
            minChoices: 1,
            maxChoices: 1,
            options: [
              {
                id: draftId("option"),
                name: "",
                priceDeltaCents: 0,
                isActive: true,
                sortOrder: 0
              }
            ]
          }
        }
      ]
    });
  }

  function removeModifierGroup(groupIndex: number) {
    if (!item) return;
    setItem({ ...item, modifiers: item.modifiers.filter((_, index) => index !== groupIndex) });
  }

  function addModifierOption(groupIndex: number) {
    if (!item) return;
    setItem({
      ...item,
      modifiers: item.modifiers.map((entry, index) =>
        index === groupIndex
          ? {
              modifier: {
                ...entry.modifier,
                options: [
                  ...entry.modifier.options,
                  {
                    id: draftId("option"),
                    name: "",
                    priceDeltaCents: 0,
                    isActive: true,
                    sortOrder: entry.modifier.options.length
                  }
                ]
              }
            }
          : entry
      )
    });
  }

  function removeModifierOption(groupIndex: number, optionIndex: number) {
    if (!item) return;
    setItem({
      ...item,
      modifiers: item.modifiers.map((entry, index) =>
        index === groupIndex
          ? {
              modifier: {
                ...entry.modifier,
                options: entry.modifier.options.filter((_, candidateIndex) => candidateIndex !== optionIndex)
              }
            }
          : entry
      )
    });
  }

  const isAccessError = isAdminAccessError(error);
  const shouldShowLogin = isAuthenticationError(error) || isAccessError;
  const displayedError = isAccessError ? opsT(locale, "adminRoleRequired") : error;

  if (shouldShowLogin) {
    return (
      <main className="ops-page">
        <p className="danger-text">{displayedError}</p>
        <LoginForm
          defaultEmail={activeRestaurantSlug === "au-gascon" ? "au-owner@example.invalid" : "owner@example.invalid"}
          locale={locale}
          redirectTo={`/${locale}/admin/menu-items/${itemId}?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`}
          title={opsT(locale, "adminLogin")}
        />
      </main>
    );
  }

  if (!item) {
    return (
      <main className="ops-page">
        <p className={error ? "danger-text" : "muted"}>{error ?? "Loading menu item..."}</p>
      </main>
    );
  }

  return (
    <main className="ops-page">
      <header className="ops-header">
        <div>
          <p className="eyebrow">Admin edit</p>
          <h1>{localizedName(item.translations, locale)}</h1>
          <p className="muted">
            Edit structured menu data for <strong>{activeRestaurantSlug}</strong>. Payment, POS, and AI settings are not part of this
            screen.
          </p>
        </div>
        <div className="inline-actions">
          <OpsLanguageSwitcher locale={locale} />
          <a className="secondary-button" href={returnTo ?? `/${locale}/admin/menu?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}`}>
            {returnTo ? "Back to publish gate" : "Back to menu"}
          </a>
        </div>
      </header>
      {error ? <p className="danger-text">{displayedError}</p> : null}
      {message ? <p className="notice">{message}</p> : null}
      {blockerCode ? (
        <section className="ops-card blocker-guidance" data-testid="blocker-guidance">
          <h2>Fixing publish blocker: {blockerCode}</h2>
          <p>{blockerGuidance[blockerCode] ?? "Review the structured menu fields for this blocker, then return to the publish gate."}</p>
          <p className="muted">
            After saving structured fields, use the menu review screen to confirm allergens, dietary tags, and TVA where required.
          </p>
          <a
            className="secondary-button"
            href={`/${locale}/admin/menu-review?restaurantSlug=${encodeURIComponent(activeRestaurantSlug)}&focusItemId=${encodeURIComponent(item.id)}`}
          >
            Open focused review row
          </a>
        </section>
      ) : null}
      <section className="ops-card">
        <div className="ops-form">
          <label>
            Category
            <select
              data-testid="menu-edit-category"
              value={item.categoryId}
              onChange={(event) => setItem({ ...item, categoryId: event.target.value })}
            >
              {bootstrap?.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {localizedName(category.translations, locale)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tax rate
            <select data-testid="menu-edit-tax-rate" value={item.taxRateId} onChange={(event) => setItem({ ...item, taxRateId: event.target.value })}>
              {bootstrap?.taxRates.map((taxRate) => (
                <option key={taxRate.id} value={taxRate.id}>
                  {taxRate.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Price EUR
            <input data-testid="menu-edit-price" value={price} onChange={(event) => setPrice(event.target.value)} />
          </label>
          <label>
            Primary image URL
            <input data-testid="menu-edit-image-url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} />
          </label>
          {(["fr", "en", "zh"] as const).map((locale) => (
            <div className="ops-split" key={locale}>
              <label>
                Name {locale}
                <input
                  data-testid={`menu-edit-name-${locale}`}
                  value={translations[locale].name}
                  onChange={(event) => updateTranslation(locale, "name", event.target.value)}
                />
              </label>
              <label>
                Description {locale}
                <input
                  value={translations[locale].description}
                  data-testid={`menu-edit-description-${locale}`}
                  onChange={(event) => updateTranslation(locale, "description", event.target.value)}
                />
              </label>
            </div>
          ))}
          <div className="checkbox-grid">
            {(["isActive", "isSoldOut", "isRecommended", "isSignature", "isNew", "isAlcohol"] as const).map((field) => (
              <label key={field}>
                <input checked={item[field]} type="checkbox" onChange={(event) => setItem({ ...item, [field]: event.target.checked })} />
                {field}
              </label>
            ))}
          </div>
          <label>
            Allergens
            <div className="checkbox-grid">
              {bootstrap?.allergens.map((allergen) => (
                <label key={allergen.id}>
                  <input
                    data-testid={`menu-edit-allergen-${allergen.id}`}
                    checked={allergenIds.includes(allergen.id)}
                    type="checkbox"
                    onChange={() => setAllergenIds(toggleArrayValue(allergenIds, allergen.id))}
                  />
                  {allergen.nameFr}
                </label>
              ))}
            </div>
          </label>
          <label>
            Dietary tags
            <div className="checkbox-grid">
              {bootstrap?.dietaryTags.map((tag) => (
                <label key={tag.id}>
                  <input
                    data-testid={`menu-edit-tag-${tag.id}`}
                    checked={tagIds.includes(tag.id)}
                    type="checkbox"
                    onChange={() => setTagIds(toggleArrayValue(tagIds, tag.id))}
                  />
                  {tag.nameFr}
                </label>
              ))}
            </div>
          </label>
          <section className="ops-card nested-card">
            <div className="section-heading-row">
              <div>
                <h2 className="section-title">Menu choices</h2>
                <p className="muted">Use this for set menus: entrée, plat, dessert. These choices are saved on the order.</p>
              </div>
              <button className="secondary-button" data-testid="menu-edit-add-choice-group" type="button" onClick={addModifierGroup}>
                Add choice group
              </button>
            </div>
            {item.modifiers.length === 0 ? <p className="muted">No menu choice groups yet.</p> : null}
            <div className="modifier-editor-list">
              {item.modifiers.map(({ modifier }, groupIndex) => (
                <fieldset className="modifier-editor-group" key={modifier.id}>
                  <div className="ops-split">
                    <label>
                      Group name
                      <input
                        data-testid={`menu-edit-choice-name-${groupIndex}`}
                        value={modifier.name}
                        onChange={(event) => updateModifier(groupIndex, { name: event.target.value })}
                      />
                    </label>
                    <label>
                      Required
                      <select
                        value={modifier.isRequired ? "yes" : "no"}
                        onChange={(event) => updateModifier(groupIndex, { isRequired: event.target.value === "yes" })}
                      >
                        <option value="yes">Yes</option>
                        <option value="no">No</option>
                      </select>
                    </label>
                  </div>
                  <div className="ops-split">
                    <label>
                      Min choices
                      <input
                        min={0}
                        type="number"
                        value={modifier.minChoices}
                        onChange={(event) => updateModifier(groupIndex, { minChoices: Number(event.target.value) })}
                      />
                    </label>
                    <label>
                      Max choices
                      <input
                        min={1}
                        type="number"
                        value={modifier.maxChoices}
                        onChange={(event) => updateModifier(groupIndex, { maxChoices: Number(event.target.value) })}
                      />
                    </label>
                  </div>
                  <div className="modifier-option-list">
                    {modifier.options.map((option, optionIndex) => (
                      <div className="modifier-option-row" key={option.id}>
                        <label>
                          Option
                          <input
                            data-testid={`menu-edit-choice-option-name-${groupIndex}-${optionIndex}`}
                            value={option.name}
                            onChange={(event) => updateModifierOption(groupIndex, optionIndex, { name: event.target.value })}
                          />
                        </label>
                        <label>
                          Price delta EUR
                          <input
                            data-testid={`menu-edit-choice-option-delta-${groupIndex}-${optionIndex}`}
                            value={(option.priceDeltaCents / 100).toFixed(2)}
                            onChange={(event) =>
                              updateModifierOption(groupIndex, optionIndex, {
                                priceDeltaCents: parseDeltaCents(event.target.value, option.priceDeltaCents)
                              })
                            }
                          />
                        </label>
                        <label>
                          Active
                          <input
                            checked={option.isActive}
                            type="checkbox"
                            onChange={(event) => updateModifierOption(groupIndex, optionIndex, { isActive: event.target.checked })}
                          />
                        </label>
                        <button className="secondary-button" type="button" onClick={() => removeModifierOption(groupIndex, optionIndex)}>
                          Remove option
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="card-actions">
                    <button className="secondary-button" type="button" onClick={() => addModifierOption(groupIndex)}>
                      Add option
                    </button>
                    <button className="secondary-button" type="button" onClick={() => removeModifierGroup(groupIndex)}>
                      Remove group
                    </button>
                  </div>
                </fieldset>
              ))}
            </div>
          </section>
          <label>
            Spice level
            <input
              max={5}
              min={0}
              type="number"
              data-testid="menu-edit-spice-level"
              value={item.spiceLevel}
              onChange={(event) => setItem({ ...item, spiceLevel: Number(event.target.value) })}
            />
          </label>
          <button className="primary-button" data-testid="menu-edit-save" type="button" onClick={save}>
            Save
          </button>
        </div>
      </section>
    </main>
  );
}
