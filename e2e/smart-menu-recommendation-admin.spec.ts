import { expect, test } from "@playwright/test";

const demoPassword = process.env.E2E_PASSWORD ?? "demo-password-replace-before-use";
const e2eBaseUrl = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${process.env.E2E_PORT ?? 3100}`;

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

async function createGarlicFixture(page: import("@playwright/test").Page) {
  const bootstrapResponse = await page.request.get("/api/admin/bootstrap?restaurantSlug=demo-bistro");
  expect(bootstrapResponse.ok()).toBe(true);
  const bootstrap = (await bootstrapResponse.json()) as {
    data: { categories: Array<{ id: string }>; taxRates: Array<{ id: string }> };
  };
  const suffix = Date.now().toString(36);
  const nameFr = `Legumes a l'ail E2E ${suffix}`;
  const createResponse = await page.request.post("/api/admin/menu-items?restaurantSlug=demo-bistro", {
    data: {
      categoryId: bootstrap.data.categories[0].id,
      taxRateId: bootstrap.data.taxRates[0].id,
      sku: `GARLIC-E2E-${suffix}`,
      basePriceCents: 1100,
      isActive: true,
      isSoldOut: false,
      isRecommended: false,
      isSignature: false,
      isNew: false,
      isAlcohol: false,
      spiceLevel: 0,
      allergenIds: [],
      tagIds: [],
      translations: [
        { locale: "fr", name: nameFr, description: "Legumes rotis avec ail." },
        { locale: "en", name: `Garlic vegetables E2E ${suffix}`, description: "Roasted vegetables with garlic." },
        { locale: "zh", name: `蒜香蔬菜 ${suffix}`, description: "带有大蒜。" }
      ]
    }
  });
  expect(createResponse.ok()).toBe(true);
  const created = (await createResponse.json()) as { data: { item: { id: string } } };
  return { id: created.data.item.id, nameFr };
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
        notes: "E2E baseline confirmation before recommendation bulk tagging."
      }
    });
    expect(reviewResponse.ok()).toBe(true);
  }
}

async function createGuestRecommendationAuditFixture(page: import("@playwright/test").Page) {
  const sessionResponse = await page.request.post("/api/public/table-sessions", {
    data: { restaurantSlug: "demo-bistro", tableCode: "T01" }
  });
  expect(sessionResponse.ok()).toBe(true);
  const session = (await sessionResponse.json()) as { data: { sessionToken: string } };
  const rawText = "Two people, budget 45 euro, no dragon fruit, signature dishes.";
  const recommendationResponse = await page.request.post("/api/public/recommendations", {
    data: {
      restaurantSlug: "demo-bistro",
      tableCode: "T01",
      sessionToken: session.data.sessionToken,
      locale: "en",
      text: rawText
    }
  });
  expect(recommendationResponse.ok()).toBe(true);
  return rawText;
}

