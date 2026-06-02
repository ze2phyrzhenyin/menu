"use client";

import { useMemo, useState } from "react";
import { formatCurrency } from "@/lib/format";
import { getStructuredRecommendations } from "@/lib/public-api";
import type { RecommendationLanguage, RecommendationPlanDTO, RecommendationResponseDTO } from "@/types/recommendation";

const copy = {
  fr: {
    open: "Assistant de commande",
    close: "Fermer l'assistant",
    title: "Assistant de commande",
    people: "Personnes",
    budget: "Budget",
    avoid: "A eviter",
    allergies: "Allergies",
    preferences: "Envies",
    textPlaceholder: "Ex. Nous sommes deux, budget 45 EUR, sans porc, pas trop epice, plats signature.",
    run: "Proposer",
    loading: "Preparation...",
    addPlan: "Ajouter cette formule",
    cheaper: "Moins cher",
    lessSpicy: "Moins epice",
    removeIngredient: "Retirer un ingredient",
    addVegetable: "Ajouter un legume",
    ingredientPlaceholder: "Ingredient",
    apply: "Appliquer",
    added: "Formule ajoutee au panier.",
    addUnavailable: "Cette formule contient un plat qui vient de devenir indisponible. Relancez une proposition.",
    failed: "L'assistant n'a pas pu proposer de formule.",
    pork: "Porc",
    verySpicy: "Tres epice",
    alcohol: "Alcool",
    seafood: "Fruits de mer",
    signature: "Signature",
    notTooSpicy: "Pas trop epice",
    sharing: "A partager",
    vegetarian: "Vegetarien"
  },
  en: {
    open: "Help me choose",
    close: "Close assistant",
    title: "Help me choose",
    people: "People",
    budget: "Budget",
    avoid: "Avoid",
    allergies: "Allergies",
    preferences: "Preferences",
    textPlaceholder: "Ex. Two people, 45 EUR budget, no pork, not too spicy, signature dishes.",
    run: "Suggest",
    loading: "Preparing...",
    addPlan: "Add set to cart",
    cheaper: "Cheaper",
    lessSpicy: "Less spicy",
    removeIngredient: "Remove ingredient",
    addVegetable: "Add vegetable",
    ingredientPlaceholder: "Ingredient",
    apply: "Apply",
    added: "Set added to cart.",
    addUnavailable: "This set includes an item that just became unavailable. Please suggest again.",
    failed: "The assistant could not suggest a set.",
    pork: "Pork",
    verySpicy: "Very spicy",
    alcohol: "Alcohol",
    seafood: "Seafood",
    signature: "Signature",
    notTooSpicy: "Not too spicy",
    sharing: "For sharing",
    vegetarian: "Vegetarian"
  },
  zh: {
    open: "AI帮我点",
    close: "关闭助手",
    title: "AI帮我点",
    people: "人数",
    budget: "预算",
    avoid: "不能吃",
    allergies: "过敏",
    preferences: "偏好",
    textPlaceholder: "例如：我们两个人，预算 45 欧，不吃猪肉，不要太辣，想吃特色菜。",
    run: "推荐",
    loading: "生成中...",
    addPlan: "一键加入购物车",
    cheaper: "换便宜一点",
    lessSpicy: "换不辣",
    removeIngredient: "去掉某个食材",
    addVegetable: "加一道蔬菜",
    ingredientPlaceholder: "食材",
    apply: "应用",
    added: "已加入购物车。",
    addUnavailable: "这套推荐里有菜品刚刚不可下单，请重新推荐。",
    failed: "助手暂时无法生成推荐。",
    pork: "猪肉",
    verySpicy: "太辣",
    alcohol: "酒精",
    seafood: "海鲜",
    signature: "招牌",
    notTooSpicy: "不要太辣",
    sharing: "适合分享",
    vegetarian: "素食"
  }
} as const;

const avoidChips = [
  { code: "pork", labelKey: "pork" },
  { code: "very_spicy", labelKey: "verySpicy" },
  { code: "alcohol", labelKey: "alcohol" },
  { code: "seafood", labelKey: "seafood" }
] as const;

const preferenceChips = [
  { code: "signature", labelKey: "signature" },
  { code: "not_too_spicy", labelKey: "notTooSpicy" },
  { code: "sharing", labelKey: "sharing" },
  { code: "vegetarian", labelKey: "vegetarian" }
] as const;

