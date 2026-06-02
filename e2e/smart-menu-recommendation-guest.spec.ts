import { expect, test } from "@playwright/test";

const demoPassword = process.env.E2E_PASSWORD ?? "demo-password-replace-before-use";
const e2eBaseUrl = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${process.env.E2E_PORT ?? 3100}`;

type MenuItemSummary = {
  id: string;
  name: string;
  priceCents: number;
  isSoldOut: boolean;
  spiceLevel: number;
  allergens: Array<{ code: string }>;
  dietaryTags: Array<{ code: string }>;
};

type PublicMenuPayload = {
  data: {
    categories: Array<{
      items: MenuItemSummary[];
    }>;
  };
};

type RecommendationPlanItem = {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  spiceLevel: number;
  allergens: Array<{ code: string }>;
  dietaryTags: Array<{ code: string }>;
};

type RecommendationPayload = {
  data: {
    criteria: {
      peopleCount: number;
      budgetCents: number | null;
      avoid: string[];
      avoidAllergens: string[];
      preferences: string[];
      language: "fr" | "en" | "zh";
      maxSpiceLevel: number | null;
    };
    plans: Array<{
      id: string;
      totalCents: number;
      currency: string;
      reason: string;
      allergenNotice: string;
      items: RecommendationPlanItem[];
    }>;
    warnings: string[];
  };
};

async function loginByApi(page: import("@playwright/test").Page, email: string) {
  const response = await page.request.post("/api/auth/login", {
    data: { email, password: demoPassword }
  });
  expect(response.ok()).toBe(true);
  const setCookie = response.headers()["set-cookie"];
  const match = /smart_menu_session=([^;]+)/.exec(setCookie ?? "");
  expect(match?.[1]).toBeTruthy();
  await page.context().addCookies([
    {
      name: "smart_menu_session",
      value: decodeURIComponent(match?.[1] ?? ""),
      url: e2eBaseUrl,
      httpOnly: true,
      sameSite: "Lax"
    }
  ]);
}

async function createGarlicSignatureFixture(page: import("@playwright/test").Page) {
  const bootstrapResponse = await page.request.get("/api/admin/bootstrap?restaurantSlug=demo-bistro");
  expect(bootstrapResponse.ok()).toBe(true);
  const bootstrap = (await bootstrapResponse.json()) as {
    data: { categories: Array<{ id: string }>; taxRates: Array<{ id: string }> };
  };
  const suffix = Date.now().toString(36);
  const nameZh = `蒜香招牌蔬菜 ${suffix}`;
  const createResponse = await page.request.post("/api/admin/menu-items?restaurantSlug=demo-bistro", {
    data: {
      categoryId: bootstrap.data.categories[0].id,
      taxRateId: bootstrap.data.taxRates[0].id,
      sku: `GUEST-GARLIC-E2E-${suffix}`,
      basePriceCents: 700,
      sortOrder: 1,
      isActive: true,
      isSoldOut: false,
      isRecommended: true,
      isSignature: true,
      isNew: false,
      isAlcohol: false,
      spiceLevel: 0,
      allergenIds: [],
      tagIds: [],
      translations: [
        { locale: "fr", name: `Legumes signature a l'ail ${suffix}`, description: "Legumes signature avec ail." },
        { locale: "en", name: `Garlic signature vegetables ${suffix}`, description: "Signature vegetables with garlic." },
        { locale: "zh", name: nameZh, description: "带有大蒜的招牌蔬菜。" }
      ]
    }
  });
  expect(createResponse.ok()).toBe(true);
  const created = (await createResponse.json()) as { data: { item: { id: string } } };
  return { id: created.data.item.id, nameZh };
}