test.describe.serial("smart menu recommendation admin flow", () => {
  test("bulk tagging links affected dishes into focused restaurant confirmation and publish gate", async ({ page }) => {
    test.setTimeout(90_000);
    await loginByApi(page, "owner@example.invalid");
    const rawRecommendationText = await createGuestRecommendationAuditFixture(page);
    const garlicItem = await createGarlicFixture(page);
    await confirmAllActiveMenuReviews(page);

    await page.goto("/fr/admin/recommendations", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Recommendation readiness" })).toBeVisible();
    const requestAudit = page.getByTestId("recommendation-requests");
    await expect(requestAudit).toContainText("Recent recommendation requests");
    await expect(requestAudit).toContainText("Retention: 90 days or 500 records per restaurant");
    await expect(requestAudit).toContainText("Locale: en");
    await expect(requestAudit).toContainText("People: 2");
    await expect(requestAudit).toContainText("Menu item IDs:");
    await expect(requestAudit).not.toContainText(rawRecommendationText);
    await expect(requestAudit).not.toContainText("dragon fruit");
    await requestAudit.getByLabel("Locale").selectOption("zh");
    await expect(requestAudit).toContainText("No recommendation requests yet.");
    await requestAudit.getByLabel("Locale").selectOption("en");
    await expect(requestAudit).toContainText("Locale: en");
    const usefulFeedbackResponse = page.waitForResponse(
      (response) => response.url().includes("/api/admin/recommendation-results/") && response.request().method() === "PATCH"
    );
    await requestAudit.getByRole("button", { name: "Mark useful" }).first().click();
    expect((await usefulFeedbackResponse).ok()).toBe(true);
    await expect(requestAudit).toContainText("Feedback: useful");
    const negativeFeedbackResponse = page.waitForResponse(
      (response) => response.url().includes("/api/admin/recommendation-results/") && response.request().method() === "PATCH"
    );
    await requestAudit.getByRole("button", { name: "Missed restriction" }).first().click();
    expect((await negativeFeedbackResponse).ok()).toBe(true);
    await expect(requestAudit).toContainText("Feedback: not useful · Missed restriction");
    const feedbackSummary = page.getByTestId("recommendation-feedback-summary");
    await expect(feedbackSummary).toContainText("Recommendation feedback summary");
    await expect(feedbackSummary.getByTestId("recommendation-feedback-window-7")).toContainText("Not useful: 1");
    await expect(feedbackSummary.getByTestId("recommendation-feedback-window-7")).toContainText("Missed restriction");
    const missedRestrictionAction = feedbackSummary.getByTestId("feedback-action-7-missed_restriction");
    await expect(missedRestrictionAction).toContainText("Check restriction tag coverage");
    await expect(missedRestrictionAction).toContainText("Open readiness filters");
    await missedRestrictionAction.getByRole("link", { name: /Check restriction tag coverage/ }).click();
    await expect(page).toHaveURL(/readinessFilter=restriction-coverage/);
    await expect(page).toHaveURL(/taggingTermKey=avoid-cilantro/);
    await expect(page.getByTestId("recommendation-readiness-filter-summary")).toContainText("Restriction coverage");
    await expect(page.getByTestId("recommendation-readiness-avoid-cilantro")).toBeVisible();
    await expect(page.getByTestId("recommendation-readiness-avoid-garlic")).toBeVisible();
    await expect(page.getByTestId("recommendation-readiness-avoid-onion")).toBeVisible();
    await expect(page.getByTestId("recommendation-readiness-avoid-shellfish")).toBeVisible();
    await expect(page.getByTestId("recommendation-readiness-avoid-beef")).toHaveCount(0);
    await expect(page.getByLabel("Restriction filter")).toHaveValue("avoid-cilantro");
    await requestAudit.getByLabel("Issue reason").selectOption({ index: 2 });
    await expect(requestAudit).toContainText("Feedback: not useful · Missed restriction");

    await expect(page.getByTestId("recommendation-readiness-summary")).toContainText(/filter groups ready/);
    const createMissingTerms = page.getByRole("button", { name: "Create missing terms" });
    if (!(await page.getByTestId("recommendation-readiness-summary").textContent())?.includes("0 still missing")) {
      const readinessResponse = page.waitForResponse(
        (response) => response.url().includes("/api/admin/recommendation-readiness") && response.request().method() === "POST"
      );
      await createMissingTerms.click();
      expect((await readinessResponse).ok()).toBe(true);
      await expect(page.getByTestId("recommendation-readiness-summary")).toContainText("0 still missing");
    }

    const taggingLoad = page.waitForResponse(
      (response) => response.url().includes("/api/admin/recommendation-tagging") && response.url().includes("termKey=avoid-garlic")
    );
    await page.getByLabel("Restriction filter").selectOption("avoid-garlic");
    expect((await taggingLoad).ok()).toBe(true);

    const taggingSection = page.getByTestId("recommendation-tagging");
    const garlicCandidate = page.getByTestId(`recommendation-tagging-item-${garlicItem.id}`);
    await expect(garlicCandidate).toContainText(garlicItem.nameFr);
    await taggingSection.getByRole("button", { name: "Clear" }).click();
    await garlicCandidate.getByRole("checkbox", { name: "Select" }).check();

    const taggingResponse = page.waitForResponse(
      (response) => response.url().includes("/api/admin/recommendation-tagging") && response.request().method() === "POST"
    );
    await taggingSection.getByRole("button", { name: "Apply to selected" }).click();
    expect((await taggingResponse).ok()).toBe(true);
    await expect(page.getByTestId("recommendation-tagging-review-link")).toContainText("1 item(s) need restaurant confirmation");

    await page.getByRole("link", { name: "Review affected items" }).click();
    await expect(page).toHaveURL(/focusItemIds=/);
    await expect(page.getByTestId("focused-review-item")).toContainText("Focused on one menu item");
    await expect(page.getByTestId("review-bulk-tagging-summary")).toContainText("avoid-garlic");
    await expect(page.getByTestId("review-bulk-tagging-summary")).toContainText("garlic");

    const reviewRow = page.getByTestId("review-row").filter({ hasText: garlicItem.nameFr });
    await expect(reviewRow).toBeVisible();
    await expect(reviewRow.getByTestId("review-dietary-status")).toHaveValue("NEEDS_REVIEW");
    await reviewRow.getByTestId("review-allergen-status").selectOption("CONFIRMED");
    await reviewRow.getByTestId("review-dietary-status").selectOption("CONFIRMED");
    await reviewRow.getByTestId("review-tva-status").selectOption("CONFIRMED");

    const reviewSaveResponse = page.waitForResponse(
      (response) => response.url().includes("/api/admin/menu-items/") && response.url().includes("/compliance-review")
    );
    await reviewRow.getByTestId("review-save").click();
    expect((await reviewSaveResponse).ok()).toBe(true);
    await expect(page.getByText(`Review saved for ${garlicItem.nameFr}.`)).toBeVisible();

    await page.goto("/fr/admin/menu-review/publish-gate?restaurantSlug=demo-bistro", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("menu-publish-gate-status")).toContainText("Guest menu can be published");
  });
});
