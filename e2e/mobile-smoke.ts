const baseUrl = process.env.E2E_BASE_URL;

const mobileHeaders = {
  "content-type": "application/json",
  "user-agent":
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
};

type ApiPayload<T> = { data: T } | { error: { code: string; message: string } };

async function request<T>(path: string, init?: RequestInit) {
  if (!baseUrl) throw new Error("E2E_BASE_URL is not set");
  const response = await fetch(new URL(path, baseUrl), {
    ...init,
    headers: {
      ...mobileHeaders,
      ...(init?.headers ?? {})
    }
  });
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    if (!response.ok) throw new Error(`${path} returned ${response.status}`);
    return undefined as T;
  }
  const payload = (await response.json()) as ApiPayload<T>;
  if (!response.ok || "error" in payload) {
    throw new Error("error" in payload ? `${path}: ${payload.error.code} ${payload.error.message}` : `${path}: ${response.status}`);
  }
  return payload.data;
}

async function rawRequest(path: string, init?: RequestInit) {
  if (!baseUrl) throw new Error("E2E_BASE_URL is not set");
  return fetch(new URL(path, baseUrl), {
    ...init,
    headers: {
      ...mobileHeaders,
      ...(init?.headers ?? {})
    }
  });
}

async function assertPage(path: string) {
  if (!baseUrl) return;
  const response = await fetch(new URL(path, baseUrl), { headers: mobileHeaders });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
}

async function login(email: string) {
  if (!baseUrl) throw new Error("E2E_BASE_URL is not set");
  const response = await fetch(new URL("/api/auth/login", baseUrl), {
    method: "POST",
    headers: mobileHeaders,
    body: JSON.stringify({ email, password: process.env.E2E_PASSWORD ?? "demo-password-replace-before-use" })
  });
  if (!response.ok) throw new Error(`Login failed for ${email}: ${response.status}`);
  const cookie = response.headers.get("set-cookie");
  if (!cookie) throw new Error(`Login did not return a cookie for ${email}`);
  return cookie;
}

async function main() {
  if (!baseUrl) {
    console.log("E2E_BASE_URL is not set; mobile smoke test skipped.");
    return;
  }

  await assertPage("/fr/r/demo-bistro/t/T01");
  await assertPage("/fr/staff/login");
  await assertPage("/fr/kitchen/login");
  await assertPage("/fr/admin/login");

  const session = await request<{ id: string; sessionToken: string }>("/api/public/table-sessions", {
    method: "POST",
    body: JSON.stringify({ restaurantSlug: "demo-bistro", tableCode: "T01" })
  });
  const menu = await request<{
    categories: Array<{ items: Array<{ id: string; isSoldOut: boolean }> }>;
  }>("/api/public/restaurants/demo-bistro/menu?locale=fr");
  const item = menu.categories.flatMap((category) => category.items).find((candidate) => !candidate.isSoldOut);
  if (!item) throw new Error("No available menu item found for E2E submit");

  const order = await request<{ orderCode: string }>("/api/public/orders", {
    method: "POST",
    body: JSON.stringify({
      restaurantSlug: "demo-bistro",
      tableCode: "T01",
      sessionToken: session.sessionToken,
      locale: "fr",
      items: [{ menuItemId: item.id, quantity: 1, modifiers: [] }]
    })
  });

  const waiterCookie = await login("waiter@example.invalid");
  const staffOrders = await request<{
    orders: Array<{ id: string; orderCode: string; status: string }>;
  }>("/api/staff/orders?restaurantSlug=demo-bistro&status=SUBMITTED", {
    headers: { cookie: waiterCookie }
  });
  const staffOrder = staffOrders.orders.find((candidate) => candidate.orderCode === order.orderCode);
  if (!staffOrder) throw new Error("Submitted order not visible to staff");
  await request(`/api/staff/orders/${staffOrder.id}/accept`, {
    method: "PATCH",
    headers: { cookie: waiterCookie }
  });

  const kitchenCookie = await login("kitchen@example.invalid");
  await request(`/api/staff/orders/${staffOrder.id}/status`, {
    method: "PATCH",
    headers: { cookie: kitchenCookie },
    body: JSON.stringify({ status: "PREPARING" })
  });
  await request(`/api/staff/orders/${staffOrder.id}/status`, {
    method: "PATCH",
    headers: { cookie: kitchenCookie },
    body: JSON.stringify({ status: "READY" })
  });

  await request(`/api/staff/orders/${staffOrder.id}/status`, {
    method: "PATCH",
    headers: { cookie: waiterCookie },
    body: JSON.stringify({ status: "SERVED" })
  });
  await request(`/api/staff/table-sessions/${session.id}/close`, {
    method: "POST",
    headers: { cookie: waiterCookie },
    body: JSON.stringify({})
  });

  const closedSessionOrder = await rawRequest("/api/public/orders", {
    method: "POST",
    body: JSON.stringify({
      restaurantSlug: "demo-bistro",
      tableCode: "T01",
      sessionToken: session.sessionToken,
      clientRequestId: `mobile-smoke-after-close-${Date.now()}`,
      locale: "fr",
      items: [{ menuItemId: item.id, quantity: 1, modifiers: [] }]
    })
  });
  if (closedSessionOrder.status !== 409) {
    throw new Error(`Closed table session accepted another order: ${closedSessionOrder.status}`);
  }

  console.log(`Mobile smoke guest-to-served-and-closed flow passed against ${baseUrl}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