async function createCheapSignatureFixture(page: import("@playwright/test").Page) {
  const bootstrapResponse = await page.request.get("/api/admin/bootstrap?restaurantSlug=demo-bistro");
  expect(bootstrapResponse.ok()).toBe(true);
  const bootstrap = (await bootstrapResponse.json()) as {
    data: { categories: Array<{ id: string }>; taxRates: Array<{ id: string }> };
  };
  const suffix = Date.now().toString(36);
  const nameZh = `临时招牌小食 ${suffix}`;
  const createResponse = await page.request.post("/api/admin/menu-items?restaurantSlug=demo-bistro", {
    data: {
      categoryId: bootstrap.data.categories[0].id,
      taxRateId: bootstrap.data.taxRates[0].id,
      sku: `TEMP-SIGNATURE-E2E-${suffix}`,
      basePriceCents: 600,
      sortOrder: 1,
      isActive: true,
      isSoldOut: false,
      isRecommended: true,
      isSignature: true,
      isNew: false,
      isAlcohol: false,
      spiceLevel: 0,
      allergenIds: [],
      tagIds: [],
      translations: [
        { locale: "fr", name: `Petite signature E2E ${suffix}`, description: "Petite assiette signature disponible." },
        { locale: "en", name: `Small signature E2E ${suffix}`, description: "Available small signature plate." },
        { locale: "zh", name: nameZh, description: "可点的临时招牌小食。" }
      ]
    }
  });
  expect(createResponse.ok()).toBe(true);
  const created = (await createResponse.json()) as { data: { item: { id: string } } };
  return { id: created.data.item.id, nameZh };
}

async function confirmAllActiveMenuReviews(page: import("@playwright/test").Page) {
  const menuItemsResponse = await page.request.get("/api/admin/menu-items?restaurantSlug=demo-bistro");
  expect(menuItemsResponse.ok()).toBe(true);
  const menuItemsPayload = (await menuItemsResponse.json()) as { data: { items: Array<{ id: string; isActive: boolean }> } };
  for (const item of menuItemsPayload.data.items.filter((candidate) => candidate.isActive)) {
    const reviewResponse = await page.request.patch(`/api/admin/menu-items/${item.id}/compliance-review`, {
      data: {
        allergenStatus: "CONFIRMED",
        dietaryTagStatus: "CONFIRMED",
        tvaStatus: "CONFIRMED",
        notes: "E2E restaurant confirmation before guest recommendation flow."
      }
    });
    expect(reviewResponse.ok()).toBe(true);
  }
}

async function completeGarlicReadinessAndTagItem(page: import("@playwright/test").Page, menuItemId: string) {
  const readinessResponse = await page.request.post("/api/admin/recommendation-readiness?restaurantSlug=demo-bistro", {
    data: { termKeys: ["avoid-garlic"] }
  });
  expect(readinessResponse.ok()).toBe(true);

  const taggingResponse = await page.request.post("/api/admin/recommendation-tagging?restaurantSlug=demo-bistro", {
    data: { termKey: "avoid-garlic", menuItemIds: [menuItemId] }
  });
  expect(taggingResponse.ok()).toBe(true);
}

function flattenPublicMenu(payload: PublicMenuPayload) {
  return new Map(payload.data.categories.flatMap((category) => category.items).map((item) => [item.id, item]));
}

async function listPublicMenuItems(page: import("@playwright/test").Page, locale = "zh") {
  const response = await page.request.get(`/api/public/restaurants/demo-bistro/menu?locale=${locale}`);
  expect(response.ok()).toBe(true);
  const payload = (await response.json()) as PublicMenuPayload;
  return payload.data.categories.flatMap((category) => category.items);
}

async function setMenuItemSoldOut(page: import("@playwright/test").Page, menuItemId: string, isSoldOut: boolean) {
  const response = await page.request.patch(`/api/staff/menu-items/${menuItemId}/availability`, {
    data: { isSoldOut }
  });
  expect(response.ok()).toBe(true);
}

