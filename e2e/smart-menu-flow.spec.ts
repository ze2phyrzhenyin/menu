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

async function confirmDemoMenuAndLockPublication(page: import("@playwright/test").Page) {
  const menuItemsResponse = await page.request.get("/api/admin/menu-items?restaurantSlug=demo-bistro");
  expect(menuItemsResponse.ok()).toBe(true);
  const menuItemsPayload = (await menuItemsResponse.json()) as { data: { items: Array<{ id: string; isActive: boolean }> } };
  for (const item of menuItemsPayload.data.items.filter((candidate) => candidate.isActive)) {
    const reviewResponse = await page.request.patch(`/api/admin/menu-items/${item.id}/compliance-review`, {
      data: {
        allergenStatus: "CONFIRMED",
        dietaryTagStatus: "CONFIRMED",
        tvaStatus: "CONFIRMED",
        notes: "E2E restaurant confirmation before locking QR print version."
      }
    });
    expect(reviewResponse.ok()).toBe(true);
  }

  const gateResponse = await page.request.get("/api/admin/menu-review/publish-gate?restaurantSlug=demo-bistro");
  expect(gateResponse.ok()).toBe(true);
  const gatePayload = (await gateResponse.json()) as { data: { publishable: boolean; issues: unknown[] } };
  expect(gatePayload.data.publishable).toBe(true);
  expect(gatePayload.data.issues).toHaveLength(0);

  const publicationResponse = await page.request.post("/api/admin/menu-review/publications?restaurantSlug=demo-bistro", {
    data: { notes: "E2E locked menu before QR printing." }
  });
  expect(publicationResponse.ok()).toBe(true);
  const publicationPayload = (await publicationResponse.json()) as { data: { publication: { version: number; checksum: string } } };
  expect(publicationPayload.data.publication.version).toBe(1);
  expect(publicationPayload.data.publication.checksum).toMatch(/^[a-f0-9]{64}$/);
}

