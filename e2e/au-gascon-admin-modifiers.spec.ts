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

test.describe.serial("Au Gascon admin menu choices", () => {
  test("owner can edit set menu choices and public menu exposes the saved option", async ({ page }) => {
    test.setTimeout(120_000);

    await loginByApi(page, "au-owner@example.invalid");
    const adminMenuResponse = await page.request.get("/api/admin/menu-items?restaurantSlug=au-gascon");
    expect(adminMenuResponse.ok()).toBe(true);
    const adminMenuPayload = (await adminMenuResponse.json()) as {
      data: {
        items: Array<{
          id: string;
          translations: Array<{ locale: string; name: string }>;
          modifiers: Array<{ modifier: { options: Array<{ name: string; priceDeltaCents: number }> } }>;
        }>;
      };
    };
    const menuMarciac = adminMenuPayload.data.items.find((item) =>
      item.translations.some((translation) => translation.locale === "fr" && translation.name === "Menu Marciac")
    );
    expect(menuMarciac?.id).toBeTruthy();
    const nextOptionIndex = menuMarciac?.modifiers[0]?.modifier.options.length ?? 0;
    const optionName = `E2E entrée ${Date.now().toString(36)}`;

    await page.goto(`/fr/admin/menu-items/${menuMarciac?.id}?restaurantSlug=au-gascon`, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Menu Marciac" })).toBeVisible();
    await expect(page.getByTestId("menu-edit-choice-name-0")).toHaveValue("Entrée au choix");
    await page.locator(".modifier-editor-group").first().getByRole("button", { name: "Add option" }).click();
    await page.getByTestId("menu-edit-save").click();
    await expect(page.getByText(/option .* needs a name/i)).toBeVisible();
    await page.getByTestId(`menu-edit-choice-option-name-0-${nextOptionIndex}`).fill(optionName);
    await page.getByTestId(`menu-edit-choice-option-delta-0-${nextOptionIndex}`).fill("1.50");
    const menuEditResponse = page.waitForResponse(
      (response) => response.url().includes("/api/admin/menu-items/") && response.request().method() === "PATCH"
    );
    await page.getByTestId("menu-edit-save").click();
    expect((await menuEditResponse).ok()).toBe(true);
    await expect(page.getByText("Menu item saved.")).toBeVisible();

    const publicMenuResponse = await page.request.get("/api/public/restaurants/au-gascon/menu?locale=fr");
    expect(publicMenuResponse.ok()).toBe(true);
    const publicMenuPayload = (await publicMenuResponse.json()) as {
      data: {
        categories: Array<{
          items: Array<{
            name: string;
            priceCents: number;
            currency: string;
            modifiers: Array<{ name: string; options: Array<{ name: string; priceDeltaCents: number }> }>;
          }>;
        }>;
      };
    };
    const publicMenuMarciac = publicMenuPayload.data.categories.flatMap((category) => category.items).find((item) => item.name === "Menu Marciac");
    expect(publicMenuMarciac?.modifiers[0]?.options.map((option) => option.name)).toContain(optionName);
    expect(publicMenuMarciac?.modifiers[0]?.options.find((option) => option.name === optionName)?.priceDeltaCents).toBe(150);

    await page.goto("/fr/r/au-gascon/t/T01", { waitUntil: "domcontentloaded" });
    const guestMenuMarciac = page.locator("article.menu-card").filter({ has: page.getByRole("heading", { name: "Menu Marciac" }) }).first();
    await expect(guestMenuMarciac).toBeVisible();
    await guestMenuMarciac.getByRole("button", { name: new RegExp(optionName) }).click();
    const expectedGuestPrice = new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: publicMenuMarciac?.currency ?? "EUR"
    }).format(((publicMenuMarciac?.priceCents ?? 0) + 150) / 100);
    await expect(guestMenuMarciac).toContainText(expectedGuestPrice);

    await page.goto("/fr/admin/audit?restaurantSlug=au-gascon", { waitUntil: "domcontentloaded" });
    const auditDetails = page.locator("details.audit-details").first();
    await auditDetails.locator("summary").click();
    await expect(auditDetails).toContainText("Entrée au choix");
    await expect(auditDetails).toContainText(optionName);
    await expect(auditDetails).toContainText("priceDeltaCents");
    await expect(auditDetails).toContainText("150");
    await page.screenshot({ path: "test-results/au-gascon-admin-menu-choices.png", fullPage: true });
  });
});
