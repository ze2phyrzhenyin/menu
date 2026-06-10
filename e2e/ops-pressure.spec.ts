import { expect, test } from "@playwright/test";

const demoPassword = process.env.E2E_PASSWORD ?? "demo-password-replace-before-use";
const e2eBaseUrl = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${process.env.E2E_PORT ?? 3100}`;

type PublicMenuItem = {
  id: string;
  isSoldOut: boolean;
  modifiers: Array<{
    isRequired: boolean;
    minChoices: number;
    options: Array<{ id: string; isActive: boolean; sortOrder: number }>;
  }>;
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

function defaultModifierIds(item: PublicMenuItem) {
  return item.modifiers.flatMap((modifier) => {
    if (!modifier.isRequired || modifier.minChoices <= 0) return [];
    return modifier.options
      .filter((option) => option.isActive)
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .slice(0, modifier.minChoices)
      .map((option) => option.id);
  });
}

async function createGuestOrder(
  page: import("@playwright/test").Page,
  input: {
    tableCode: string;
    item: PublicMenuItem;
    clientRequestId: string;
    quantity: number;
  }
) {
  const sessionResponse = await page.request.post("/api/public/table-sessions", {
    data: { restaurantSlug: "au-gascon", tableCode: input.tableCode }
  });
  expect(sessionResponse.ok()).toBe(true);
  const sessionPayload = (await sessionResponse.json()) as { data: { sessionToken: string } };
  const orderResponse = await page.request.post("/api/public/orders", {
    data: {
      restaurantSlug: "au-gascon",
      tableCode: input.tableCode,
      sessionToken: sessionPayload.data.sessionToken,
      clientRequestId: input.clientRequestId,
      locale: "fr",
      items: [
        {
          menuItemId: input.item.id,
          quantity: input.quantity,
          modifiers: defaultModifierIds(input.item)
        }
      ]
    }
  });
  expect(orderResponse.ok()).toBe(true);
  const payload = (await orderResponse.json()) as { data: { orderCode: string } };
  return payload.data.orderCode;
}

test.describe.serial("staff and kitchen pressure queue", () => {
  test("keeps dense multi-table queues searchable and actionable", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1366, height: 920 });

    const menuResponse = await page.request.get("/api/public/restaurants/au-gascon/menu?locale=fr");
    expect(menuResponse.ok()).toBe(true);
    const menuPayload = (await menuResponse.json()) as { data: { categories: Array<{ items: PublicMenuItem[] }> } };
    const orderableItems = menuPayload.data.categories
      .flatMap((category) => category.items)
      .filter((item) => !item.isSoldOut);
    expect(orderableItems.length).toBeGreaterThanOrEqual(3);

    const tables = ["T01", "T02", "TER01"];
    const suffix = Date.now().toString(36);
    const orderCodes: string[] = [];
    for (let index = 0; index < 9; index += 1) {
      orderCodes.push(
        await createGuestOrder(page, {
          tableCode: tables[index % tables.length],
          item: orderableItems[index % orderableItems.length],
          clientRequestId: `ops-pressure-${suffix}-${index}`,
          quantity: index % 2 === 0 ? 1 : 2
        })
      );
    }

    await loginByApi(page, "au-waiter@example.invalid");
    const submittedResponse = await page.request.get("/api/staff/orders?restaurantSlug=au-gascon&status=SUBMITTED");
    expect(submittedResponse.ok()).toBe(true);
    const submittedPayload = (await submittedResponse.json()) as { data: { orders: Array<{ id: string; orderCode: string; status: string }> } };
    const createdSubmitted = submittedPayload.data.orders.filter((order) => orderCodes.includes(order.orderCode));
    expect(createdSubmitted).toHaveLength(orderCodes.length);

    for (const order of createdSubmitted.slice(0, 6)) {
      const acceptResponse = await page.request.patch(`/api/staff/orders/${order.id}/accept`, { data: {} });
      expect(acceptResponse.ok()).toBe(true);
    }

    await loginByApi(page, "au-kitchen@example.invalid");
    const kitchenQueueResponse = await page.request.get("/api/staff/orders?restaurantSlug=au-gascon&view=kitchen");
    expect(kitchenQueueResponse.ok()).toBe(true);
    const kitchenQueuePayload = (await kitchenQueueResponse.json()) as { data: { orders: Array<{ id: string; orderCode: string; status: string }> } };
    const createdKitchenOrders = kitchenQueuePayload.data.orders.filter((order) => orderCodes.includes(order.orderCode));
    expect(createdKitchenOrders).toHaveLength(6);

    for (const order of createdKitchenOrders.slice(0, 3)) {
      const preparingResponse = await page.request.patch(`/api/staff/orders/${order.id}/status`, {
        data: { status: "PREPARING" }
      });
      expect(preparingResponse.ok()).toBe(true);
    }

    await loginByApi(page, "au-waiter@example.invalid");
    await page.goto("/fr/staff/orders", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Orders and table sessions" })).toBeVisible();
    await expect(page.getByText(orderCodes[0])).toBeVisible();
    await page.getByLabel("Search table or order").fill(orderCodes[0]);
    await expect(page.getByText(orderCodes[0])).toBeVisible();
    await page.getByLabel("Search table or order").fill("");
    await page.screenshot({ path: "test-results/ops-pressure-staff.png", fullPage: true });

    await loginByApi(page, "au-kitchen@example.invalid");
    await page.goto("/fr/kitchen", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Kitchen board" })).toBeVisible();
    await expect(page.getByText(orderCodes[0])).toBeVisible();
    await page.getByLabel("Kitchen sort").selectOption("table");
    await page.getByLabel("Search table or order").fill("Table");
    await expect(page.locator("article.ops-card").filter({ hasText: /Table|Terrasse/ }).first()).toBeVisible();
    await page.screenshot({ path: "test-results/ops-pressure-kitchen.png", fullPage: true });
  });
});
