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

test.describe.serial("Au Gascon real menu browser smoke", () => {
  test("guest can browse imported menu, submit order, and see staff/kitchen status updates", async ({ page }) => {
    test.setTimeout(120_000);

    const menuResponse = await page.request.get("/api/public/restaurants/au-gascon/menu?locale=fr");
    expect(menuResponse.ok()).toBe(true);
    const menuPayload = (await menuResponse.json()) as {
      data: {
        categories: Array<{ name: string; items: Array<{ name: string; isSoldOut: boolean }> }>;
        recommendedItems: Array<{ name: string }>;
      };
    };
    const categories = menuPayload.data.categories;
    const itemNames = categories.flatMap((category) => category.items.map((item) => item.name));
    expect(categories).toHaveLength(15);
    expect(itemNames.length).toBeGreaterThanOrEqual(181);
    expect(categories.map((category) => category.name)).toContain("Accompagnements");
    expect(categories.map((category) => category.name)).toContain("Sauces maison");
    expect(itemNames).toContain("Café gourmand");
    expect(itemNames).toContain("Thé gourmand");

    await page.goto("/fr/r/au-gascon/t/T01");
    await expect(page.getByRole("heading", { name: /Au Gascon/i })).toBeVisible();
    await expect(page.getByText(/Table 1/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Menus", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Accompagnements", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Accompagnements" }).click();
    await expect(page.getByRole("heading", { name: "Accompagnements", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Sauces maison" }).click();
    await expect(page.getByRole("heading", { name: "Sauces maison", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Desserts" }).click();
    await expect(page.getByRole("heading", { name: "Café gourmand", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Menus" }).click();
    await expect(page.getByRole("button", { name: /Paiement en ligne|Payer en ligne|Pay online/i })).toHaveCount(0);
    await page.getByRole("searchbox", { name: "Rechercher un plat" }).fill("Café gourmand");
    await expect(page.getByRole("heading", { name: "Café gourmand", exact: true })).toBeVisible();
    await page.getByRole("searchbox", { name: "Rechercher un plat" }).fill("");
    await page.getByRole("button", { name: "Menus" }).click();
    await page.screenshot({ path: "test-results/au-gascon-menu.png", fullPage: true });

    const menuMarciacCard = page.locator("article.menu-card").filter({ has: page.getByRole("heading", { name: "Menu Marciac" }) }).first();
    await menuMarciacCard.getByRole("button", { name: /Salade de gésiers/ }).click();
    await menuMarciacCard.getByRole("button", { name: /Confit de canard à l’orange/ }).click();
    await menuMarciacCard.getByRole("button", { name: /Coupe de glaces ou sorbets/ }).click();
    await expect(menuMarciacCard.getByTestId("combo-choice-summary")).toContainText("Entrée au choix: Salade de gésiers");
    await expect(menuMarciacCard.getByTestId("combo-choice-summary")).toContainText("Plat au choix: Confit de canard à l’orange");
    await expect(menuMarciacCard.getByTestId("combo-choice-summary")).toContainText("Dessert au choix: Coupe de glaces ou sorbets");
    await menuMarciacCard.getByRole("button", { name: "Ajouter" }).click();
    await expect(page.getByRole("button", { name: /Panier \(1\)/ })).toBeVisible();
    await page.getByRole("button", { name: /Panier \(1\)/ }).click();
    await expect(page.locator(".cart-panel").getByText(/Le paiement se fait sur place/i)).toBeVisible();
    await expect(page.locator(".cart-panel")).toContainText("Entrée au choix: Salade de gésiers");
    await expect(page.locator(".cart-panel")).toContainText("Plat au choix: Confit de canard à l’orange maison");
    await expect(page.locator(".cart-panel")).toContainText("Dessert au choix: Coupe de glaces ou sorbets");
    await page.getByRole("button", { name: "Envoyer la commande" }).click();
    await page.waitForURL(/\/fr\/order\//);
    const orderCode = page.url().split("/").pop();
    expect(orderCode).toMatch(/^ORD-/);
    await expect(page.getByText(new RegExp(`Order ${orderCode}`))).toBeVisible();
    await expect(page.getByText(/Le paiement se fait sur place/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Paiement en ligne|Payer en ligne|Pay online/i })).toHaveCount(0);
    await expect(page.getByText("Entrée au choix: Salade de gésiers")).toBeVisible();

    await page.goto("/fr/staff/login");
    await loginByApi(page, "au-waiter@example.invalid");
    await page.goto("/fr/staff/orders");
    const staffCard = page.locator("article.ops-card").filter({ hasText: orderCode as string });
    await expect(staffCard).toBeVisible();
    await expect(staffCard).toContainText("Plat au choix: Confit de canard à l’orange maison");
    await staffCard.getByRole("button", { name: "Accept" }).click();
    await expect(staffCard).toBeVisible();

    await page.goto("/fr/kitchen/login");
    await loginByApi(page, "au-kitchen@example.invalid");
    await page.goto("/fr/kitchen");
    const kitchenCard = page.locator("article.ops-card").filter({ hasText: orderCode as string });
    await expect(kitchenCard).toBeVisible();
    await expect(kitchenCard).toContainText("Dessert au choix: Coupe de glaces ou sorbets");
    await kitchenCard.getByRole("button", { name: "Start" }).click();
    await expect(kitchenCard.getByRole("button", { name: "Ready" })).toBeEnabled();
    await kitchenCard.getByRole("button", { name: "Ready" }).click();

    await page.goto(`/fr/order/${orderCode}`);
    await expect(page.getByRole("heading", { name: /Ready|Prêt|Prete|READY/i })).toBeVisible();
    await page.screenshot({ path: "test-results/au-gascon-order-status.png", fullPage: true });
  });
});