const allergenChips = [
  { code: "gluten", labels: { fr: "Gluten", en: "Gluten", zh: "麸质" } },
  { code: "milk", labels: { fr: "Lait", en: "Milk", zh: "乳制品" } },
  { code: "nuts", labels: { fr: "Fruits a coque", en: "Nuts", zh: "坚果" } },
  { code: "eggs", labels: { fr: "Oeufs", en: "Eggs", zh: "鸡蛋" } },
  { code: "fish", labels: { fr: "Poisson", en: "Fish", zh: "鱼类" } }
] as const;

function asAssistantLanguage(locale: string): RecommendationLanguage {
  return locale === "en" || locale === "zh" ? locale : "fr";
}

function toggleValue(values: string[], value: string) {
  return values.includes(value) ? values.filter((current) => current !== value) : [...values, value];
}

export function OrderAssistantPanel({
  locale,
  restaurantSlug,
  tableCode,
  sessionToken,
  onAddPlan
}: {
  locale: string;
  restaurantSlug: string;
  tableCode: string;
  sessionToken?: string;
  onAddPlan(plan: RecommendationPlanDTO): boolean | Promise<boolean>;
}) {
  const language = asAssistantLanguage(locale);
  const labels = copy[language];
  const [open, setOpen] = useState(false);
  const [peopleCount, setPeopleCount] = useState(2);
  const [budgetEuros, setBudgetEuros] = useState("");
  const [avoid, setAvoid] = useState<string[]>([]);
  const [avoidAllergens, setAvoidAllergens] = useState<string[]>([]);
  const [preferences, setPreferences] = useState<string[]>(["signature"]);
  const [text, setText] = useState("");
  const [ingredientTextByPlan, setIngredientTextByPlan] = useState<Record<string, string>>({});
  const [result, setResult] = useState<RecommendationResponseDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const budgetCents = useMemo(() => {
    const normalized = budgetEuros.trim().replace(",", ".");
    if (!normalized) return undefined;
    const euros = Number(normalized);
    return Number.isFinite(euros) ? Math.max(100, Math.round(euros * 100)) : undefined;
  }, [budgetEuros]);

  async function runRecommendation(overrides?: {
    budgetCents?: number;
    avoid?: string[];
    avoidAllergens?: string[];
    preferences?: string[];
    maxSpiceLevel?: number;
    text?: string;
  }) {
    try {
      setLoading(true);
      setMessage(null);
      const response = await getStructuredRecommendations({
        restaurantSlug,
        tableCode,
        sessionToken,
        locale: language,
        text: overrides?.text ?? text,
        peopleCount,
        budgetCents: overrides?.budgetCents ?? budgetCents,
        avoid: overrides?.avoid ?? avoid,
        avoidAllergens: overrides?.avoidAllergens ?? avoidAllergens,
        preferences: overrides?.preferences ?? preferences,
        wantsSignature: (overrides?.preferences ?? preferences).includes("signature"),
        maxSpiceLevel: overrides?.maxSpiceLevel
      });
      setResult(response);
    } catch {
      setMessage(labels.failed);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddPlan(plan: RecommendationPlanDTO) {
    try {
      const added = await onAddPlan(plan);
      setMessage(added === false ? labels.addUnavailable : labels.added);
    } catch {
      setMessage(labels.addUnavailable);
    }
  }

  function handleCheaper() {
    const currentBudget = result?.criteria.budgetCents ?? budgetCents ?? result?.plans[0]?.totalCents;
    const cheaperBudget = currentBudget ? Math.max(100, Math.floor(currentBudget * 0.9)) : budgetCents;
    if (cheaperBudget) setBudgetEuros((cheaperBudget / 100).toFixed(2));
    void runRecommendation({ budgetCents: cheaperBudget });
  }

  function handleLessSpicy() {
    const nextAvoid = Array.from(new Set([...avoid.filter((code) => code !== "very_spicy"), "spicy"]));
    setAvoid(nextAvoid);
    void runRecommendation({ avoid: nextAvoid, maxSpiceLevel: 0 });
  }

  function handleAddVegetable() {
    const nextPreferences = Array.from(new Set([...preferences, "vegetable", "vegetarian"]));
    setPreferences(nextPreferences);
    void runRecommendation({ preferences: nextPreferences });
  }

  function handleRemoveIngredient(planId: string) {
    const trimmed = (ingredientTextByPlan[planId] ?? "").trim();
    if (!trimmed) return;
    const nextText = text ? `${text} ${trimmed}` : trimmed;
    setText(nextText);
    setIngredientTextByPlan((current) => ({ ...current, [planId]: "" }));
    void runRecommendation({ text: nextText });
  }

  return (
    <section className="order-assistant">
      <button className="assistant-toggle" type="button" onClick={() => setOpen((current) => !current)}>
        {open ? labels.close : labels.open}
      </button>
      {open ? (
        <div className="assistant-panel">
          <div className="assistant-panel-header">
            <h2>{labels.title}</h2>
          </div>
          <div className="assistant-grid">
            <label>
              <span>{labels.people}</span>
              <input
                min={1}
                max={20}
                type="number"
                value={peopleCount}
                onChange={(event) => setPeopleCount(Math.max(1, Math.min(20, Number(event.target.value) || 1)))}
              />
            </label>
            <label>
              <span>{labels.budget}</span>
              <input inputMode="decimal" placeholder="45" value={budgetEuros} onChange={(event) => setBudgetEuros(event.target.value)} />
            </label>
          </div>
          <div className="assistant-chip-group" aria-label={labels.avoid}>
            <span>{labels.avoid}</span>
            {avoidChips.map((chip) => (
              <button
                aria-pressed={avoid.includes(chip.code)}
                className="assistant-chip"
                key={chip.code}
                type="button"
                onClick={() => setAvoid((current) => toggleValue(current, chip.code))}
              >
                {labels[chip.labelKey]}
              </button>
            ))}
          </div>
          <div className="assistant-chip-group" aria-label={labels.allergies}>
            <span>{labels.allergies}</span>
            {allergenChips.map((chip) => (
              <button
                aria-pressed={avoidAllergens.includes(chip.code)}
                className="assistant-chip"
                key={chip.code}
                type="button"
                onClick={() => setAvoidAllergens((current) => toggleValue(current, chip.code))}
              >
                {chip.labels[language]}
              </button>
            ))}
          </div>
          <div className="assistant-chip-group" aria-label={labels.preferences}>
            <span>{labels.preferences}</span>
            {preferenceChips.map((chip) => (
              <button
                aria-pressed={preferences.includes(chip.code)}
                className="assistant-chip"
                key={chip.code}
                type="button"
                onClick={() => setPreferences((current) => toggleValue(current, chip.code))}
              >
                {labels[chip.labelKey]}
              </button>
            ))}
          </div>
          <textarea
            className="assistant-text"
            placeholder={labels.textPlaceholder}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <div className="assistant-actions">
            <button className="primary-button" type="button" disabled={loading} onClick={() => void runRecommendation()}>
              {loading ? labels.loading : labels.run}
            </button>
          </div>
          {message ? <p className="notice">{message}</p> : null}
          {result?.warnings.map((warning) => (
            <p className="notice" key={warning}>{warning}</p>
          ))}
          {result?.plans.map((plan) => (
            <article className="assistant-plan" key={plan.id}>
              <div className="assistant-plan-heading">
                <h3>{plan.title}</h3>
                <strong>{formatCurrency(plan.totalCents, plan.currency, locale)}</strong>
              </div>
              <ul className="assistant-plan-items">
                {plan.items.map((item) => (
                  <li key={`${plan.id}-${item.menuItemId}`}>
                    <span>{item.name}</span>
                    <span>
                      x{item.quantity} · {formatCurrency(item.lineTotalCents, item.currency, locale)}
                    </span>
                  </li>
                ))}
              </ul>
              <p>{plan.reason}</p>
              <p className="muted">{plan.allergenNotice}</p>
              <div className="assistant-plan-actions">
                <button className="primary-button" type="button" onClick={() => void handleAddPlan(plan)}>
                  {labels.addPlan}
                </button>
                <button className="secondary-button" type="button" onClick={handleCheaper}>{labels.cheaper}</button>
                <button className="secondary-button" type="button" onClick={handleLessSpicy}>{labels.lessSpicy}</button>
                <button className="secondary-button" type="button" onClick={handleAddVegetable}>{labels.addVegetable}</button>
              </div>
              <div className="assistant-ingredient-row">
                <input
                  placeholder={labels.ingredientPlaceholder}
                  value={ingredientTextByPlan[plan.id] ?? ""}
                  onChange={(event) => setIngredientTextByPlan((current) => ({ ...current, [plan.id]: event.target.value }))}
                />
                <button className="secondary-button" type="button" onClick={() => handleRemoveIngredient(plan.id)}>
                  {labels.removeIngredient}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
