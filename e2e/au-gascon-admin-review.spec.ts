import { expect, test } from "@playwright/test";

const demoPassword = process.env.E2E_PASSWORD ?? "demo-password-replace-before-use";
const e2eBaseUrl = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${process.env.E2E_PORT ?? 3100}`;

function itemName(item: { translations: Array<{ locale: string; name: string }> }) {
  return item.translations.find((translation) => translation.locale === "fr")?.name ?? item.translations[0]?.name ?? "";
}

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

test.describe.serial("Au Gascon admin menu compliance review", () => {
  test("owner can review allergens, dietary tags, TVA, and cannot fully confirm flagged rows", async ({ page }) => {
    test.setTimeout(180_000);

    await loginByApi(page, "au-owner@example.invalid");
    const itemsResponse = await page.request.get("/api/admin/menu-items?restaurantSlug=au-gascon");
    expect(itemsResponse.ok()).toBe(true);
    const itemsPayload = (await itemsResponse.json()) as {
      data: { items: Array<{ id: string; translations: Array<{ locale: string; name: string }> }> };
    };
    const { items } = itemsPayload.data;
    const cheesecake = items.find((item) => itemName(item) === "Cheesecake");
    expect(cheesecake).toBeTruthy();
    const updateResponse = await page.request.patch(`/api/admin/menu-items/${cheesecake?.id}`, {
      data: { isAlcohol: true }
    });
    expect(updateResponse.ok()).toBe(true);

    await page.goto("/fr/admin/menu-review?restaurantSlug=au-gascon");

    const review = page.getByTestId("admin-menu-review");
    await expect(review.getByRole("heading", { name: /Allergens \/ dietary tags \/ TVA review/i })).toBeVisible();
    await expect(review.getByText(/Total items/i)).toBeVisible();
    await expect(review.getByText(/181/)).toBeVisible();
    const pilotWizard = review.getByTestId("pilot-review-wizard");
    await expect(pilotWizard).toBeVisible();
    await expect(pilotWizard.getByText("Au Gascon pilot review")).toBeVisible();
    await expect(pilotWizard.getByText("10 pilot rows")).toBeVisible();
    await pilotWizard.getByRole("button", { name: "Kitchen allergens" }).click();
    await expect(pilotWizard.getByText("Kitchen allergen status").first()).toBeVisible();
    await pilotWizard.getByRole("button", { name: "TVA and price" }).click();
    await expect(pilotWizard.getByText("Accounting TVA status").first()).toBeVisible();
    await pilotWizard.getByRole("button", { name: "Ready check" }).click();
    await expect(pilotWizard.getByText(/still blocked|Ready for locked publication evidence/i).first()).toBeVisible();

    const flaggedRow = review.getByTestId("review-row").filter({ hasText: "Cheesecake" });
    await expect(flaggedRow).toBeVisible();
    await expect(flaggedRow.getByText(/TO CONFIRM/)).toHaveCount(2);
    await review.getByTestId("review-batch-confirm-safe").click();
    await expect(page.getByText(/Batch confirmed \d+ safe row\(s\).*1 row\(s\) still blocked: Cheesecake/i)).toBeVisible();
    await review.getByTestId("review-filter-confirmed").click();
    await expect(review.getByTestId("review-row").filter({ hasText: "Cheesecake" })).toHaveCount(0);
    await review.getByTestId("review-filter-needs-attention").click();
    const stillFlaggedRow = review.getByTestId("review-row").filter({ hasText: "Cheesecake" });
    await expect(stillFlaggedRow).toBeVisible();
    await expect(stillFlaggedRow.getByText(/Accounting must check alcohol TVA|Alcohol tag missing/)).toBeVisible();
    await stillFlaggedRow.getByTestId("review-allergen-status").selectOption("CONFIRMED");
    await stillFlaggedRow.getByTestId("review-dietary-status").selectOption("CONFIRMED");
    await stillFlaggedRow.getByTestId("review-tva-status").selectOption("CONFIRMED");
    await stillFlaggedRow.getByTestId("review-notes").fill("E2E attempt should be rejected until structured fields are fixed.");
    await stillFlaggedRow.getByTestId("review-save").click();
    await expect(page.getByText(/Resolve review flags before marking/i)).toBeVisible();

    await review.getByTestId("review-filter-all").click();
    const confirmedRow = review.getByTestId("review-row").filter({ hasText: "Saumon frais grillé" });
    await expect(confirmedRow).toBeVisible();
    await confirmedRow.getByTestId("review-allergen-status").selectOption("CONFIRMED");
    await confirmedRow.getByTestId("review-dietary-status").selectOption("CONFIRMED");
    await confirmedRow.getByTestId("review-tva-status").selectOption("CONFIRMED");
    await confirmedRow.getByTestId("review-notes").fill("E2E restaurant confirmation for allergens, seafood tag, and TVA 10%.");
    await confirmedRow.getByTestId("review-save").click();
    await expect(page.getByText(/Review saved for Saumon frais grillé/i)).toBeVisible();

    await review.getByTestId("review-filter-confirmed").click();
    await expect(review.getByTestId("review-row").filter({ hasText: "Saumon frais grillé" })).toBeVisible();
    await expect(review.getByTestId("review-row").filter({ hasText: "Owner" })).toBeVisible();

    await expect(review.getByTestId("review-print-pending")).toHaveAttribute("href", /filter=needs-attention&format=html/);
    await expect(review.getByTestId("review-export-category-summary")).toHaveAttribute("href", /format=category-summary-csv/);

    const exportResponse = await page.request.get("/api/admin/menu-review/export?restaurantSlug=au-gascon&format=csv&filter=confirmed");
    expect(exportResponse.ok()).toBe(true);
    const exportCsv = await exportResponse.text();
    expect(exportCsv).toContain("reviewed by email");
    expect(exportCsv).toContain("au-owner@example.invalid");
    expect(exportCsv).toContain("Confirmed by Au Gascon Owner");

    const printResponse = await page.request.get("/api/admin/menu-review/export?restaurantSlug=au-gascon&format=html&filter=needs-attention");
    expect(printResponse.ok()).toBe(true);
    const printHtml = await printResponse.text();
    expect(printHtml).toContain("Menu compliance review print package");
    expect(printHtml).toContain("window.print()");

    const summaryCsvResponse = await page.request.get("/api/admin/menu-review/export?restaurantSlug=au-gascon&format=category-summary-csv&filter=all");
    expect(summaryCsvResponse.ok()).toBe(true);
    const summaryCsv = await summaryCsvResponse.text();
    expect(summaryCsv).toContain("category,items,pending,rejected,confirmed");
    expect(summaryCsv).toContain("TOTAL");

    await review.getByTestId("review-signoff-summary").click();
    await expect(page.getByRole("heading", { name: /Allergens \/ dietary tags \/ TVA sign-off summary/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Category sign-off counts" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Allergen open" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Dietary tag open" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "TVA open" })).toBeVisible();
    await expect(page.getByText("Desserts")).toBeVisible();
    await expect(page.getByText("Owner / manager")).toBeVisible();
    await expect(page.getByText("Kitchen lead")).toBeVisible();
    await expect(page.getByText("Accounting / TVA reviewer")).toBeVisible();

    await page.goto("/fr/admin/menu-review?restaurantSlug=au-gascon");
    await review.getByTestId("review-publish-gate").click();
    await expect(page.getByRole("heading", { name: "Ready for guest menu" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Blockers CSV" })).toHaveAttribute("href", /format=csv/);
    await expect(page.getByRole("link", { name: "Item summary CSV" })).toHaveAttribute("href", /format=item-summary-csv/);
    await expect(page.getByRole("link", { name: "Print blockers" })).toHaveAttribute("href", /format=html/);
    await expect(page.getByTestId("menu-publish-gate-status")).toContainText("Guest menu is blocked");
    await expect(page.getByTestId("final-publish-checklist")).toContainText("Final publication checklist");
    await expect(page.getByTestId("final-publish-checklist")).toContainText("Structured blockers");
    await expect(page.getByRole("heading", { name: "Locked menu versions" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Lock menu version" })).toBeDisabled();
    await expect(page.getByText("No locked versions yet.")).toBeVisible();
    await expect(page.getByTestId("publication-drift-summary")).toContainText("QR print readiness");
    await expect(page.getByTestId("publication-drift-summary")).toContainText("No locked menu version exists yet");
    const blockerItemSummaryResponse = await page.request.get(
      "/api/admin/menu-review/publish-gate?restaurantSlug=au-gascon&format=item-summary-csv"
    );
    expect(blockerItemSummaryResponse.ok()).toBe(true);
    const blockerItemSummaryCsv = await blockerItemSummaryResponse.text();
    expect(blockerItemSummaryCsv).toContain("category,item fr,sku,blocker count,blocker codes,messages,menu item id");
    expect(blockerItemSummaryCsv).toContain("review_missing");
    await expect(page.getByRole("heading", { name: "Blocking issues" })).toBeVisible();
    await expect(page.getByText("review_missing").first()).toBeVisible();
    await page.getByRole("button", { name: /review_missing: \d+/ }).click();
    await expect(page).toHaveURL(/blockerCode=review_missing/);
    await expect(page.getByText(/Filtered by review_missing/)).toBeVisible();
    await expect(page.getByTestId("blocked-item-summary")).toContainText("Blocked item summary");
    await expect(page.getByTestId("blocked-item-row").first()).toContainText("review_missing");
    await expect(page.getByRole("link", { name: "Edit item" }).first()).toHaveAttribute(
      "href",
      /\/fr\/admin\/menu-items\/.*blockerCode=review_missing.*returnTo=.*blockerCode%3Dreview_missing/
    );
    await expect(page.getByRole("link", { name: "Review item" }).first()).toHaveAttribute(
      "href",
      /\/fr\/admin\/menu-review\?.*focusItemId=.*returnTo=.*blockerCode%3Dreview_missing/
    );
    await page.getByRole("link", { name: "Review item" }).first().click();
    await expect(page.getByTestId("focused-review-item")).toContainText("Focused on one menu item");
    await expect(page.getByRole("link", { name: "Back to publish gate" })).toHaveAttribute("href", /blockerCode=review_missing/);
    await expect(page.getByTestId("review-row")).toHaveCount(1);
    await page.getByRole("link", { name: "Back to publish gate" }).click();
    await page.getByRole("link", { name: "Edit item" }).first().click();
    await expect(page.getByRole("link", { name: "Back to publish gate" })).toHaveAttribute("href", /blockerCode=review_missing/);
    await expect(page.getByTestId("blocker-guidance")).toContainText("review_missing");
    await expect(page.getByTestId("blocker-guidance")).toContainText("Save a restaurant compliance review");
    await page.getByRole("link", { name: "Open focused review row" }).click();
    await expect(page.getByTestId("focused-review-item")).toContainText("Focused on one menu item");
    await expect(page.getByTestId("review-row")).toHaveCount(1);
    await page.screenshot({ path: "test-results/au-gascon-admin-review.png", fullPage: true });
  });
});
