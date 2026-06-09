import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3100";
const demoPassword = process.env.E2E_PASSWORD ?? "demo-password-replace-before-use";
const outputDir = process.env.UI_MOTION_SCREENSHOT_DIR ?? "artifacts/ui-motion/screenshots/2026-06-05";

async function loginByApi(context: BrowserContext, email: string) {
  const response = await context.request.post(`${baseUrl}/api/auth/login`, {
    data: { email, password: demoPassword }
  });
  if (!response.ok()) throw new Error(`Login failed for ${email}: ${response.status()}`);
  const setCookie = response.headers()["set-cookie"];
  const match = /smart_menu_session=([^;]+)/.exec(setCookie ?? "");
  if (!match?.[1]) throw new Error(`Login did not return a session cookie for ${email}`);
  await context.addCookies([
    {
      name: "smart_menu_session",
      value: decodeURIComponent(match[1]),
      url: baseUrl,
      httpOnly: true,
      sameSite: "Lax"
    }
  ]);
}

async function screenshot(page: Page, name: string) {
  await page.screenshot({ path: join(outputDir, name), fullPage: true });
}

async function waitForMotionSettle(page: Page) {
  await page.waitForTimeout(300);
}

function firstEnabledMenuButton(page: Page, className: "primary-button" | "secondary-button") {
  return page.locator(`.menu-card .${className}:not([disabled])`).first();
}

async function runNormalFlow(context: BrowserContext) {
  const page = await context.newPage();
  await page.goto(`${baseUrl}/fr/r/demo-bistro/t/T01`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /Demo Bistro/i }).waitFor();
  await waitForMotionSettle(page);
  await screenshot(page, "guest-menu-normal.png");

  await firstEnabledMenuButton(page, "secondary-button").click();
  await page.locator(".detail-sheet").waitFor();
  await waitForMotionSettle(page);
  await screenshot(page, "guest-detail-sheet-normal.png");
  await page.locator(".detail-sheet .secondary-button").first().click();

  await firstEnabledMenuButton(page, "primary-button").click();
  await page.locator(".cart-toggle").click();
  await page.locator(".cart-panel").waitFor();
  await waitForMotionSettle(page);
  await screenshot(page, "guest-cart-drawer-normal.png");
  await page.getByRole("button", { name: /Envoyer la commande/i }).click();
  await page.waitForURL(/\/fr\/order\//);
  await page.locator(".timeline").waitFor();
  await waitForMotionSettle(page);
  await screenshot(page, "order-status-normal.png");
  const orderCode = page.url().split("/").pop();
  if (!orderCode) throw new Error("Order code was not present in order status URL.");

  await loginByApi(context, "waiter@example.invalid");
  await page.goto(`${baseUrl}/fr/staff/orders?restaurantSlug=demo-bistro`, { waitUntil: "networkidle" });
  await page.locator(".ops-toolbar button.secondary-button").first().waitFor();
  await waitForMotionSettle(page);
  await screenshot(page, "staff-board-normal.png");
  const staffCard = page.locator("article.ops-card").filter({ hasText: orderCode });
  await staffCard.getByRole("button", { name: /Accept/i }).click();

  await loginByApi(context, "kitchen@example.invalid");
  await page.goto(`${baseUrl}/fr/kitchen?restaurantSlug=demo-bistro`, { waitUntil: "networkidle" });
  await page.locator('.ops-toolbar input[type="search"]').waitFor();
  await waitForMotionSettle(page);
  await screenshot(page, "kitchen-board-normal.png");

  await loginByApi(context, "owner@example.invalid");
  await page.goto(`${baseUrl}/fr/admin/menu-review/publish-gate?restaurantSlug=demo-bistro`, { waitUntil: "networkidle" });
  await page.getByTestId("menu-publish-gate-status").waitFor();
  await waitForMotionSettle(page);
  await screenshot(page, "admin-publish-gate-normal.png");
}

async function runReducedMotionFlow(context: BrowserContext) {
  const page = await context.newPage();
  await page.goto(`${baseUrl}/fr/r/demo-bistro/t/T02`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /Demo Bistro/i }).waitFor();
  await firstEnabledMenuButton(page, "primary-button").click();
  await page.locator(".cart-toggle").click();
  await page.locator(".cart-panel").waitFor();
  await waitForMotionSettle(page);
  await screenshot(page, "guest-cart-drawer-reduced-motion.png");
}

async function main() {
  mkdirSync(outputDir, { recursive: true });
  const browser = await chromium.launch();
  try {
    const normalContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await runNormalFlow(normalContext);
    await normalContext.close();

    const reducedContext = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
    await runReducedMotionFlow(reducedContext);
    await reducedContext.close();
  } finally {
    await browser.close();
  }
  console.log(`UI motion screenshots written to ${outputDir}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown UI motion screenshot error";
  console.error(`ui motion screenshots failed: ${message}`);
  process.exitCode = 1;
});