test.describe.serial("smart menu mobile browser flow", () => {
  test("guest submits order, staff accepts, kitchen marks ready, admin edits operations", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/fr/r/demo-bistro/t/T01");
    await expect(page.getByRole("heading", { name: /Demo Bistro/i })).toBeVisible();
    await expect(page.getByText(/Table 1/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Disponibles" })).toBeVisible();
    await page.getByRole("button", { name: "Disponibles" }).click();
    await expect(page.getByRole("button", { name: "Tout" })).toBeVisible();
    await page.getByRole("button", { name: "Tout" }).click();

    await page.getByRole("button", { name: "Assistant de commande" }).click();
    await page
      .locator("textarea.assistant-text")
      .fill("Nous sommes deux, budget 45 EUR, sans porc, pas trop epice, plats signature.");
    const recommendationResponse = page.waitForResponse(
      (response) => response.url().includes("/api/public/recommendations") && response.request().method() === "POST"
    );
    await page.getByRole("button", { name: "Proposer" }).click();
    expect((await recommendationResponse).ok()).toBe(true);
    await expect(page.getByRole("button", { name: "Ajouter cette formule" }).first()).toBeVisible();
    await page.getByRole("button", { name: "Ajouter cette formule" }).first().click();
    await expect(page.getByRole("button", { name: /Panier \([1-9]\d*\)/ })).toBeVisible();
    await page.getByRole("button", { name: /Panier \([1-9]\d*\)/ }).click();
    await page.getByRole("button", { name: "Envoyer la commande" }).click();
    await page.waitForURL(/\/fr\/order\//);
    const orderCode = page.url().split("/").pop();
    expect(orderCode).toMatch(/^ORD-/);
    await expect(page.getByText(new RegExp(`Order ${orderCode}`))).toBeVisible();
    await expect(page.getByText(/Le paiement se fait sur place/i)).toBeVisible();

    await page.goto("/fr/staff/login");
    await expect(page.getByRole("heading", { name: "Staff login" })).toBeVisible();
    await loginByApi(page, "waiter@example.invalid");
    await page.goto("/fr/staff/orders");
    await expect(page.getByRole("button", { name: "Refresh" })).toBeVisible();
    await expect(page.getByLabel("Alert sound")).toBeVisible();
    await expect(page.getByText(/Last refresh|Not refreshed yet/)).toBeVisible();
    const staffCard = page.locator("article.ops-card").filter({ hasText: orderCode as string });
    await expect(staffCard).toBeVisible();
    await staffCard.getByRole("button", { name: "Accept" }).click();
    await expect(staffCard).toBeVisible();

    await page.goto("/fr/kitchen/login");
    await expect(page.getByRole("heading", { name: "Kitchen login" })).toBeVisible();
    await loginByApi(page, "kitchen@example.invalid");
    await page.goto("/fr/kitchen");
    await expect(page.getByLabel("Search table or order")).toBeVisible();
    await expect(page.getByLabel("Kitchen sort")).toBeVisible();
    await expect(page.getByRole("button", { name: "Refresh" })).toBeVisible();
    const kitchenCard = page.locator("article.ops-card").filter({ hasText: orderCode as string });
    await expect(kitchenCard).toBeVisible();
    await kitchenCard.getByRole("button", { name: "Start" }).click();
    await expect(kitchenCard.getByRole("button", { name: "Ready" })).toBeEnabled();
    await kitchenCard.getByRole("button", { name: "Ready" }).click();
    await expect(kitchenCard).toBeVisible();

    await page.goto(`/fr/order/${orderCode}`);
    await expect(page.getByRole("heading", { name: /Ready|Prêt|Prete|READY/i })).toBeVisible();

    await page.goto("/fr/admin/login");
    await expect(page.getByRole("heading", { name: "Admin login" })).toBeVisible();
    await loginByApi(page, "owner@example.invalid");
    const suffix = Date.now().toString(36);
    await page.goto("/fr/admin/categories", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Create category" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Entrees" })).toBeVisible();
    await page.getByTestId("category-name-fr").fill(`E2E Cat ${suffix}`);
    await page.getByTestId("category-name-en").fill(`E2E Category ${suffix}`);
    await page.getByTestId("category-name-zh").fill(`E2E Category ZH ${suffix}`);
    await page.getByTestId("category-sort-order").fill("50");
    const categoryCreateResponse = page.waitForResponse(
      (response) => response.url().includes("/api/admin/categories") && response.request().method() === "POST"
    );
    await page.getByTestId("category-create-submit").click();
    expect((await categoryCreateResponse).ok()).toBe(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: `E2E Cat ${suffix}` })).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept(`E2E Cat Renamed ${suffix}`));
    await page.locator("article.ops-card").filter({ hasText: `E2E Cat ${suffix}` }).getByRole("button", { name: "Rename" }).click();
    await expect(page.getByRole("heading", { name: `E2E Cat Renamed ${suffix}` })).toBeVisible();

    await page.goto("/fr/admin/tables", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("admin-table-session-center")).toContainText("Open table sessions");
    await expect(page.getByTestId("admin-table-session-center")).toContainText("Table 1");
    await expect(page.getByRole("heading", { name: "Create table" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Table 1" })).toBeVisible();
    await page.getByTestId("table-code").fill(`E2E-${suffix}`.toUpperCase());
    await page.getByTestId("table-label").fill(`E2E Table ${suffix}`);
    await page.getByTestId("table-zone").fill("E2E");
    await page.getByTestId("table-seats").fill("2");
    const tableCreateResponse = page.waitForResponse(
      (response) => response.url().includes("/api/admin/tables") && response.request().method() === "POST"
    );
    await page.getByTestId("table-create-submit").click();
    expect((await tableCreateResponse).ok()).toBe(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: `E2E Table ${suffix}` })).toBeVisible();
    const tableCard = page.locator("article.ops-card").filter({ hasText: `E2E Table ${suffix}` });
    await tableCard.getByRole("button", { name: "Disable" }).click({ force: true });
    await expect(tableCard.getByText("Inactive")).toBeVisible();

    await page.goto("/fr/admin/qrcodes", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("qr-print-button")).toBeVisible();
    await expect(page.getByTestId("qr-print-button")).toBeDisabled();
    await expect(page.getByTestId("qr-print-section")).toContainText("QR code print sheet");
    await expect(page.getByTestId("qr-publication-readiness")).toContainText("No locked menu version exists yet");
    await expect(page.getByTestId("qr-print-card").first()).toContainText("Scan to order at this table.");
    await expect(page.getByTestId("qr-print-card").first()).toContainText("Menu version: not locked for printing");
    await confirmDemoMenuAndLockPublication(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("qr-publication-readiness")).toContainText("Ready to print with locked menu v1");
    await expect(page.getByTestId("qr-print-button")).toBeEnabled();
    await expect(page.getByTestId("qr-print-card").first()).toContainText("Menu version: v1");
    const qrDownload = page.getByRole("link", { name: "Download SVG" }).first();
    await expect(qrDownload).toBeVisible();
    await expect(qrDownload).toHaveAttribute("download", /\.svg$/);
    await expect(page.getByRole("button", { name: "Copy URL" }).first()).toBeVisible();

    await page.goto("/fr/admin/users", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Create staff user" })).toBeVisible();
    await expect(page.getByText("owner@example.invalid")).toBeAttached();
    await page.getByTestId("user-email").fill(`e2e-${suffix}@example.invalid`);
    await page.getByTestId("user-name").fill(`E2E User ${suffix}`);
    await page.getByTestId("user-role").selectOption("WAITER");
    await page.getByTestId("user-initial-password").fill("ChangeMe12345!");
    const userCreateResponse = page.waitForResponse(
      (response) => response.url().includes("/api/admin/users") && response.request().method() === "POST"
    );
    await page.getByTestId("user-create-submit").click();
    expect((await userCreateResponse).ok()).toBe(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    const createdUser = page.getByRole("heading", { name: `E2E User ${suffix}` });
    await createdUser.scrollIntoViewIfNeeded();
    await expect(createdUser).toBeVisible();
    const sessionPanel = page.locator("article.ops-card").filter({ has: page.getByRole("heading", { name: "Session management" }) });
    await expect(sessionPanel.getByText(/Trust untrusted|Risk medium/).first()).toBeVisible();
    const trustResponse = page.waitForResponse(
      (response) => response.url().includes("/api/auth/sessions") && response.request().method() === "PATCH"
    );
    await sessionPanel.getByRole("button", { name: "Trust" }).first().click({ force: true });
    expect((await trustResponse).ok()).toBe(true);
    await expect(sessionPanel.getByText(/Trust trusted.*Risk low/).first()).toBeVisible();
    await page.screenshot({ path: "test-results/admin-session-trust.png", fullPage: true });
    const userCard = page.locator("article.ops-card").filter({ hasText: `E2E User ${suffix}` });
    await userCard.getByRole("button", { name: "Disable" }).click({ force: true });
    await expect(userCard.getByText("Inactive")).toBeVisible();
    await page.screenshot({ path: "test-results/admin-users-editing.png", fullPage: true });

    await page.goto("/fr/admin/menu-items", { waitUntil: "domcontentloaded" });
    const editHref = await page.getByRole("link", { name: "Edit" }).first().getAttribute("href");
    expect(editHref).toBeTruthy();
    await page.goto(editHref as string, { waitUntil: "domcontentloaded" });
    await page.getByTestId("menu-edit-price").fill("13.70");
    await page.getByTestId("menu-edit-image-url").fill("https://example.invalid/menu-item.jpg");
    await page.getByTestId("menu-edit-name-fr").fill(`Plat E2E ${suffix}`);
    await page.locator('[data-testid^="menu-edit-allergen-"]').first().check();
    await page.locator('[data-testid^="menu-edit-tag-"]').first().check();
    const menuEditResponse = page.waitForResponse(
      (response) => response.url().includes("/api/admin/menu-items/") && response.request().method() === "PATCH"
    );
    await page.getByTestId("menu-edit-save").click({ force: true });
    expect((await menuEditResponse).ok()).toBe(true);
    await expect(page.getByText("Menu item saved.")).toBeVisible();
    await page.screenshot({ path: "test-results/admin-menu-item-editing.png", fullPage: true });

    await page.goto("/fr/admin/audit", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
    await expect(page.getByText("menu_item.update")).toBeVisible();
    const auditDetails = page.locator("details.audit-details").first();
    await auditDetails.locator("summary").click({ force: true });
    await expect(auditDetails.getByText(/Before:/)).toBeVisible();
    await expect(auditDetails.getByText(/After:/)).toBeVisible();
    await page.screenshot({ path: "test-results/admin-audit-details.png", fullPage: true });

    const menuResponse = await page.request.get("/api/public/restaurants/demo-bistro/menu?locale=fr");
    expect(menuResponse.ok()).toBe(true);
    const menuPayload = (await menuResponse.json()) as {
      data: { categories: Array<{ items: Array<{ id: string; isSoldOut: boolean }> }> };
    };
    const soldOutItem = menuPayload.data.categories.flatMap((category) => category.items).find((item) => item.isSoldOut);
    const availableItem = menuPayload.data.categories.flatMap((category) => category.items).find((item) => !item.isSoldOut);
    expect(soldOutItem?.id).toBeTruthy();
    expect(availableItem?.id).toBeTruthy();
    const soldOutSession = await page.request.post("/api/public/table-sessions", {
      data: { restaurantSlug: "demo-bistro", tableCode: "T02" }
    });
    const soldOutSessionPayload = (await soldOutSession.json()) as { data: { sessionToken: string } };
    const soldOutOrder = await page.request.post("/api/public/orders", {
      data: {
        restaurantSlug: "demo-bistro",
        tableCode: "T02",
        sessionToken: soldOutSessionPayload.data.sessionToken,
        locale: "fr",
        items: [{ menuItemId: soldOutItem!.id, quantity: 1, modifiers: [] }]
      }
    });
    expect(soldOutOrder.status()).toBe(409);

    const closedSession = await page.request.post("/api/public/table-sessions", {
      data: { restaurantSlug: "demo-bistro", tableCode: "T02" }
    });
    const closedSessionPayload = (await closedSession.json()) as { data: { id: string; sessionToken: string } };
    const closeSessionResponse = await page.request.post(`/api/staff/table-sessions/${closedSessionPayload.data.id}/close`, {
      data: {}
    });
    expect(closeSessionResponse.ok()).toBe(true);
    const closedOrder = await page.request.post("/api/public/orders", {
      data: {
        restaurantSlug: "demo-bistro",
        tableCode: "T02",
        sessionToken: closedSessionPayload.data.sessionToken,
        locale: "fr",
        items: [{ menuItemId: availableItem!.id, quantity: 1, modifiers: [] }]
      }
    });
    expect(closedOrder.status()).toBe(409);

    const exceptionSession = await page.request.post("/api/public/table-sessions", {
      data: { restaurantSlug: "demo-bistro", tableCode: "T01" }
    });
    expect(exceptionSession.ok()).toBe(true);
    const exceptionSessionPayload = (await exceptionSession.json()) as { data: { sessionToken: string } };
    const exceptionOrderResponse = await page.request.post("/api/public/orders", {
      data: {
        restaurantSlug: "demo-bistro",
        tableCode: "T01",
        sessionToken: exceptionSessionPayload.data.sessionToken,
        clientRequestId: `reject-${suffix}`,
        locale: "fr",
        items: [{ menuItemId: availableItem!.id, quantity: 1, modifiers: [] }]
      }
    });
    expect(exceptionOrderResponse.ok()).toBe(true);
    const exceptionOrderPayload = (await exceptionOrderResponse.json()) as { data: { orderCode: string } };
    await loginByApi(page, "waiter@example.invalid");
    const staffOrdersResponse = await page.request.get("/api/staff/orders?restaurantSlug=demo-bistro&status=SUBMITTED");
    expect(staffOrdersResponse.ok()).toBe(true);
    const staffOrdersPayload = (await staffOrdersResponse.json()) as {
      data: { orders: Array<{ id: string; orderCode: string }> };
    };
    const exceptionStaffOrder = staffOrdersPayload.data.orders.find((order) => order.orderCode === exceptionOrderPayload.data.orderCode);
    expect(exceptionStaffOrder?.id).toBeTruthy();
    const rejectionReason = "E2E restaurant reason: item cannot be prepared right now.";
    const rejectResponse = await page.request.patch(`/api/staff/orders/${exceptionStaffOrder!.id}/reject`, {
      data: { reason: rejectionReason }
    });
    expect(rejectResponse.ok()).toBe(true);
    const publicRejectedResponse = await page.request.get(`/api/public/orders/${exceptionOrderPayload.data.orderCode}`);
    expect(publicRejectedResponse.ok()).toBe(true);
    const publicRejectedPayload = (await publicRejectedResponse.json()) as { data: { status: string; statusReason: string | null; statusLogs?: unknown } };
    expect(publicRejectedPayload.data).toMatchObject({ status: "REJECTED", statusReason: rejectionReason });
    expect(publicRejectedPayload.data.statusLogs).toBeUndefined();
  });
});