test.describe.serial("smart menu guest recommendation flow", () => {
  test("honors admin-tagged restrictions and adds a real recommended plan to the cart", async ({ page }) => {
    test.setTimeout(90_000);
    await loginByApi(page, "owner@example.invalid");
    const garlicItem = await createGarlicSignatureFixture(page);
    await completeGarlicReadinessAndTagItem(page, garlicItem.id);
    await confirmAllActiveMenuReviews(page);

    const menuResponse = await page.request.get("/api/public/restaurants/demo-bistro/menu?locale=zh");
    expect(menuResponse.ok()).toBe(true);
    const publicMenu = flattenPublicMenu((await menuResponse.json()) as PublicMenuPayload);
    expect(publicMenu.get(garlicItem.id)?.dietaryTags.map((tag) => tag.code)).toContain("garlic");

    await page.goto("/zh/r/demo-bistro/t/T01", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Demo Bistro/i })).toBeVisible();
    await page.getByRole("button", { name: "AI帮我点" }).click();

    const assistant = page.locator(".assistant-panel");
    await assistant
      .locator("textarea.assistant-text")
      .fill("我们两个人，预算45欧，不吃大蒜，不吃猪肉，不要太辣，想吃特色菜。");
    const recommendationResponse = page.waitForResponse(
      (response) => response.url().includes("/api/public/recommendations") && response.request().method() === "POST"
    );
    await page.getByRole("button", { name: "推荐" }).click();
    const response = await recommendationResponse;
    expect(response.ok()).toBe(true);
    const recommendation = (await response.json()) as RecommendationPayload;

    expect(recommendation.data.criteria).toMatchObject({
      peopleCount: 2,
      budgetCents: 4500,
      language: "zh"
    });
    expect(recommendation.data.criteria.avoid).toEqual(expect.arrayContaining(["garlic", "pork"]));
    expect(recommendation.data.criteria.maxSpiceLevel).toBeLessThanOrEqual(1);
    expect(recommendation.data.plans.length).toBeGreaterThan(0);

    for (const plan of recommendation.data.plans) {
      expect(plan.totalCents).toBeLessThanOrEqual(4500);
      expect(plan.totalCents).toBe(plan.items.reduce((total, item) => total + item.lineTotalCents, 0));
      expect(plan.reason).toContain("适合 2 人");
      expect(plan.allergenNotice).toBeTruthy();
      for (const item of plan.items) {
        const publicItem = publicMenu.get(item.menuItemId);
        expect(publicItem, `recommendation item exists in public menu: ${item.name}`).toBeTruthy();
        expect(publicItem?.name).toBe(item.name);
        expect(publicItem?.priceCents).toBe(item.unitPriceCents);
        expect(publicItem?.isSoldOut).toBe(false);
        expect(publicItem?.spiceLevel).toBeLessThanOrEqual(1);
        const tagCodes = publicItem?.dietaryTags.map((tag) => tag.code) ?? [];
        expect(tagCodes).not.toContain("garlic");
        expect(tagCodes).not.toContain("pork");
        expect(item.menuItemId).not.toBe(garlicItem.id);
      }
    }

    await expect(assistant.locator(".assistant-plan").first()).toBeVisible();
    await expect(assistant).not.toContainText(garlicItem.nameZh);

    const selectedPlan = recommendation.data.plans[0];
    const expectedCartCount = selectedPlan.items.reduce((total, item) => total + item.quantity, 0);
    await page.getByRole("button", { name: "一键加入购物车" }).first().click();
    await expect(assistant).toContainText("已加入购物车。");
    const cartToggle = page.getByRole("button", { name: new RegExp(`购物车 \\(${expectedCartCount}\\)`) });
    await expect(cartToggle).toBeVisible();
    await cartToggle.click();

    const cartPanel = page.locator(".cart-panel");
    for (const item of selectedPlan.items) {
      await expect(cartPanel).toContainText(item.name);
    }
    await expect(cartPanel).not.toContainText(garlicItem.nameZh);
  });

  test("shows a stable no-plan warning when the budget is too low", async ({ page }) => {
    await page.goto("/zh/r/demo-bistro/t/T01", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Demo Bistro/i })).toBeVisible();
    await page.getByRole("button", { name: "AI帮我点" }).click();

    const assistant = page.locator(".assistant-panel");
    await assistant.locator("textarea.assistant-text").fill("我们两个人，预算1欧，想吃特色菜。");
    const recommendationResponse = page.waitForResponse(
      (response) => response.url().includes("/api/public/recommendations") && response.request().method() === "POST"
    );
    await page.getByRole("button", { name: "推荐" }).click();
    const response = await recommendationResponse;
    expect(response.ok()).toBe(true);
    const recommendation = (await response.json()) as RecommendationPayload;

    expect(recommendation.data.criteria).toMatchObject({ peopleCount: 2, budgetCents: 100, language: "zh" });
    expect(recommendation.data.plans).toEqual([]);
    expect(recommendation.data.warnings).toContain("没有找到符合这些条件的组合。");
    await expect(assistant).toContainText("没有找到符合这些条件的组合。");
    await expect(page.getByRole("button", { name: "一键加入购物车" })).toHaveCount(0);
  });

  test("shows a stable no-plan warning when restrictions exclude every eligible dish", async ({ page }) => {
    await loginByApi(page, "owner@example.invalid");
    const sparklingWater = (await listPublicMenuItems(page)).find((item) => item.name === "气泡水");
    expect(sparklingWater?.id).toBeTruthy();
    await setMenuItemSoldOut(page, sparklingWater!.id, true);

    try {
      await page.goto("/zh/r/demo-bistro/t/T01", { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: /Demo Bistro/i })).toBeVisible();
      await page.getByRole("button", { name: "AI帮我点" }).click();

      const assistant = page.locator(".assistant-panel");
      await assistant
        .locator("textarea.assistant-text")
        .fill("我们两个人，预算45欧，不吃大蒜，不吃牛肉，不能吃麸质、乳制品、坚果、芥末、芹菜、鸡蛋、甲壳类、贝类。");
      const recommendationResponse = page.waitForResponse(
        (response) => response.url().includes("/api/public/recommendations") && response.request().method() === "POST"
      );
      await page.getByRole("button", { name: "推荐" }).click();
      const response = await recommendationResponse;
      expect(response.ok()).toBe(true);
      const recommendation = (await response.json()) as RecommendationPayload;

      expect(recommendation.data.criteria.avoid).toEqual(expect.arrayContaining(["beef", "garlic"]));
      expect(recommendation.data.criteria.avoidAllergens).toEqual(
        expect.arrayContaining(["gluten", "milk", "nuts", "mustard", "celery", "eggs", "crustaceans", "molluscs"])
      );
      expect(recommendation.data.plans).toEqual([]);
      expect(recommendation.data.warnings).toContain("没有找到符合这些条件的组合。");
      await expect(assistant).toContainText("没有找到符合这些条件的组合。");
      await expect(page.getByRole("button", { name: "一键加入购物车" })).toHaveCount(0);
    } finally {
      await setMenuItemSoldOut(page, sparklingWater!.id, false);
    }
  });

  test("does not add a stale recommendation when a dish becomes sold out before cart insertion", async ({ page }) => {
    test.setTimeout(90_000);
    await loginByApi(page, "owner@example.invalid");
    const temporaryItem = await createCheapSignatureFixture(page);
    await confirmAllActiveMenuReviews(page);

    await page.goto("/zh/r/demo-bistro/t/T01", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Demo Bistro/i })).toBeVisible();
    await page.getByRole("button", { name: "AI帮我点" }).click();

    const assistant = page.locator(".assistant-panel");
    const requestText = "我们两个人，预算45欧，想吃特色菜。";
    await assistant.locator("textarea.assistant-text").fill(requestText);
    const recommendationResponse = page.waitForResponse(
      (response) => response.url().includes("/api/public/recommendations") && response.request().method() === "POST"
    );
    await page.getByRole("button", { name: "推荐" }).click();
    const response = await recommendationResponse;
    expect(response.ok()).toBe(true);
    const recommendation = (await response.json()) as RecommendationPayload;
    const stalePlan = recommendation.data.plans.find((plan) => plan.items.some((item) => item.menuItemId === temporaryItem.id));
    expect(stalePlan, "fresh recommendation should include the temporary available item").toBeTruthy();
    const stalePlanCard = assistant.locator(".assistant-plan").filter({ hasText: temporaryItem.nameZh }).first();
    await expect(stalePlanCard).toBeVisible();

    await setMenuItemSoldOut(page, temporaryItem.id, true);
    try {
      const updatedResponse = await page.request.post("/api/public/recommendations", {
        data: { restaurantSlug: "demo-bistro", tableCode: "T01", locale: "zh", text: requestText }
      });
      expect(updatedResponse.ok()).toBe(true);
      const updatedRecommendation = (await updatedResponse.json()) as RecommendationPayload;
      expect(updatedRecommendation.data.plans.flatMap((plan) => plan.items.map((item) => item.menuItemId))).not.toContain(temporaryItem.id);

      await stalePlanCard.getByRole("button", { name: "一键加入购物车" }).click();
      await expect(assistant).toContainText("这套推荐里有菜品刚刚不可下单，请重新推荐。");
      const emptyCartToggle = page.getByRole("button", { name: /购物车 \(0\)/ });
      await expect(emptyCartToggle).toBeVisible();
      await emptyCartToggle.click();
      await expect(page.locator(".cart-panel")).toContainText("购物车是空的。");
    } finally {
      await setMenuItemSoldOut(page, temporaryItem.id, false);
    }
  });
});
