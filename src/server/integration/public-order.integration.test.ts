import { execFileSync, spawnSync } from "node:child_process";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient, UserRole } from "@prisma/client";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeIfDatabase = testDatabaseUrl ? describe : describe.skip;

let prisma: PrismaClient;
let modules: Awaited<ReturnType<typeof loadModules>>;

const syntheticAuGasconDecisionFile = "docs/product/AU_GASCON_PILOT_DECISION_INPUT.synthetic-test.csv";
const placeholderAuGasconDecisionFile = "docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv";

async function loadModules() {
  const { PrismaClient: PrismaClientCtor, UserRole: UserRoleEnum } = await import("@prisma/client");
  const { hashPassword } = await import("@/server/auth/password");
  const { POST: login } = await import("@/app/api/auth/login/route");
  const { GET: listAuthSessions, DELETE: revokeAuthSession, PATCH: trustAuthSession } = await import("@/app/api/auth/sessions/route");
  const { GET: listAdminUsers } = await import("@/app/api/admin/users/route");
  const { GET: listAuditLogs } = await import("@/app/api/admin/audit-logs/route");
  const { PATCH: updateAdminCategory } = await import("@/app/api/admin/categories/[categoryId]/route");
  const { PATCH: updateAdminMenuItem } = await import("@/app/api/admin/menu-items/[itemId]/route");
  const { PATCH: updateComplianceReview } = await import("@/app/api/admin/menu-items/[itemId]/compliance-review/route");
  const { POST: batchConfirmComplianceReview } = await import("@/app/api/admin/menu-review/batch-confirm/route");
  const { GET: exportComplianceReview } = await import("@/app/api/admin/menu-review/export/route");
  const { GET: getPublishGate } = await import("@/app/api/admin/menu-review/publish-gate/route");
  const { GET: listMenuPublicationsRoute, POST: createMenuPublicationRoute } = await import(
    "@/app/api/admin/menu-review/publications/route"
  );
  const { GET: getMenuPublicationRoute } = await import("@/app/api/admin/menu-review/publications/[publicationId]/route");
  const { GET: getPublicMenuRoute } = await import("@/app/api/public/restaurants/[slug]/menu/route");
  const { POST: createRecommendationRoute } = await import("@/app/api/public/recommendations/route");
  const { recommendationAuditRetentionPolicy } = await import("@/server/services/recommendation-audit.service");
  const { GET: getRecommendationFeedbackSummaryRoute } = await import("@/app/api/admin/recommendation-feedback-summary/route");
  const { PATCH: updateRecommendationFeedbackRoute } = await import("@/app/api/admin/recommendation-results/[resultId]/feedback/route");
  const { GET: getRecommendationReadinessRoute, POST: completeRecommendationReadinessRoute } = await import(
    "@/app/api/admin/recommendation-readiness/route"
  );
  const { GET: getRecommendationTaggingRoute, POST: applyRecommendationTaggingRoute } = await import(
    "@/app/api/admin/recommendation-tagging/route"
  );
  const { GET: listRecommendationRequestsRoute } = await import("@/app/api/admin/recommendation-requests/route");
  const { PATCH: updateAdminTable } = await import("@/app/api/admin/tables/[tableId]/route");
  const { PATCH: updateAdminUser } = await import("@/app/api/admin/users/[userId]/route");
  const { POST: acceptInvitation } = await import("@/app/api/auth/invitations/accept/route");
  const { POST: requestPasswordResetRoute } = await import("@/app/api/auth/password-reset/request/route");
  const { POST: confirmPasswordReset } = await import("@/app/api/auth/password-reset/confirm/route");
  const { POST: completeMfaChallenge } = await import("@/app/api/auth/mfa/challenge/route");
  const { DELETE: deleteMfaFactorRoute } = await import("@/app/api/auth/mfa/factors/route");
  const { POST: regenerateRecoveryCodesRoute } = await import("@/app/api/auth/mfa/recovery-codes/route");
  const { createOrder } = await import("@/server/services/order.service");
  const { acceptOrder, updateMenuItemAvailability } = await import("@/server/services/staff.service");
  const { markOrderPreparing, markOrderReady } = await import("@/server/services/kitchen.service");
  const { closeTableSession } = await import("@/server/services/table-session.service");
  const { getAuthActor } = await import("@/server/auth/session");
  const { createUserInvitation } = await import("@/server/services/invitation.service");
  const { requestPasswordReset } = await import("@/server/services/password-reset.service");
  const { confirmTotpSetup, startTotpSetup } = await import("@/server/services/mfa.service");
  const { generateTotpCode } = await import("@/server/auth/totp");
  return {
    PrismaClientCtor,
    UserRoleEnum,
    hashPassword,
    login,
    listAuthSessions,
    revokeAuthSession,
    trustAuthSession,
    listAdminUsers,
    listAuditLogs,
    updateAdminCategory,
    updateAdminMenuItem,
    updateComplianceReview,
    batchConfirmComplianceReview,
    exportComplianceReview,
    getPublishGate,
    listMenuPublicationsRoute,
    createMenuPublicationRoute,
    getMenuPublicationRoute,
    getPublicMenuRoute,
    createRecommendationRoute,
    recommendationAuditRetentionPolicy,
    getRecommendationFeedbackSummaryRoute,
    updateRecommendationFeedbackRoute,
    getRecommendationReadinessRoute,
    completeRecommendationReadinessRoute,
    getRecommendationTaggingRoute,
    applyRecommendationTaggingRoute,
    listRecommendationRequestsRoute,
    updateAdminTable,
    updateAdminUser,
    acceptInvitation,
    requestPasswordResetRoute,
    confirmPasswordReset,
    completeMfaChallenge,
    deleteMfaFactorRoute,
    regenerateRecoveryCodesRoute,
    createOrder,
    acceptOrder,
    updateMenuItemAvailability,
    markOrderPreparing,
    markOrderReady,
    closeTableSession,
    getAuthActor,
    createUserInvitation,
    requestPasswordReset,
    confirmTotpSetup,
    startTotpSetup,
    generateTotpCode
  };
}

async function resetDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Restaurant", "User", "Allergen", "DietaryTag", "AuthRateLimit" RESTART IDENTITY CASCADE'
  );
}

function assertDisposableDatabaseUrl(databaseUrl: string) {
  if (!/(localhost|127\.0\.0\.1|host=\/tmp|test|e2e|rehearsal)/.test(databaseUrl)) {
    throw new Error("Refusing to reset a non-local/non-test TEST_DATABASE_URL for integration tests.");
  }
}

function runAuGasconDecisionCli(databaseUrl: string, args: string[]) {
  return spawnSync("pnpm", ["exec", "tsx", "scripts/apply-au-gascon-decisions.ts", ...args], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: "utf8"
  });
}

function jsonFromCliOutput(output: string) {
  const start = output.indexOf("{");
  const end = output.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) throw new Error(`No JSON payload found in CLI output: ${output}`);
  return JSON.parse(output.slice(start, end + 1)) as {
    file: string;
    apply: boolean;
    totalRows: number;
    results: Array<{ sku: string; status: "applied" | "ready" | "blocked" | "skipped"; messages: string[] }>;
  };
}

function prepareAuGasconFixture(databaseUrl: string) {
  assertDisposableDatabaseUrl(databaseUrl);
  execFileSync("pnpm", ["exec", "tsx", "e2e/prepare-au-gascon-e2e.ts"], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "pipe"
  });
}

async function seedScenario() {
  const restaurant = await prisma.restaurant.create({
    data: {
      slug: "demo-bistro",
      name: "Demo Bistro",
      supportedLocales: ["fr", "en", "zh"]
    }
  });
  const otherRestaurant = await prisma.restaurant.create({
    data: {
      slug: "other-bistro",
      name: "Other Bistro",
      supportedLocales: ["fr", "en", "zh"]
    }
  });
  const taxRate = await prisma.taxRate.create({
    data: {
      restaurantId: restaurant.id,
      name: "TVA 10%",
      rate: "0.1000"
    }
  });
  await prisma.restaurantSettings.create({
    data: {
      restaurantId: restaurant.id,
      defaultTaxRateId: taxRate.id
    }
  });
  const category = await prisma.category.create({
    data: {
      restaurantId: restaurant.id,
      translations: {
        create: [
          { locale: "fr", name: "Plats" },
          { locale: "en", name: "Mains" },
          { locale: "zh", name: "主菜" }
        ]
      }
    }
  });
  const allergen = await prisma.allergen.create({
    data: {
      code: "milk",
      nameFr: "Lait",
      nameEn: "Milk",
      nameZh: "乳制品"
    }
  });
  const tag = await prisma.dietaryTag.create({
    data: {
      code: "signature",
      nameFr: "Signature",
      nameEn: "Signature",
      nameZh: "招牌",
      kind: "badge"
    }
  });
  const activeItem = await prisma.menuItem.create({
    data: {
      restaurantId: restaurant.id,
      categoryId: category.id,
      sku: "MAIN-1",
      basePriceCents: 1200,
      taxRateId: taxRate.id,
      translations: {
        create: [
          { locale: "fr", name: "Poulet roti", description: "Poulet, jus maison." },
          { locale: "en", name: "Roast chicken", description: "Chicken with house jus." },
          { locale: "zh", name: "烤鸡", description: "烤鸡配酱汁。" }
        ]
      },
      allergens: { create: { allergenId: allergen.id } },
      tags: { create: { tagId: tag.id } }
    }
  });
  const setMenuItem = await prisma.menuItem.create({
    data: {
      restaurantId: restaurant.id,
      categoryId: category.id,
      sku: "MENU-1",
      basePriceCents: 2100,
      taxRateId: taxRate.id,
      translations: {
        create: [
          { locale: "fr", name: "Menu integration", description: "Entree et plat au choix." },
          { locale: "en", name: "Integration set menu", description: "Starter and main to choose." },
          { locale: "zh", name: "集成测试套餐", description: "可选前菜和主菜。" }
        ]
      }
    }
  });
  const setMenuModifier = await prisma.modifier.create({
    data: {
      restaurantId: restaurant.id,
      name: "Entrée au choix",
      type: "single_choice",
      isRequired: true,
      minChoices: 1,
      maxChoices: 1,
      options: {
        create: [
          { name: "Soupe de légumes", priceDeltaCents: 0, sortOrder: 0 },
          { name: "Foie gras test", priceDeltaCents: 200, sortOrder: 1 }
        ]
      },
      menuItems: {
        create: {
          menuItemId: setMenuItem.id
        }
      }
    },
    include: { options: { orderBy: { sortOrder: "asc" } } }
  });
  const soldOutItem = await prisma.menuItem.create({
    data: {
      restaurantId: restaurant.id,
      categoryId: category.id,
      sku: "SOLD-1",
      basePriceCents: 900,
      taxRateId: taxRate.id,
      isSoldOut: true,
      translations: {
        create: [{ locale: "fr", name: "Plat indisponible", description: "Demo sold-out item." }]
      }
    }
  });
  const table = await prisma.diningTable.create({
    data: {
      restaurantId: restaurant.id,
      code: "T01",
      label: "Table 1"
    }
  });
  await prisma.qRCode.create({
    data: {
      restaurantId: restaurant.id,
      tableId: table.id,
      code: "demo-bistro-T01",
      url: "/fr/r/demo-bistro/t/T01"
    }
  });
  const tableSession = await prisma.tableSession.create({
    data: {
      restaurantId: restaurant.id,
      tableId: table.id,
      sessionToken: "tbl_integration_session_token"
    }
  });
  const owner = await createUser(restaurant.id, "owner@example.invalid", "Owner", modules.UserRoleEnum.OWNER);
  const waiter = await createUser(restaurant.id, "waiter@example.invalid", "Waiter", modules.UserRoleEnum.WAITER);
  const kitchen = await createUser(restaurant.id, "kitchen@example.invalid", "Kitchen", modules.UserRoleEnum.KITCHEN);
  const otherWaiter = await createUser(otherRestaurant.id, "other@example.invalid", "Other Waiter", modules.UserRoleEnum.WAITER);
  return {
    restaurant,
    otherRestaurant,
    taxRate,
    category,
    allergen,
    tag,
    activeItem,
    setMenuItem,
    setMenuModifier,
    soldOutItem,
    table,
    tableSession,
    owner,
    waiter,
    kitchen,
    otherWaiter
  };
}

async function createUser(restaurantId: string, email: string, name: string, role: UserRole) {
  return prisma.user.create({
    data: {
      restaurantId,
      email,
      name,
      role,
      passwordHash: modules.hashPassword("integration-password")
    }
  });
}

async function loginAs(email: string) {
  const { actor } = await loginWithCookie(email);
  return actor;
}

async function loginWithCookie(email: string, headers: Record<string, string> = {}) {
  const response = await modules.login(
    new Request("http://smart-menu.test/api/auth/login", {
      method: "POST",
      headers,
      body: JSON.stringify({ email, password: "integration-password" })
    })
  );
  expect(response.status).toBe(200);
  const cookie = response.headers.get("set-cookie");
  expect(cookie).toContain("smart_menu_session=");
  const actor = await modules.getAuthActor(new Request("http://smart-menu.test/api/auth/me", { headers: { cookie: cookie ?? "" } }));
  expect(actor?.id).toBeTruthy();
  return { actor: actor!, cookie: cookie ?? "" };
}

type RecommendationRoutePayload = {
  data: {
    criteria: {
      peopleCount: number;
      budgetCents: number | null;
      avoid: string[];
      avoidAllergens: string[];
      language: string;
    };
    plans: Array<{
      totalCents: number;
      reason: string;
      items: Array<{ menuItemId: string; name: string; unitPriceCents: number }>;
    }>;
    warnings: string[];
  };
};

type ErrorRoutePayload = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

async function postRecommendation(input: Record<string, unknown>) {
  const response = await modules.createRecommendationRoute(
    new Request("http://smart-menu.test/api/public/recommendations", {
      method: "POST",
      body: JSON.stringify(input)
    })
  );
  expect(response.status).toBe(200);
  return (await response.json()) as RecommendationRoutePayload;
}

async function postRecommendationError(input: Record<string, unknown>, expectedStatus: number) {
  const response = await modules.createRecommendationRoute(
    new Request("http://smart-menu.test/api/public/recommendations", {
      method: "POST",
      body: JSON.stringify(input)
    })
  );
  expect(response.status).toBe(expectedStatus);
  return (await response.json()) as ErrorRoutePayload;
}

describeIfDatabase("PostgreSQL MVP integration", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl;
    modules = await loadModules();
    prisma = new modules.PrismaClientCtor({
      datasources: { db: { url: testDatabaseUrl } }
    });
  });

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it("logs in, submits an order, accepts it, and moves it through kitchen status", async () => {
    const seeded = await seedScenario();
    const waiterActor = await loginAs("waiter@example.invalid");
    const kitchenActor = await loginAs("kitchen@example.invalid");

    const result = await modules.createOrder({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "fr",
      items: [{ menuItemId: seeded.activeItem.id, quantity: 2, modifiers: [] }]
    });
    expect(result.status).toBe("SUBMITTED");

    const createdOrder = await prisma.order.findUnique({
      where: { restaurantId_orderCode: { restaurantId: seeded.restaurant.id, orderCode: result.orderCode } },
      include: { items: true, statusLogs: true }
    });
    expect(createdOrder?.items[0]).toMatchObject({
      itemNameSnapshot: "Poulet roti",
      unitPriceCentsAtOrder: 1200,
      taxAmountCents: 240,
      totalPriceCents: 2640
    });
    expect(createdOrder?.statusLogs).toHaveLength(1);

    await modules.acceptOrder(createdOrder!.id, waiterActor);
    await modules.markOrderPreparing(createdOrder!.id, kitchenActor);
    await modules.markOrderReady(createdOrder!.id, kitchenActor);

    const updated = await prisma.order.findUnique({
      where: { id: createdOrder!.id },
      include: { statusLogs: true }
    });
    expect(updated?.status).toBe("READY");
    expect(updated?.statusLogs.map((log) => log.toStatus)).toEqual(["SUBMITTED", "ACCEPTED", "PREPARING", "READY"]);
  });

  it("returns structured recommendation plans from real public menu data", async () => {
    const seeded = await seedScenario();
    const porkTag = await prisma.dietaryTag.create({
      data: {
        code: "pork",
        nameFr: "Porc",
        nameEn: "Pork",
        nameZh: "猪肉",
        kind: "protein"
      }
    });
    const porkItem = await prisma.menuItem.create({
      data: {
        restaurantId: seeded.restaurant.id,
        categoryId: seeded.category.id,
        sku: "PORK-1",
        basePriceCents: 1300,
        taxRateId: seeded.taxRate.id,
        isRecommended: true,
        translations: {
          create: [
            { locale: "fr", name: "Porc test", description: "Should be filtered." },
            { locale: "en", name: "Pork test", description: "Should be filtered." },
            { locale: "zh", name: "猪肉测试菜", description: "应该被过滤。" }
          ]
        },
        tags: { create: { tagId: porkTag.id } }
      }
    });

    const payload = await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "zh",
      text: "我们两个人，预算 45 欧，不吃猪肉，不要太辣，想吃特色菜。"
    });
    expect(payload.data.criteria).toMatchObject({ peopleCount: 2, budgetCents: 4500, language: "zh" });
    expect(payload.data.criteria.avoid).toContain("pork");
    expect(payload.data.plans.length).toBeGreaterThan(0);
    expect(payload.data.plans[0].reason).toContain("适合 2 人");
    expect(payload.data.plans[0].totalCents).toBeLessThanOrEqual(4500);
    const recommendedIds = payload.data.plans.flatMap((plan) => plan.items.map((item) => item.menuItemId));
    expect(recommendedIds).toContain(seeded.activeItem.id);
    expect(recommendedIds).not.toContain(seeded.soldOutItem.id);
    expect(recommendedIds).not.toContain(porkItem.id);
    expect(payload.data.plans.flatMap((plan) => plan.items).every((item) => item.name.length > 0 && item.unitPriceCents > 0)).toBe(true);

    const auditRecord = await prisma.aiRecommendationRequest.findFirst({
      where: { restaurantId: seeded.restaurant.id },
      include: { results: true }
    });
    expect(auditRecord).toMatchObject({
      tableSessionId: seeded.tableSession.id,
      locale: "zh",
      partySize: 2,
      budgetCents: 4500
    });
    expect(auditRecord?.constraints).toMatchObject({ peopleCount: 2, avoid: expect.arrayContaining(["pork"]) });
    expect(JSON.stringify(auditRecord?.constraints)).not.toContain("我们两个人");
    expect(auditRecord?.results).toHaveLength(payload.data.plans.length);
    expect(auditRecord?.results[0].menuItemIds).toContain(seeded.activeItem.id);
  });

  it("returns no recommendation plans and a localized warning when route budget is too low", async () => {
    const seeded = await seedScenario();

    const payload = await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "zh",
      text: "我们两个人，预算 1 欧，想吃特色菜。"
    });

    expect(payload.data.criteria).toMatchObject({ peopleCount: 2, budgetCents: 100, language: "zh" });
    expect(payload.data.plans).toEqual([]);
    expect(payload.data.warnings).toContain("没有找到符合这些条件的组合。");

    const auditRecord = await prisma.aiRecommendationRequest.findFirstOrThrow({
      where: { restaurantId: seeded.restaurant.id },
      include: { results: true }
    });
    expect(auditRecord).toMatchObject({ tableSessionId: seeded.tableSession.id, budgetCents: 100, partySize: 2 });
    expect(auditRecord.results).toEqual([]);
  });

  it("applies structured ingredient and shellfish-style restrictions at the recommendation route", async () => {
    const seeded = await seedScenario();
    const garlicTag = await prisma.dietaryTag.create({
      data: { code: "garlic", nameFr: "Ail", nameEn: "Garlic", nameZh: "大蒜", kind: "ingredient" }
    });
    const [crustaceans, molluscs] = await Promise.all([
      prisma.allergen.create({
        data: { code: "crustaceans", nameFr: "Crustaces", nameEn: "Crustaceans", nameZh: "甲壳类" }
      }),
      prisma.allergen.create({
        data: { code: "molluscs", nameFr: "Mollusques", nameEn: "Molluscs", nameZh: "软体动物" }
      })
    ]);
    const garlicItem = await prisma.menuItem.create({
      data: {
        restaurantId: seeded.restaurant.id,
        categoryId: seeded.category.id,
        sku: "GARLIC-ROUTE-1",
        basePriceCents: 800,
        taxRateId: seeded.taxRate.id,
        isRecommended: true,
        translations: {
          create: [
            { locale: "fr", name: "Legumes a l'ail route", description: "Should be filtered." },
            { locale: "en", name: "Route garlic vegetables", description: "Should be filtered." },
            { locale: "zh", name: "路由蒜香蔬菜", description: "应该被过滤。" }
          ]
        },
        tags: { create: { tagId: garlicTag.id } }
      }
    });
    const shellfishItem = await prisma.menuItem.create({
      data: {
        restaurantId: seeded.restaurant.id,
        categoryId: seeded.category.id,
        sku: "SHELLFISH-ROUTE-1",
        basePriceCents: 900,
        taxRateId: seeded.taxRate.id,
        isRecommended: true,
        translations: {
          create: [
            { locale: "fr", name: "Assiette crustaces route", description: "Should be filtered." },
            { locale: "en", name: "Route shellfish platter", description: "Should be filtered." },
            { locale: "zh", name: "路由甲壳类拼盘", description: "应该被过滤。" }
          ]
        },
        allergens: {
          create: [{ allergenId: crustaceans.id }, { allergenId: molluscs.id }]
        }
      }
    });

    const payload = await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "zh",
      text: "我们两个人，预算 45 欧，不吃大蒜，不吃 shellfish。"
    });

    expect(payload.data.criteria.avoid).toContain("garlic");
    expect(payload.data.criteria.avoidAllergens).toEqual(expect.arrayContaining(["crustaceans", "molluscs"]));
    expect(payload.data.plans.length).toBeGreaterThan(0);
    const recommendedIds = payload.data.plans.flatMap((plan) => plan.items.map((item) => item.menuItemId));
    expect(recommendedIds).toContain(seeded.activeItem.id);
    expect(recommendedIds).not.toContain(garlicItem.id);
    expect(recommendedIds).not.toContain(shellfishItem.id);
  });

  it("filters menu items that become sold out before the recommendation route runs", async () => {
    const seeded = await seedScenario();
    const waiterActor = await loginAs("waiter@example.invalid");
    const temporaryItem = await prisma.menuItem.create({
      data: {
        restaurantId: seeded.restaurant.id,
        categoryId: seeded.category.id,
        sku: "TEMP-ROUTE-1",
        basePriceCents: 600,
        taxRateId: seeded.taxRate.id,
        isRecommended: true,
        isSignature: true,
        translations: {
          create: [
            { locale: "fr", name: "Petite signature route", description: "Available first." },
            { locale: "en", name: "Route small signature", description: "Available first." },
            { locale: "zh", name: "路由临时招牌", description: "先可点。" }
          ]
        }
      }
    });

    const initialPayload = await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "zh",
      text: "我们两个人，预算 45 欧，想吃特色菜。"
    });
    expect(initialPayload.data.plans.flatMap((plan) => plan.items.map((item) => item.menuItemId))).toContain(temporaryItem.id);

    await modules.updateMenuItemAvailability(temporaryItem.id, { isSoldOut: true }, waiterActor);
    const updatedPayload = await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "zh",
      text: "我们两个人，预算 45 欧，想吃特色菜。"
    });

    const updatedIds = updatedPayload.data.plans.flatMap((plan) => plan.items.map((item) => item.menuItemId));
    expect(updatedPayload.data.plans.length).toBeGreaterThan(0);
    expect(updatedIds).not.toContain(temporaryItem.id);
  });

  it("rejects invalid recommendation payload fields before creating an audit record", async () => {
    const seeded = await seedScenario();
    const invalidLocale = await postRecommendationError(
      {
        restaurantSlug: seeded.restaurant.slug,
        tableCode: seeded.table.code,
        sessionToken: seeded.tableSession.sessionToken,
        locale: "de",
        text: "Two people, budget 45 euro."
      },
      400
    );
    expect(invalidLocale.error).toMatchObject({ code: "VALIDATION_ERROR", message: "Invalid request payload" });
    expect(JSON.stringify(invalidLocale.error.details)).toContain("locale");

    const overlongText = await postRecommendationError(
      {
        restaurantSlug: seeded.restaurant.slug,
        tableCode: seeded.table.code,
        sessionToken: seeded.tableSession.sessionToken,
        locale: "en",
        text: "x".repeat(1001)
      },
      400
    );
    expect(overlongText.error).toMatchObject({ code: "VALIDATION_ERROR", message: "Invalid request payload" });
    expect(JSON.stringify(overlongText.error.details)).toContain("text");

    const shortSessionToken = await postRecommendationError(
      {
        restaurantSlug: seeded.restaurant.slug,
        tableCode: seeded.table.code,
        sessionToken: "short",
        locale: "en",
        text: "Two people, budget 45 euro."
      },
      400
    );
    expect(shortSessionToken.error).toMatchObject({ code: "VALIDATION_ERROR", message: "Invalid request payload" });
    expect(JSON.stringify(shortSessionToken.error.details)).toContain("sessionToken");

    await expect(prisma.aiRecommendationRequest.count({ where: { restaurantId: seeded.restaurant.id } })).resolves.toBe(0);
  });

  it("returns not found for an unknown recommendation restaurant slug without auditing", async () => {
    const seeded = await seedScenario();

    const payload = await postRecommendationError(
      {
        restaurantSlug: "missing-bistro",
        tableCode: seeded.table.code,
        sessionToken: seeded.tableSession.sessionToken,
        locale: "zh",
        text: "我们两个人，预算 45 欧。"
      },
      404
    );

    expect(payload.error).toMatchObject({ code: "NOT_FOUND", message: "Restaurant not found" });
    await expect(prisma.aiRecommendationRequest.count()).resolves.toBe(0);
  });

  it("does not attach closed table sessions to recommendation audit records", async () => {
    const seeded = await seedScenario();
    await modules.closeTableSession(seeded.tableSession.id, seeded.waiter.id);

    const payload = await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "zh",
      text: "我们两个人，预算 45 欧，想吃特色菜。"
    });

    expect(payload.data.plans.length).toBeGreaterThan(0);
    const auditRecord = await prisma.aiRecommendationRequest.findFirstOrThrow({
      where: { restaurantId: seeded.restaurant.id }
    });
    expect(auditRecord.tableSessionId).toBeNull();
  });

  it("lists recommendation audit records without raw guest free text", async () => {
    const seeded = await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");
    const rawText = "Two people, budget 45 euro, no dragon fruit, signature dishes.";
    await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "en",
      text: rawText
    });

    const response = await modules.listRecommendationRequestsRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-requests?restaurantSlug=demo-bistro", {
        headers: { cookie }
      })
    );
    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      data: {
        requests: Array<{
          id: string;
          criteria: {
            peopleCount: number | null;
            budgetCents: number | null;
            avoid: string[];
            avoidAllergens: string[];
            preferences: string[];
            language: string | null;
          };
          results: Array<{ id: string; menuItemIds: string[]; explanation: string }>;
        }>;
      };
    };
    expect(payload.data.requests).toHaveLength(1);
    expect(payload.data.requests[0].criteria).toMatchObject({
      peopleCount: 2,
      budgetCents: 4500,
      language: "en",
      preferences: expect.arrayContaining(["signature"])
    });
    expect(payload.data.requests[0].results[0].id).toBeTruthy();
    expect(payload.data.requests[0].results[0].menuItemIds).toContain(seeded.activeItem.id);
    expect(payload.data).toMatchObject({
      retentionPolicy: {
        retentionDays: 90,
        maxRecordsPerRestaurant: 500,
        defaultListLimit: 10,
        maxListLimit: 50
      }
    });
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain(rawText);
    expect(serialized).not.toContain("dragon fruit");
    expect(serialized).not.toContain("unsupportedAvoidTerms");
  });

  it("filters recommendation audit records by time range, table code, and locale", async () => {
    const seeded = await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");
    const secondTable = await prisma.diningTable.create({
      data: {
        restaurantId: seeded.restaurant.id,
        code: "T02",
        label: "Table 2"
      }
    });
    const secondSession = await prisma.tableSession.create({
      data: {
        restaurantId: seeded.restaurant.id,
        tableId: secondTable.id,
        sessionToken: "tbl_integration_session_token_t02"
      }
    });

    await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "en",
      text: "Two people, budget 45 euro, signature dishes."
    });
    await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "en",
      text: "Two people, budget 50 euro, not too spicy."
    });
    await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: secondTable.code,
      sessionToken: secondSession.sessionToken,
      locale: "zh",
      text: "两个人，预算 45 欧，想吃招牌菜。"
    });

    const records = await prisma.aiRecommendationRequest.findMany({
      where: { restaurantId: seeded.restaurant.id },
      include: { tableSession: { include: { table: true } } }
    });
    const now = Date.now();
    const olderRecord = records.find((record) => record.locale === "en" && record.tableSession?.table.code === "T01");
    const newerRecord = records.find((record) => record.locale === "zh" && record.tableSession?.table.code === "T02");
    expect(olderRecord?.id).toBeTruthy();
    expect(newerRecord?.id).toBeTruthy();
    await prisma.aiRecommendationRequest.update({
      where: { id: olderRecord!.id },
      data: { createdAt: new Date(now - 48 * 60 * 60 * 1000) }
    });
    await prisma.aiRecommendationRequest.update({
      where: { id: newerRecord!.id },
      data: { createdAt: new Date(now - 12 * 60 * 60 * 1000) }
    });

    const params = new URLSearchParams({
      restaurantSlug: "demo-bistro",
      createdFrom: new Date(now - 24 * 60 * 60 * 1000).toISOString(),
      createdTo: new Date(now + 60 * 1000).toISOString(),
      tableCode: "t02",
      locale: "zh",
      limit: "20"
    });
    const response = await modules.listRecommendationRequestsRoute(
      new Request(`http://smart-menu.test/api/admin/recommendation-requests?${params.toString()}`, {
        headers: { cookie }
      })
    );
    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      data: {
        requests: Array<{ id: string; locale: string; tableSession: { tableCode: string } | null }>;
      };
    };
    expect(payload.data.requests).toHaveLength(1);
    expect(payload.data.requests[0]).toMatchObject({
      id: newerRecord!.id,
      locale: "zh",
      tableSession: { tableCode: "T02" }
    });

    const invalidResponse = await modules.listRecommendationRequestsRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-requests?restaurantSlug=demo-bistro&locale=de", {
        headers: { cookie }
      })
    );
    expect(invalidResponse.status).toBe(400);
    await expect(invalidResponse.json()).resolves.toMatchObject({ error: { code: "VALIDATION_ERROR" } });
  });

  it("records structured recommendation result feedback and filters issue reasons without free text", async () => {
    const seeded = await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");
    await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "en",
      text: "Two people, budget 45 euro, signature dishes."
    });

    const auditResponse = await modules.listRecommendationRequestsRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-requests?restaurantSlug=demo-bistro", {
        headers: { cookie }
      })
    );
    const auditPayload = (await auditResponse.json()) as {
      data: { requests: Array<{ id: string; results: Array<{ id: string; feedback: null | { status: string; reason: string | null } }> }> };
    };
    const resultId = auditPayload.data.requests[0].results[0].id;

    const missingReasonResponse = await modules.updateRecommendationFeedbackRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-results/result/feedback", {
        method: "PATCH",
        headers: { cookie },
        body: JSON.stringify({ status: "not_useful" })
      }),
      { params: { resultId } }
    );
    expect(missingReasonResponse.status).toBe(400);

    const rawNote = "Guest said: no dragon fruit";
    const freeTextResponse = await modules.updateRecommendationFeedbackRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-results/result/feedback", {
        method: "PATCH",
        headers: { cookie },
        body: JSON.stringify({ status: "not_useful", reason: "missed_restriction", note: rawNote })
      }),
      { params: { resultId } }
    );
    expect(freeTextResponse.status).toBe(400);

    const feedbackResponse = await modules.updateRecommendationFeedbackRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-results/result/feedback", {
        method: "PATCH",
        headers: { cookie },
        body: JSON.stringify({ status: "not_useful", reason: "missed_restriction" })
      }),
      { params: { resultId } }
    );
    expect(feedbackResponse.status).toBe(200);
    await expect(feedbackResponse.json()).resolves.toMatchObject({
      data: { feedback: { status: "not_useful", reason: "missed_restriction" } }
    });

    const filteredResponse = await modules.listRecommendationRequestsRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-requests?restaurantSlug=demo-bistro&feedbackReason=missed_restriction", {
        headers: { cookie }
      })
    );
    expect(filteredResponse.status).toBe(200);
    const filteredPayload = (await filteredResponse.json()) as {
      data: { requests: Array<{ results: Array<{ id: string; feedback: { status: string; reason: string | null } | null }> }> };
    };
    expect(filteredPayload.data.requests).toHaveLength(1);
    expect(filteredPayload.data.requests[0].results[0]).toMatchObject({
      id: resultId,
      feedback: { status: "not_useful", reason: "missed_restriction" }
    });

    const emptyReasonResponse = await modules.listRecommendationRequestsRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-requests?restaurantSlug=demo-bistro&feedbackReason=too_spicy", {
        headers: { cookie }
      })
    );
    expect(emptyReasonResponse.status).toBe(200);
    await expect(emptyReasonResponse.json()).resolves.toMatchObject({ data: { requests: [] } });

    const usefulResponse = await modules.updateRecommendationFeedbackRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-results/result/feedback", {
        method: "PATCH",
        headers: { cookie },
        body: JSON.stringify({ status: "useful" })
      }),
      { params: { resultId } }
    );
    expect(usefulResponse.status).toBe(200);
    await expect(usefulResponse.json()).resolves.toMatchObject({
      data: { feedback: { status: "useful", reason: null } }
    });

    const serializedAuditLogs = JSON.stringify(await prisma.auditLog.findMany({ where: { action: "recommendation_result.feedback" } }));
    expect(serializedAuditLogs).toContain("missed_restriction");
    expect(serializedAuditLogs).not.toContain(rawNote);
  });

  it("summarizes recommendation feedback reasons for 7 and 30 day windows", async () => {
    const seeded = await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");
    await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "en",
      text: "Two people, budget 45 euro, signature dishes."
    });
    await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "en",
      text: "Two people, budget 50 euro, not too spicy."
    });
    const auditResponse = await modules.listRecommendationRequestsRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-requests?restaurantSlug=demo-bistro", {
        headers: { cookie }
      })
    );
    const auditPayload = (await auditResponse.json()) as { data: { requests: Array<{ results: Array<{ id: string }> }> } };
    const resultIds = auditPayload.data.requests.flatMap((request) => request.results.map((result) => result.id));
    expect(resultIds.length).toBeGreaterThanOrEqual(2);

    for (const [resultId, reason] of [
      [resultIds[0], "missed_restriction"],
      [resultIds[1], "over_budget"]
    ] as const) {
      const response = await modules.updateRecommendationFeedbackRoute(
        new Request("http://smart-menu.test/api/admin/recommendation-results/result/feedback", {
          method: "PATCH",
          headers: { cookie },
          body: JSON.stringify({ status: "not_useful", reason })
        }),
        { params: { resultId } }
      );
      expect(response.status).toBe(200);
    }

    await prisma.aiRecommendationResultFeedback.update({
      where: { resultId: resultIds[1] },
      data: { updatedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) }
    });

    const summaryResponse = await modules.getRecommendationFeedbackSummaryRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-feedback-summary?restaurantSlug=demo-bistro", {
        headers: { cookie }
      })
    );
    expect(summaryResponse.status).toBe(200);
    const summaryPayload = (await summaryResponse.json()) as {
      data: {
        summary: {
          windows: Array<{
            windowDays: number;
            usefulCount: number;
            notUsefulCount: number;
            negativeReasons: Array<{ reason: string; count: number }>;
            actionSuggestions: Array<{
              reason: string;
              actionCode: string;
              title: string;
              count: number;
              sharePercent: number;
              priority: string;
            }>;
          }>;
        };
      };
    };
    const sevenDays = summaryPayload.data.summary.windows.find((window) => window.windowDays === 7);
    const thirtyDays = summaryPayload.data.summary.windows.find((window) => window.windowDays === 30);
    expect(sevenDays).toBeTruthy();
    expect(thirtyDays).toBeTruthy();
    const reasonCount = (window: typeof sevenDays, reason: string) =>
      window?.negativeReasons.find((entry) => entry.reason === reason)?.count ?? 0;
    expect(sevenDays).toMatchObject({ usefulCount: 0, notUsefulCount: 1 });
    expect(reasonCount(sevenDays, "missed_restriction")).toBe(1);
    expect(reasonCount(sevenDays, "over_budget")).toBe(0);
    expect(thirtyDays).toMatchObject({ usefulCount: 0, notUsefulCount: 2 });
    expect(reasonCount(thirtyDays, "missed_restriction")).toBe(1);
    expect(reasonCount(thirtyDays, "over_budget")).toBe(1);
    expect(sevenDays?.actionSuggestions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          reason: "missed_restriction",
          actionCode: "review_structured_tag_coverage",
          title: "Check restriction tag coverage",
          count: 1,
          sharePercent: 100,
          priority: "high"
        })
      ])
    );
    expect(thirtyDays?.actionSuggestions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ reason: "missed_restriction", actionCode: "review_structured_tag_coverage" }),
        expect.objectContaining({ reason: "over_budget", actionCode: "add_lower_price_combo" })
      ])
    );
    expect(JSON.stringify(summaryPayload)).not.toContain("Two people");
  });

  it("keeps recommendation result feedback restaurant-scoped", async () => {
    const seeded = await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");
    await createUser(seeded.otherRestaurant.id, "other-manager@example.invalid", "Other Manager", modules.UserRoleEnum.MANAGER);
    const otherLogin = await loginWithCookie("other-manager@example.invalid");
    await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "en",
      text: "Two people, budget 45 euro, signature dishes."
    });
    const auditResponse = await modules.listRecommendationRequestsRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-requests?restaurantSlug=demo-bistro", {
        headers: { cookie }
      })
    );
    const auditPayload = (await auditResponse.json()) as { data: { requests: Array<{ results: Array<{ id: string }> }> } };
    const resultId = auditPayload.data.requests[0].results[0].id;

    const response = await modules.updateRecommendationFeedbackRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-results/result/feedback", {
        method: "PATCH",
        headers: { cookie: otherLogin.cookie },
        body: JSON.stringify({ status: "useful" })
      }),
      { params: { resultId } }
    );
    expect(response.status).toBe(403);
    await expect(prisma.aiRecommendationResultFeedback.count()).resolves.toBe(0);
  });

  it("prunes recommendation audit records by retention age and per-restaurant count", async () => {
    const seeded = await seedScenario();
    const constraints = {
      peopleCount: 1,
      budgetCents: null,
      avoid: [],
      avoidAllergens: [],
      preferences: [],
      wantsSignature: false,
      maxSpiceLevel: null,
      language: "en",
      unsupportedAvoidTerms: []
    };
    const oldRecord = await prisma.aiRecommendationRequest.create({
      data: {
        restaurantId: seeded.restaurant.id,
        locale: "en",
        partySize: 1,
        budgetCents: null,
        constraints,
        createdAt: new Date(Date.now() - (modules.recommendationAuditRetentionPolicy.retentionDays + 1) * 24 * 60 * 60 * 1000)
      }
    });
    await prisma.aiRecommendationRequest.createMany({
      data: Array.from({ length: modules.recommendationAuditRetentionPolicy.maxRecordsPerRestaurant + 1 }, (_, index) => ({
        restaurantId: seeded.restaurant.id,
        locale: "en",
        partySize: 1,
        budgetCents: null,
        constraints,
        createdAt: new Date(Date.now() - (index + 1) * 1000)
      }))
    });

    await postRecommendation({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "en",
      text: "One person, budget 20 euro, signature dish."
    });

    await expect(prisma.aiRecommendationRequest.findUnique({ where: { id: oldRecord.id } })).resolves.toBeNull();
    await expect(prisma.aiRecommendationRequest.count({ where: { restaurantId: seeded.restaurant.id } })).resolves.toBe(
      modules.recommendationAuditRetentionPolicy.maxRecordsPerRestaurant
    );
  });

  it("checks and completes admin recommendation filter readiness with structured tags and allergens", async () => {
    await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");

    const initialResponse = await modules.getRecommendationReadinessRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-readiness?restaurantSlug=demo-bistro", { headers: { cookie } })
    );
    expect(initialResponse.status).toBe(200);
    const initialPayload = (await initialResponse.json()) as {
      data: {
        readiness: {
          ready: boolean;
          terms: Array<{ key: string; missingCodes: string[]; field: string }>;
        };
      };
    };
    expect(initialPayload.data.readiness.ready).toBe(false);
    expect(initialPayload.data.readiness.terms.find((term) => term.key === "avoid-cilantro")?.missingCodes).toEqual(["cilantro"]);
    expect(initialPayload.data.readiness.terms.find((term) => term.key === "avoid-shellfish")?.missingCodes).toEqual([
      "crustaceans",
      "molluscs"
    ]);

    const completeResponse = await modules.completeRecommendationReadinessRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-readiness?restaurantSlug=demo-bistro", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({})
      })
    );
    expect(completeResponse.status).toBe(200);
    const completePayload = (await completeResponse.json()) as {
      data: {
        readiness: { ready: boolean; missingTerms: number };
        created: {
          dietaryTags: Array<{ code: string }>;
          allergens: Array<{ code: string }>;
        };
      };
    };
    expect(completePayload.data.readiness).toMatchObject({ ready: true, missingTerms: 0 });
    expect(completePayload.data.created.dietaryTags.map((tag) => tag.code)).toEqual(
      expect.arrayContaining(["cilantro", "garlic", "onion"])
    );
    expect(completePayload.data.created.allergens.map((allergen) => allergen.code)).toEqual(
      expect.arrayContaining(["crustaceans", "molluscs"])
    );
    await expect(prisma.dietaryTag.findMany({ where: { code: { in: ["cilantro", "garlic", "onion"] } } })).resolves.toHaveLength(3);

    const auditLog = await prisma.auditLog.findFirstOrThrow({
      where: { action: "recommendation_readiness.complete" }
    });
    expect(JSON.stringify(auditLog.metadata)).toContain("cilantro");
    expect(JSON.stringify(auditLog.metadata)).not.toContain("integration-password");
  });

  it("lists candidate dishes and bulk applies recommendation restriction tags", async () => {
    const seeded = await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");
    await modules.completeRecommendationReadinessRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-readiness?restaurantSlug=demo-bistro", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({})
      })
    );
    const garlicItem = await prisma.menuItem.create({
      data: {
        restaurantId: seeded.restaurant.id,
        categoryId: seeded.category.id,
        sku: "GARLIC-1",
        basePriceCents: 1100,
        taxRateId: seeded.taxRate.id,
        translations: {
          create: [
            { locale: "fr", name: "Legumes a l'ail", description: "Legumes rotis avec ail." },
            { locale: "en", name: "Garlic vegetables", description: "Roasted vegetables with garlic." },
            { locale: "zh", name: "蒜香蔬菜", description: "带有大蒜。" }
          ]
        }
      }
    });
    await prisma.menuItemComplianceReview.create({
      data: {
        restaurantId: seeded.restaurant.id,
        menuItemId: garlicItem.id,
        allergenStatus: "CONFIRMED",
        dietaryTagStatus: "CONFIRMED",
        tvaStatus: "CONFIRMED",
        reviewedByUserId: seeded.owner.id,
        reviewedAt: new Date(),
        notes: "Previously confirmed before recommendation tagging."
      }
    });

    const candidatesResponse = await modules.getRecommendationTaggingRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-tagging?restaurantSlug=demo-bistro&termKey=avoid-garlic", {
        headers: { cookie }
      })
    );
    expect(candidatesResponse.status).toBe(200);
    const candidatesPayload = (await candidatesResponse.json()) as {
      data: {
        tagging: {
          term: { missingStructuredCodes: string[]; requiredCodes: string[] };
          candidates: Array<{ menuItemId: string; matchedTerms: string[]; missingCodes: string[] }>;
        };
      };
    };
    expect(candidatesPayload.data.tagging.term).toMatchObject({ missingStructuredCodes: [], requiredCodes: ["garlic"] });
    const candidate = candidatesPayload.data.tagging.candidates.find((row) => row.menuItemId === garlicItem.id);
    expect(candidate?.matchedTerms).toEqual(expect.arrayContaining(["garlic", "ail", "大蒜"]));
    expect(candidate?.missingCodes).toEqual(["garlic"]);

    const applyResponse = await modules.applyRecommendationTaggingRoute(
      new Request("http://smart-menu.test/api/admin/recommendation-tagging?restaurantSlug=demo-bistro", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({ termKey: "avoid-garlic", menuItemIds: [garlicItem.id] })
      })
    );
    expect(applyResponse.status).toBe(200);
    const applyPayload = (await applyResponse.json()) as {
      data: {
        result: {
          reviewResetItemIds: string[];
          reviewResetFields: string[];
        };
      };
    };
    expect(applyPayload.data.result.reviewResetItemIds).toEqual([garlicItem.id]);
    expect(applyPayload.data.result.reviewResetFields).toEqual(["dietaryTagStatus"]);
    const garlicTag = await prisma.dietaryTag.findUniqueOrThrow({ where: { code: "garlic" } });
    await expect(
      prisma.menuItemTag.findUnique({ where: { menuItemId_tagId: { menuItemId: garlicItem.id, tagId: garlicTag.id } } })
    ).resolves.toMatchObject({ menuItemId: garlicItem.id, tagId: garlicTag.id });
    await expect(prisma.menuItemComplianceReview.findUniqueOrThrow({ where: { menuItemId: garlicItem.id } })).resolves.toMatchObject({
      allergenStatus: "CONFIRMED",
      dietaryTagStatus: "NEEDS_REVIEW",
      tvaStatus: "CONFIRMED",
      reviewedByUserId: null,
      reviewedAt: null
    });

    const gateResponse = await modules.getPublishGate(
      new Request("http://smart-menu.test/api/admin/menu-review/publish-gate?restaurantSlug=demo-bistro", { headers: { cookie } })
    );
    expect(gateResponse.status).toBe(200);
    const gatePayload = (await gateResponse.json()) as {
      data: { issues: Array<{ menuItemId: string; code: string }> };
    };
    expect(gatePayload.data.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ menuItemId: garlicItem.id, code: "review_unconfirmed" })])
    );

    const auditLog = await prisma.auditLog.findFirstOrThrow({
      where: { action: "recommendation_tagging.apply" }
    });
    expect(JSON.stringify(auditLog.metadata)).toContain("avoid-garlic");
    expect(JSON.stringify(auditLog.metadata)).toContain("reviewResetFields");
    expect(JSON.stringify(auditLog.metadata)).not.toContain("integration-password");
  });

  it("enforces required set-menu choices and stores modifier snapshots", async () => {
    const seeded = await seedScenario();
    await expect(
      modules.createOrder({
        restaurantSlug: seeded.restaurant.slug,
        tableCode: seeded.table.code,
        sessionToken: seeded.tableSession.sessionToken,
        locale: "fr",
        items: [{ menuItemId: seeded.setMenuItem.id, quantity: 1, modifiers: [] }]
      })
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const selectedOption = seeded.setMenuModifier.options.find((option) => option.name === "Foie gras test");
    expect(selectedOption?.id).toBeTruthy();
    const result = await modules.createOrder({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "fr",
      items: [{ menuItemId: seeded.setMenuItem.id, quantity: 1, modifiers: [selectedOption!.id] }]
    });

    const createdOrder = await prisma.order.findUniqueOrThrow({
      where: { restaurantId_orderCode: { restaurantId: seeded.restaurant.id, orderCode: result.orderCode } },
      include: { items: { include: { modifiers: true } } }
    });
    expect(createdOrder.items[0]).toMatchObject({
      itemNameSnapshot: "Menu integration",
      unitPriceCentsAtOrder: 2100,
      taxAmountCents: 230,
      totalPriceCents: 2530
    });
    expect(createdOrder.items[0].modifiers).toEqual([
      expect.objectContaining({
        modifierOptionId: selectedOption!.id,
        nameSnapshot: "Entrée au choix: Foie gras test",
        priceDeltaCentsAtOrder: 200
      })
    ]);
  });

  it("rejects sold-out items and closed table sessions", async () => {
    const seeded = await seedScenario();
    await expect(
      modules.createOrder({
        restaurantSlug: seeded.restaurant.slug,
        tableCode: seeded.table.code,
        sessionToken: seeded.tableSession.sessionToken,
        locale: "fr",
        items: [{ menuItemId: seeded.soldOutItem.id, quantity: 1, modifiers: [] }]
      })
    ).rejects.toMatchObject({ code: "SOLD_OUT" });

    await modules.closeTableSession(seeded.tableSession.id, seeded.waiter.id);
    await expect(
      modules.createOrder({
        restaurantSlug: seeded.restaurant.slug,
        tableCode: seeded.table.code,
        sessionToken: seeded.tableSession.sessionToken,
        locale: "fr",
        items: [{ menuItemId: seeded.activeItem.id, quantity: 1, modifiers: [] }]
      })
    ).rejects.toMatchObject({ code: "TABLE_SESSION_CLOSED" });
  });

  it("treats repeated public order submissions with the same client request id as one order", async () => {
    const seeded = await seedScenario();
    const payload = {
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "fr",
      clientRequestId: "integration-request-123456",
      items: [{ menuItemId: seeded.activeItem.id, quantity: 1, modifiers: [] }]
    };

    const first = await modules.createOrder(payload);
    const second = await modules.createOrder(payload);

    expect(second).toMatchObject({
      orderCode: first.orderCode,
      status: "SUBMITTED",
      redirectUrl: `/fr/order/${first.orderCode}`
    });
    expect(
      await prisma.order.count({
        where: {
          tableSessionId: seeded.tableSession.id,
          clientRequestId: payload.clientRequestId
        }
      })
    ).toBe(1);
    const order = await prisma.order.findUniqueOrThrow({
      where: { restaurantId_orderCode: { restaurantId: seeded.restaurant.id, orderCode: first.orderCode } },
      include: { statusLogs: true, kitchenTickets: true }
    });
    expect(order.statusLogs).toHaveLength(1);
    expect(order.kitchenTickets).toHaveLength(1);
  });

  it("prevents cross-restaurant staff access and blocks sold-out after admin toggle", async () => {
    const seeded = await seedScenario();
    const waiterActor = await loginAs("waiter@example.invalid");
    const otherActor = await loginAs("other@example.invalid");

    const result = await modules.createOrder({
      restaurantSlug: seeded.restaurant.slug,
      tableCode: seeded.table.code,
      sessionToken: seeded.tableSession.sessionToken,
      locale: "fr",
      items: [{ menuItemId: seeded.activeItem.id, quantity: 1, modifiers: [] }]
    });
    const order = await prisma.order.findUniqueOrThrow({
      where: { restaurantId_orderCode: { restaurantId: seeded.restaurant.id, orderCode: result.orderCode } }
    });
    await expect(modules.acceptOrder(order.id, otherActor)).rejects.toMatchObject({ code: "FORBIDDEN" });

    await modules.updateMenuItemAvailability(seeded.activeItem.id, { isSoldOut: true }, waiterActor);
    await expect(
      modules.createOrder({
        restaurantSlug: seeded.restaurant.slug,
        tableCode: seeded.table.code,
        sessionToken: seeded.tableSession.sessionToken,
        locale: "fr",
        items: [{ menuItemId: seeded.activeItem.id, quantity: 1, modifiers: [] }]
      })
    ).rejects.toMatchObject({ code: "SOLD_OUT" });
  });

  it("lists, trusts, and revokes authenticated sessions without exposing raw device metadata", async () => {
    await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid", {
      "user-agent": "Mozilla/5.0 Integration Chrome Device",
      "x-forwarded-for": "203.0.113.42"
    });
    const listResponse = await modules.listAuthSessions(
      new Request("http://smart-menu.test/api/auth/sessions", { headers: { cookie } })
    );
    expect(listResponse.status).toBe(200);
    const listPayload = (await listResponse.json()) as {
      data: {
        sessions: Array<{
          id: string;
          isCurrent: boolean;
          deviceLabel: string | null;
          trustStatus: string;
          riskLevel: string;
          riskReason: string | null;
          userAgentFingerprint: string | null;
          ipFingerprint: string | null;
        }>;
      };
    };
    const current = listPayload.data.sessions.find((session) => session.isCurrent);
    expect(current?.id).toBeTruthy();
    expect(current?.deviceLabel).toContain("Chrome");
    expect(current?.trustStatus).toBe("untrusted");
    expect(current?.riskLevel).toBe("medium");
    expect(current?.riskReason).toBe("new_device_or_location");
    expect(current?.userAgentFingerprint).toHaveLength(8);
    expect(current?.ipFingerprint).toHaveLength(8);
    expect(JSON.stringify(listPayload)).not.toContain("203.0.113.42");
    expect(JSON.stringify(listPayload)).not.toContain("Mozilla/5.0 Integration Chrome Device");

    const trustResponse = await modules.trustAuthSession(
      new Request("http://smart-menu.test/api/auth/sessions", {
        method: "PATCH",
        headers: { cookie },
        body: JSON.stringify({ sessionId: current!.id, action: "trust" })
      })
    );
    expect(trustResponse.status).toBe(200);
    const trusted = await prisma.authSession.findUniqueOrThrow({ where: { id: current!.id } });
    expect(trusted).toMatchObject({ trustStatus: "trusted", riskLevel: "low", riskReason: null });
    expect(trusted.trustedAt).toBeTruthy();

    const revokeResponse = await modules.revokeAuthSession(
      new Request("http://smart-menu.test/api/auth/sessions", {
        method: "DELETE",
        headers: { cookie },
        body: JSON.stringify({ sessionId: current!.id })
      })
    );
    expect(revokeResponse.status).toBe(200);
    await expect(
      modules.getAuthActor(new Request("http://smart-menu.test/api/auth/me", { headers: { cookie } }))
    ).resolves.toBeNull();
  });

  it("invites staff without exposing token through admin API and accepts the invitation", async () => {
    const seeded = await seedScenario();
    const { token } = await modules.createUserInvitation({
      restaurantId: seeded.restaurant.id,
      email: "invitee@example.invalid",
      name: "Invited Waiter",
      role: modules.UserRoleEnum.WAITER,
      invitedByUserId: seeded.owner.id
    });

    const delivery = await prisma.emailDelivery.findFirstOrThrow({ where: { toEmail: "invitee@example.invalid" } });
    expect(delivery.status).toBe("SKIPPED");
    expect(JSON.stringify(delivery.metadata)).not.toContain(token);

    const response = await modules.acceptInvitation(
      new Request("http://smart-menu.test/api/auth/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token, password: "invited-password-123", name: "Accepted Waiter" })
      })
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("smart_menu_session=");
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "invitee@example.invalid" } });
    expect(user).toMatchObject({ restaurantId: seeded.restaurant.id, role: "WAITER", isActive: true });
  });

  it("rejects expired, reused, and duplicate invitations", async () => {
    const seeded = await seedScenario();
    await expect(
      modules.createUserInvitation({
        restaurantId: seeded.restaurant.id,
        email: "owner@example.invalid",
        name: "Existing Owner",
        role: modules.UserRoleEnum.WAITER,
        invitedByUserId: seeded.owner.id
      })
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const expired = await modules.createUserInvitation({
      restaurantId: seeded.restaurant.id,
      email: "expired@example.invalid",
      name: "Expired Invite",
      role: modules.UserRoleEnum.WAITER,
      invitedByUserId: seeded.owner.id
    });
    await prisma.userInvitation.updateMany({
      where: { email: "expired@example.invalid" },
      data: { expiresAt: new Date(Date.now() - 60_000) }
    });
    const expiredResponse = await modules.acceptInvitation(
      new Request("http://smart-menu.test/api/auth/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token: expired.token, password: "invited-password-123" })
      })
    );
    expect(expiredResponse.status).toBe(401);

    const accepted = await modules.createUserInvitation({
      restaurantId: seeded.restaurant.id,
      email: "reuse@example.invalid",
      name: "Reuse Invite",
      role: modules.UserRoleEnum.WAITER,
      invitedByUserId: seeded.owner.id
    });
    const firstResponse = await modules.acceptInvitation(
      new Request("http://smart-menu.test/api/auth/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token: accepted.token, password: "invited-password-123" })
      })
    );
    expect(firstResponse.status).toBe(200);
    const secondResponse = await modules.acceptInvitation(
      new Request("http://smart-menu.test/api/auth/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token: accepted.token, password: "invited-password-123" })
      })
    );
    expect(secondResponse.status).toBe(401);
  });

  it("resets passwords with generic request behavior and revokes old sessions", async () => {
    await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");
    const reset = await modules.requestPasswordReset({ email: "owner@example.invalid" });
    expect(reset.requested).toBe(true);
    expect(reset.token).toBeTruthy();

    const response = await modules.confirmPasswordReset(
      new Request("http://smart-menu.test/api/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({ token: reset.token, newPassword: "new-owner-password-123" })
      })
    );
    expect(response.status).toBe(200);
    await expect(
      modules.getAuthActor(new Request("http://smart-menu.test/api/auth/me", { headers: { cookie } }))
    ).resolves.toBeNull();
  });

  it("rejects expired and reused reset tokens and rate-limits reset requests", async () => {
    await seedScenario();
    const expired = await modules.requestPasswordReset({ email: "owner@example.invalid" });
    await prisma.passwordResetToken.updateMany({
      where: { user: { email: "owner@example.invalid" }, usedAt: null },
      data: { expiresAt: new Date(Date.now() - 60_000) }
    });
    const expiredResponse = await modules.confirmPasswordReset(
      new Request("http://smart-menu.test/api/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({ token: expired.token, newPassword: "new-owner-password-123" })
      })
    );
    expect(expiredResponse.status).toBe(401);

    const reset = await modules.requestPasswordReset({ email: "owner@example.invalid" });
    const firstResponse = await modules.confirmPasswordReset(
      new Request("http://smart-menu.test/api/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({ token: reset.token, newPassword: "new-owner-password-456" })
      })
    );
    expect(firstResponse.status).toBe(200);
    const secondResponse = await modules.confirmPasswordReset(
      new Request("http://smart-menu.test/api/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({ token: reset.token, newPassword: "new-owner-password-789" })
      })
    );
    expect(secondResponse.status).toBe(401);

    for (let index = 0; index < 3; index += 1) {
      const response = await modules.requestPasswordResetRoute(
        new Request("http://smart-menu.test/api/auth/password-reset/request", {
          method: "POST",
          headers: { "x-forwarded-for": "203.0.113.10" },
          body: JSON.stringify({ email: "missing@example.invalid" })
        })
      );
      expect(response.status).toBe(200);
    }
    const limited = await modules.requestPasswordResetRoute(
      new Request("http://smart-menu.test/api/auth/password-reset/request", {
        method: "POST",
        headers: { "x-forwarded-for": "203.0.113.10" },
        body: JSON.stringify({ email: "missing@example.invalid" })
      })
    );
    expect(limited.status).toBe(429);
  });

  it("requires MFA after authenticator setup and completes the challenge", async () => {
    const seeded = await seedScenario();
    const setup = await modules.startTotpSetup(seeded.owner.id);
    const code = modules.generateTotpCode(setup.secret);
    const confirmation = await modules.confirmTotpSetup({ userId: seeded.owner.id, factorId: setup.factorId, code });
    expect(confirmation.recoveryCodes).toHaveLength(8);

    const loginResponse = await modules.login(
      new Request("http://smart-menu.test/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: "owner@example.invalid", password: "integration-password" })
      })
    );
    expect(loginResponse.status).toBe(200);
    expect(loginResponse.headers.get("set-cookie")).toBeNull();
    const loginPayload = (await loginResponse.json()) as { data: { mfaRequired: boolean; challengeToken: string } };
    expect(loginPayload.data.mfaRequired).toBe(true);

    const challengeResponse = await modules.completeMfaChallenge(
      new Request("http://smart-menu.test/api/auth/mfa/challenge", {
        method: "POST",
        body: JSON.stringify({ challengeToken: loginPayload.data.challengeToken, code: modules.generateTotpCode(setup.secret) })
      })
    );
    expect(challengeResponse.status).toBe(200);
    expect(challengeResponse.headers.get("set-cookie")).toContain("smart_menu_session=");
  });

  it("uses one-time recovery codes, rejects reused challenges, deletes MFA factors, and rate-limits login", async () => {
    const seeded = await seedScenario();
    const setup = await modules.startTotpSetup(seeded.owner.id);
    const confirmation = await modules.confirmTotpSetup({
      userId: seeded.owner.id,
      factorId: setup.factorId,
      code: modules.generateTotpCode(setup.secret)
    });
    const loginResponse = await modules.login(
      new Request("http://smart-menu.test/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: "owner@example.invalid", password: "integration-password" })
      })
    );
    const loginPayload = (await loginResponse.json()) as { data: { challengeToken: string } };

    const wrongCodeResponse = await modules.completeMfaChallenge(
      new Request("http://smart-menu.test/api/auth/mfa/challenge", {
        method: "POST",
        body: JSON.stringify({ challengeToken: loginPayload.data.challengeToken, code: "000000" })
      })
    );
    expect(wrongCodeResponse.status).toBe(401);

    const recoveryResponse = await modules.completeMfaChallenge(
      new Request("http://smart-menu.test/api/auth/mfa/challenge", {
        method: "POST",
        body: JSON.stringify({ challengeToken: loginPayload.data.challengeToken, code: confirmation.recoveryCodes[0] })
      })
    );
    expect(recoveryResponse.status).toBe(200);
    expect(await prisma.mfaRecoveryCode.count({ where: { userId: seeded.owner.id, usedAt: { not: null } } })).toBe(1);

    const reusedChallengeResponse = await modules.completeMfaChallenge(
      new Request("http://smart-menu.test/api/auth/mfa/challenge", {
        method: "POST",
        body: JSON.stringify({ challengeToken: loginPayload.data.challengeToken, code: modules.generateTotpCode(setup.secret) })
      })
    );
    expect(reusedChallengeResponse.status).toBe(401);

    const { cookie } = await loginWithCookie("waiter@example.invalid");
    const recoveryCreateResponse = await modules.regenerateRecoveryCodesRoute(
      new Request("http://smart-menu.test/api/auth/mfa/recovery-codes", {
        method: "POST",
        headers: { cookie }
      })
    );
    expect(recoveryCreateResponse.status).toBe(403);

    const deleteResponse = await modules.deleteMfaFactorRoute(
      new Request("http://smart-menu.test/api/auth/mfa/factors", {
        method: "DELETE",
        headers: { cookie: recoveryResponse.headers.get("set-cookie") ?? "" },
        body: JSON.stringify({ factorId: setup.factorId })
      })
    );
    expect(deleteResponse.status).toBe(200);
    expect(await prisma.mfaFactor.count({ where: { userId: seeded.owner.id } })).toBe(0);

    for (let index = 0; index < 5; index += 1) {
      const response = await modules.login(
        new Request("http://smart-menu.test/api/auth/login", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.77" },
          body: JSON.stringify({ email: "owner@example.invalid", password: "wrong-password-123" })
        })
      );
      expect(response.status).toBe(401);
    }
    const limited = await modules.login(
      new Request("http://smart-menu.test/api/auth/login", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.77" },
        body: JSON.stringify({ email: "owner@example.invalid", password: "wrong-password-123" })
      })
    );
    expect(limited.status).toBe(429);
  });

  it("blocks disabled users from login and admin APIs even with an existing session", async () => {
    await seedScenario();
    const { cookie, actor } = await loginWithCookie("owner@example.invalid");
    await prisma.user.update({ where: { id: actor.id }, data: { isActive: false } });

    const loginResponse = await modules.login(
      new Request("http://smart-menu.test/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: "owner@example.invalid", password: "integration-password" })
      })
    );
    expect(loginResponse.status).toBe(401);
    await expect(modules.getAuthActor(new Request("http://smart-menu.test/api/auth/me", { headers: { cookie } }))).resolves.toBeNull();

    const adminResponse = await modules.listAdminUsers(
      new Request("http://smart-menu.test/api/admin/users?restaurantSlug=demo-bistro", { headers: { cookie } })
    );
    expect(adminResponse.status).toBe(401);
  });

  it("updates admin category, table, user, and menu item records with non-secret audit details", async () => {
    const seeded = await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");

    const categoryResponse = await modules.updateAdminCategory(
      new Request("http://smart-menu.test/api/admin/categories", {
        method: "PATCH",
        headers: { cookie },
        body: JSON.stringify({
          sortOrder: 9,
          translations: [
            { locale: "fr", name: "Plats maison" },
            { locale: "en", name: "House mains" },
            { locale: "zh", name: "招牌主菜" }
          ]
        })
      }),
      { params: { categoryId: seeded.category.id } }
    );
    expect(categoryResponse.status).toBe(200);
    const category = await prisma.category.findUniqueOrThrow({ where: { id: seeded.category.id }, include: { translations: true } });
    expect(category.sortOrder).toBe(9);
    expect(category.translations.map((translation) => translation.name)).toContain("Plats maison");

    const tableResponse = await modules.updateAdminTable(
      new Request("http://smart-menu.test/api/admin/tables", {
        method: "PATCH",
        headers: { cookie },
        body: JSON.stringify({
          code: "T01A",
          label: "Table 1A",
          zone: "Salle",
          seats: 4,
          isActive: true
        })
      }),
      { params: { tableId: seeded.table.id } }
    );
    expect(tableResponse.status).toBe(200);
    await expect(prisma.diningTable.findUniqueOrThrow({ where: { id: seeded.table.id } })).resolves.toMatchObject({
      code: "T01A",
      label: "Table 1A",
      zone: "Salle",
      seats: 4,
      isActive: true
    });

    const userResponse = await modules.updateAdminUser(
      new Request("http://smart-menu.test/api/admin/users", {
        method: "PATCH",
        headers: { cookie },
        body: JSON.stringify({
          name: "Floor Lead",
          role: "MANAGER",
          isActive: true,
          newPassword: "new-floor-password-123"
        })
      }),
      { params: { userId: seeded.waiter.id } }
    );
    expect(userResponse.status).toBe(200);
    await expect(prisma.user.findUniqueOrThrow({ where: { id: seeded.waiter.id } })).resolves.toMatchObject({
      name: "Floor Lead",
      role: "MANAGER",
      isActive: true
    });

    const menuResponse = await modules.updateAdminMenuItem(
      new Request("http://smart-menu.test/api/admin/menu-items", {
        method: "PATCH",
        headers: { cookie },
        body: JSON.stringify({
          categoryId: seeded.category.id,
          taxRateId: seeded.taxRate.id,
          basePriceCents: 1450,
          isRecommended: true,
          isSignature: true,
          isNew: false,
          isAlcohol: false,
          isSoldOut: false,
          spiceLevel: 2,
          allergenIds: [seeded.allergen.id],
          tagIds: [seeded.tag.id],
          imageUrl: "https://example.invalid/menu/poulet.jpg",
          translations: [
            { locale: "fr", name: "Poulet maison", description: "Poulet roti maison." },
            { locale: "en", name: "House chicken", description: "House roast chicken." },
            { locale: "zh", name: "招牌烤鸡", description: "餐厅招牌烤鸡。" }
          ]
        })
      }),
      { params: { itemId: seeded.activeItem.id } }
    );
    expect(menuResponse.status).toBe(200);
    const menuItem = await prisma.menuItem.findUniqueOrThrow({
      where: { id: seeded.activeItem.id },
      include: { translations: true, allergens: true, tags: true, images: true }
    });
    expect(menuItem).toMatchObject({ basePriceCents: 1450, isRecommended: true, isSignature: true, spiceLevel: 2 });
    expect(menuItem.images[0]?.url).toBe("https://example.invalid/menu/poulet.jpg");

    const auditResponse = await modules.listAuditLogs(
      new Request("http://smart-menu.test/api/admin/audit-logs?restaurantSlug=demo-bistro", { headers: { cookie } })
    );
    expect(auditResponse.status).toBe(200);
    const auditPayload = (await auditResponse.json()) as { data: { logs: Array<{ action: string; metadata: unknown }> } };
    const actions = auditPayload.data.logs.map((log) => log.action);
    expect(actions).toEqual(expect.arrayContaining(["category.update", "table.update", "user.update", "menu_item.update"]));
    const serialized = JSON.stringify(auditPayload.data.logs);
    expect(serialized).toContain("before");
    expect(serialized).toContain("after");
    expect(serialized).not.toContain("new-floor-password-123");
  });

  it("persists menu compliance review status and rejects full confirmation while review flags remain", async () => {
    const seeded = await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");
    const alcoholTag = await prisma.dietaryTag.create({
      data: {
        code: "alcohol",
        nameFr: "Alcool",
        nameEn: "Alcohol",
        nameZh: "酒精",
        kind: "restriction"
      }
    });
    await prisma.menuItemTag.create({
      data: { menuItemId: seeded.soldOutItem.id, tagId: alcoholTag.id }
    });

    const conflictResponse = await modules.updateComplianceReview(
      new Request("http://smart-menu.test/api/admin/menu-items", {
        method: "PATCH",
        headers: { cookie },
        body: JSON.stringify({
          allergenStatus: "CONFIRMED",
          dietaryTagStatus: "CONFIRMED",
          tvaStatus: "CONFIRMED",
          notes: "Trying to confirm an item that still has an alcohol tag conflict."
        })
      }),
      { params: { itemId: seeded.soldOutItem.id } }
    );
    expect(conflictResponse.status).toBe(409);
    const conflictPayload = (await conflictResponse.json()) as { error: { details?: { flags?: string[] } } };
    expect(conflictPayload.error.details?.flags).toEqual(expect.arrayContaining(["alcohol_tag_without_alcohol_flag"]));

    const reviewResponse = await modules.updateComplianceReview(
      new Request("http://smart-menu.test/api/admin/menu-items", {
        method: "PATCH",
        headers: { cookie },
        body: JSON.stringify({
          allergenStatus: "CONFIRMED",
          dietaryTagStatus: "CONFIRMED",
          tvaStatus: "CONFIRMED",
          notes: "Kitchen and accounting confirmed milk allergen, signature tag, and TVA 10%."
        })
      }),
      { params: { itemId: seeded.activeItem.id } }
    );
    expect(reviewResponse.status).toBe(200);
    const review = await prisma.menuItemComplianceReview.findUniqueOrThrow({
      where: { menuItemId: seeded.activeItem.id },
      include: { reviewedBy: true }
    });
    expect(review).toMatchObject({
      restaurantId: seeded.restaurant.id,
      allergenStatus: "CONFIRMED",
      dietaryTagStatus: "CONFIRMED",
      tvaStatus: "CONFIRMED",
      reviewedByUserId: seeded.owner.id,
      notes: "Kitchen and accounting confirmed milk allergen, signature tag, and TVA 10%."
    });
    expect(review.reviewedAt).toBeTruthy();
    expect(review.reviewedBy?.email).toBe("owner@example.invalid");

    const auditLog = await prisma.auditLog.findFirstOrThrow({
      where: { action: "menu_item.compliance_review", entityId: review.id }
    });
    expect(JSON.stringify(auditLog.metadata)).toContain("allergenStatus");
    expect(JSON.stringify(auditLog.metadata)).not.toContain("integration-password");

    const jsonExportResponse = await modules.exportComplianceReview(
      new Request("http://smart-menu.test/api/admin/menu-review/export?restaurantSlug=demo-bistro&filter=confirmed", {
        headers: { cookie }
      })
    );
    expect(jsonExportResponse.status).toBe(200);
    const jsonExport = (await jsonExportResponse.json()) as {
      data: {
        rows: Array<{
          itemFr: string;
          reviewDecision: string;
          reviewedByEmail: string;
          reviewedAt: string;
          signOff: string;
        }>;
      };
    };
    const exportedActiveItem = jsonExport.data.rows.find((row) => row.itemFr === "Poulet roti");
    expect(exportedActiveItem).toMatchObject({
      reviewDecision: "CONFIRMED",
      reviewedByEmail: "owner@example.invalid"
    });
    expect(exportedActiveItem?.reviewedAt).toBeTruthy();
    expect(exportedActiveItem?.signOff).toContain("Confirmed by Owner");
    expect(jsonExport.data.rows).toHaveLength(1);

    const csvExportResponse = await modules.exportComplianceReview(
      new Request("http://smart-menu.test/api/admin/menu-review/export?restaurantSlug=demo-bistro&format=csv&filter=confirmed", {
        headers: { cookie }
      })
    );
    expect(csvExportResponse.status).toBe(200);
    expect(csvExportResponse.headers.get("content-type")).toContain("text/csv");
    const csvExport = await csvExportResponse.text();
    expect(csvExport).toContain("reviewed by email");
    expect(csvExport).toContain("owner@example.invalid");
    expect(csvExport).toContain("Confirmed by Owner");

    const htmlExportResponse = await modules.exportComplianceReview(
      new Request("http://smart-menu.test/api/admin/menu-review/export?restaurantSlug=demo-bistro&format=html&filter=needs-attention", {
        headers: { cookie }
      })
    );
    expect(htmlExportResponse.status).toBe(200);
    expect(htmlExportResponse.headers.get("content-type")).toContain("text/html");
    const htmlExport = await htmlExportResponse.text();
    expect(htmlExport).toContain("Menu compliance review print package");
    expect(htmlExport).toContain("Plat indisponible");
    expect(htmlExport).not.toContain("Poulet roti");
  });

  it("batch confirms only safe menu review rows and leaves structured conflicts blocked", async () => {
    const seeded = await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");
    const alcoholTag = await prisma.dietaryTag.create({
      data: {
        code: "alcohol",
        nameFr: "Alcool",
        nameEn: "Alcohol",
        nameZh: "酒精",
        kind: "restriction"
      }
    });
    await prisma.menuItemTag.create({
      data: { menuItemId: seeded.soldOutItem.id, tagId: alcoholTag.id }
    });

    const response = await modules.batchConfirmComplianceReview(
      new Request("http://smart-menu.test/api/admin/menu-review/batch-confirm?restaurantSlug=demo-bistro", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({ notes: "Batch reviewed during integration test." })
      })
    );

    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      data: { result: { confirmed: number; blocked: Array<{ menuItemId: string; flags: string[] }> } };
    };
    expect(payload.data.result.confirmed).toBeGreaterThanOrEqual(2);
    expect(payload.data.result.blocked).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          menuItemId: seeded.soldOutItem.id,
          flags: expect.arrayContaining(["alcohol_tag_without_alcohol_flag"])
        })
      ])
    );

    const confirmedReviews = await prisma.menuItemComplianceReview.findMany({
      where: {
        menuItemId: { in: [seeded.activeItem.id, seeded.setMenuItem.id] },
        allergenStatus: "CONFIRMED",
        dietaryTagStatus: "CONFIRMED",
        tvaStatus: "CONFIRMED"
      }
    });
    expect(confirmedReviews).toHaveLength(2);
    await expect(prisma.menuItemComplianceReview.findUnique({ where: { menuItemId: seeded.soldOutItem.id } })).resolves.toBeNull();
    const batchAuditLogs = await prisma.auditLog.findMany({
      where: { action: "menu_item.compliance_review.batch_confirm", restaurantId: seeded.restaurant.id }
    });
    expect(batchAuditLogs).toHaveLength(1);
    expect(batchAuditLogs[0]).toMatchObject({
      entityType: "MenuComplianceReviewBatch",
      entityId: seeded.restaurant.id
    });
    const metadata = batchAuditLogs[0].metadata as {
      confirmed?: number;
      blockedCount?: number;
      confirmedMenuItemIds?: string[];
      blockedSample?: Array<{ menuItemId: string; flags: string[] }>;
    };
    expect(metadata.confirmed).toBeGreaterThanOrEqual(2);
    expect(metadata.blockedCount).toBe(1);
    expect(metadata.confirmedMenuItemIds).toEqual(expect.arrayContaining([seeded.activeItem.id, seeded.setMenuItem.id]));
    expect(metadata.confirmedMenuItemIds).not.toContain(seeded.soldOutItem.id);
    expect(metadata.blockedSample).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          menuItemId: seeded.soldOutItem.id,
          flags: expect.arrayContaining(["alcohol_tag_without_alcohol_flag"])
        })
      ])
    );
  });

  it("dry-runs and applies synthetic Au Gascon pilot decisions with audit evidence", async () => {
    const databaseUrl = testDatabaseUrl!;
    prepareAuGasconFixture(databaseUrl);

    const placeholderDryRun = runAuGasconDecisionCli(databaseUrl, ["--file", placeholderAuGasconDecisionFile, "--json"]);
    expect(placeholderDryRun.status).toBe(1);
    const placeholderPayload = jsonFromCliOutput(placeholderDryRun.stdout);
    expect(placeholderPayload).toMatchObject({
      file: placeholderAuGasconDecisionFile,
      apply: false,
      totalRows: 10
    });
    expect(placeholderPayload.results).toHaveLength(10);
    expect(placeholderPayload.results.every((result) => result.status === "blocked")).toBe(true);
    expect(placeholderPayload.results[0].messages).toEqual(
      expect.arrayContaining([
        "kitchen allergen status must be CONFIRMED before CSV apply",
        "kitchen dietary status must be CONFIRMED before CSV apply",
        "accounting TVA status must be CONFIRMED before CSV apply",
        "technical placeholder rows must be replaced with restaurant reviewer source before apply",
        "price decision still needs accounting review"
      ])
    );

    const syntheticDryRun = runAuGasconDecisionCli(databaseUrl, ["--file", syntheticAuGasconDecisionFile, "--json"]);
    expect(syntheticDryRun.status).toBe(0);
    const dryRunPayload = jsonFromCliOutput(syntheticDryRun.stdout);
    expect(dryRunPayload).toMatchObject({
      file: syntheticAuGasconDecisionFile,
      apply: false,
      totalRows: 10
    });
    expect(dryRunPayload.results.every((result) => result.status === "ready")).toBe(true);

    const syntheticApply = runAuGasconDecisionCli(databaseUrl, ["--file", syntheticAuGasconDecisionFile, "--apply", "--json"]);
    expect(syntheticApply.status).toBe(0);
    const applyPayload = jsonFromCliOutput(syntheticApply.stdout);
    expect(applyPayload).toMatchObject({
      file: syntheticAuGasconDecisionFile,
      apply: true,
      totalRows: 10
    });
    expect(applyPayload.results.every((result) => result.status === "applied")).toBe(true);

    const verificationPrisma = new modules.PrismaClientCtor({
      datasources: { db: { url: databaseUrl } }
    });
    try {
      const skus = applyPayload.results.map((result) => result.sku);
      const reviews = await verificationPrisma.menuItem.findMany({
        where: { sku: { in: skus } },
        include: { complianceReview: true }
      });
      expect(reviews).toHaveLength(10);
      expect(
        reviews.every(
          (item) =>
            item.complianceReview?.allergenStatus === "CONFIRMED" &&
            item.complianceReview.dietaryTagStatus === "CONFIRMED" &&
            item.complianceReview.tvaStatus === "CONFIRMED"
        )
      ).toBe(true);
      expect(reviews.every((item) => item.complianceReview?.notes?.includes("Synthetic test data only") === true)).toBe(true);

      const auditLogs = await verificationPrisma.auditLog.findMany({
        where: {
          action: "menu_item.compliance_review.csv_apply",
          metadata: { path: ["decisionSource"], equals: syntheticAuGasconDecisionFile }
        }
      });
      expect(auditLogs).toHaveLength(10);
      expect(JSON.stringify(auditLogs)).not.toContain("demo-password-replace-before-use");
    } finally {
      await verificationPrisma.$disconnect();
    }
  });

  it("blocks production public menu access when active items are not review-confirmed", async () => {
    const seeded = await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");
    await prisma.modifier.create({
      data: {
        restaurantId: seeded.restaurant.id,
        name: "Dessert au choix",
        type: "single_choice",
        isRequired: true,
        minChoices: 1,
        maxChoices: 1,
        options: { create: [{ name: "Dessert indisponible", isActive: false, priceDeltaCents: 0 }] },
        menuItems: { create: { menuItemId: seeded.activeItem.id } }
      }
    });

    const gateResponse = await modules.getPublishGate(
      new Request("http://smart-menu.test/api/admin/menu-review/publish-gate?restaurantSlug=demo-bistro", {
        headers: { cookie }
      })
    );
    expect(gateResponse.status).toBe(200);
    const gate = (await gateResponse.json()) as {
      data: {
        publishable: boolean;
        pendingItems: number;
        issues: Array<{ code: string; itemFr: string }>;
      };
    };
    expect(gate.data.publishable).toBe(false);
    expect(gate.data.pendingItems).toBeGreaterThan(0);
    expect(gate.data.issues).toEqual(expect.arrayContaining([expect.objectContaining({ code: "review_missing" })]));
    expect(gate.data.issues).toEqual(expect.arrayContaining([expect.objectContaining({ code: "modifier_required_options_unavailable" })]));

    const gateCsvResponse = await modules.getPublishGate(
      new Request("http://smart-menu.test/api/admin/menu-review/publish-gate?restaurantSlug=demo-bistro&format=csv", {
        headers: { cookie }
      })
    );
    expect(gateCsvResponse.status).toBe(200);
    expect(gateCsvResponse.headers.get("content-type")).toContain("text/csv");
    const gateCsv = await gateCsvResponse.text();
    expect(gateCsv).toContain("blocker code");
    expect(gateCsv).toContain("review_missing");
    expect(gateCsv).toContain("modifier_required_options_unavailable");

    const gateHtmlResponse = await modules.getPublishGate(
      new Request("http://smart-menu.test/api/admin/menu-review/publish-gate?restaurantSlug=demo-bistro&format=html", {
        headers: { cookie }
      })
    );
    expect(gateHtmlResponse.status).toBe(200);
    expect(gateHtmlResponse.headers.get("content-type")).toContain("text/html");
    const gateHtml = await gateHtmlResponse.text();
    expect(gateHtml).toContain("Menu publish gate blockers");
    expect(gateHtml).toContain("Restaurant sign-off");
    expect(gateHtml).toContain("modifier_required_options_unavailable");

    const previous = process.env.SMART_MENU_ENFORCE_MENU_REVIEW;
    process.env.SMART_MENU_ENFORCE_MENU_REVIEW = "true";
    try {
      const publicMenuResponse = await modules.getPublicMenuRoute(
        new Request("http://smart-menu.test/api/public/restaurants/demo-bistro/menu?locale=fr"),
        { params: { slug: "demo-bistro" } }
      );
      expect(publicMenuResponse.status).toBe(409);
      const payload = (await publicMenuResponse.json()) as { error: { code: string; details?: { issueCount?: number } } };
      expect(payload.error.code).toBe("MENU_NOT_READY");
      expect(payload.error.details?.issueCount).toBeGreaterThan(0);
    } finally {
      if (previous === undefined) {
        delete process.env.SMART_MENU_ENFORCE_MENU_REVIEW;
      } else {
        process.env.SMART_MENU_ENFORCE_MENU_REVIEW = previous;
      }
    }
  });

  it("blocks menu publication locks until the publish gate passes", async () => {
    await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");

    const response = await modules.createMenuPublicationRoute(
      new Request("http://smart-menu.test/api/admin/menu-review/publications?restaurantSlug=demo-bistro", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({ notes: "Trying to lock before restaurant sign-off." })
      })
    );
    expect(response.status).toBe(409);
    const payload = (await response.json()) as { error: { code: string; details?: { issueCount?: number } } };
    expect(payload.error.code).toBe("MENU_NOT_READY");
    expect(payload.error.details?.issueCount).toBeGreaterThan(0);
    await expect(prisma.menuPublication.count()).resolves.toBe(0);
  });

  it("locks a publishable menu snapshot, lists it, rejects duplicates, and writes audit history", async () => {
    const seeded = await seedScenario();
    const { cookie } = await loginWithCookie("owner@example.invalid");

    await prisma.menuItemTranslation.createMany({
      data: [
        { menuItemId: seeded.soldOutItem.id, locale: "en", name: "Unavailable dish", description: "Sold-out demo item." },
        { menuItemId: seeded.soldOutItem.id, locale: "zh", name: "暂停售罄菜", description: "售罄演示菜品。" }
      ]
    });
    await prisma.menuItemAllergen.createMany({
      data: [
        { menuItemId: seeded.setMenuItem.id, allergenId: seeded.allergen.id },
        { menuItemId: seeded.soldOutItem.id, allergenId: seeded.allergen.id }
      ]
    });
    await prisma.menuItemTag.createMany({
      data: [
        { menuItemId: seeded.setMenuItem.id, tagId: seeded.tag.id },
        { menuItemId: seeded.soldOutItem.id, tagId: seeded.tag.id }
      ]
    });
    await prisma.menuItemComplianceReview.createMany({
      data: [seeded.activeItem.id, seeded.setMenuItem.id, seeded.soldOutItem.id].map((menuItemId) => ({
        restaurantId: seeded.restaurant.id,
        menuItemId,
        allergenStatus: "CONFIRMED",
        dietaryTagStatus: "CONFIRMED",
        tvaStatus: "CONFIRMED",
        reviewedByUserId: seeded.owner.id,
        reviewedAt: new Date()
      }))
    });

    const gateResponse = await modules.getPublishGate(
      new Request("http://smart-menu.test/api/admin/menu-review/publish-gate?restaurantSlug=demo-bistro", {
        headers: { cookie }
      })
    );
    expect(gateResponse.status).toBe(200);
    const gate = (await gateResponse.json()) as { data: { publishable: boolean; activeItems: number; issues: unknown[] } };
    expect(gate.data).toMatchObject({ publishable: true, activeItems: 3 });
    expect(gate.data.issues).toHaveLength(0);

    const createResponse = await modules.createMenuPublicationRoute(
      new Request("http://smart-menu.test/api/admin/menu-review/publications?restaurantSlug=demo-bistro", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({ notes: "Owner, kitchen, and accounting confirmed the first guest menu version." })
      })
    );
    expect(createResponse.status).toBe(200);
    const created = (await createResponse.json()) as {
      data: {
        publication: {
          id: string;
          version: number;
          checksum: string;
          totalItems: number;
          activeItems: number;
          snapshot: { categories: Array<{ items: unknown[] }> };
          gateSummary: { publishable: boolean };
          notes: string;
        };
      };
    };
    expect(created.data.publication).toMatchObject({
      version: 1,
      activeItems: 3,
      totalItems: 3,
      gateSummary: { publishable: true },
      notes: "Owner, kitchen, and accounting confirmed the first guest menu version."
    });
    expect(created.data.publication.checksum).toHaveLength(64);
    expect(created.data.publication.snapshot.categories[0]?.items.length).toBeGreaterThan(0);

    const listResponse = await modules.listMenuPublicationsRoute(
      new Request("http://smart-menu.test/api/admin/menu-review/publications?restaurantSlug=demo-bistro", {
        headers: { cookie }
      })
    );
    expect(listResponse.status).toBe(200);
    const listed = (await listResponse.json()) as {
      data: {
        publications: Array<{ id: string; version: number; checksum: string }>;
        status: {
          currentChecksum: string;
          currentSnapshotLocked: boolean;
          currentPublication: { id: string; version: number; checksum: string } | null;
          latestPublication: { id: string; version: number; checksum: string } | null;
          drift: {
            status: string;
            qrPrintRecommendation: string;
            lockedVersion: number | null;
            counts: { changedItems: number; addedItems: number; removedItems: number };
          };
        };
      };
    };
    expect(listed.data.publications).toEqual([
      expect.objectContaining({
        id: created.data.publication.id,
        version: 1,
        checksum: created.data.publication.checksum
      })
    ]);
    expect(listed.data.status).toMatchObject({
      currentChecksum: created.data.publication.checksum,
      currentSnapshotLocked: true,
      currentPublication: { id: created.data.publication.id, version: 1, checksum: created.data.publication.checksum },
      latestPublication: { id: created.data.publication.id, version: 1, checksum: created.data.publication.checksum },
      drift: {
        status: "current_locked",
        qrPrintRecommendation: "safe_to_print_locked_version",
        lockedVersion: 1,
        counts: { changedItems: 0, addedItems: 0, removedItems: 0 }
      }
    });

    const detailResponse = await modules.getMenuPublicationRoute(
      new Request(
        `http://smart-menu.test/api/admin/menu-review/publications/${created.data.publication.id}?restaurantSlug=demo-bistro&format=snapshot-json`,
        {
          headers: { cookie }
        }
      ),
      { params: { publicationId: created.data.publication.id } }
    );
    expect(detailResponse.status).toBe(200);
    expect(detailResponse.headers.get("content-disposition")).toContain("menu-publication-v1");
    const exported = (await detailResponse.json()) as {
      publication: { id: string; version: number; checksum: string };
      snapshot: { categories: Array<{ items: unknown[] }> };
      gateSummary: { publishable: boolean };
    };
    expect(exported.publication).toMatchObject({
      id: created.data.publication.id,
      version: 1,
      checksum: created.data.publication.checksum
    });
    expect(exported.gateSummary.publishable).toBe(true);
    expect(exported.snapshot.categories[0]?.items.length).toBeGreaterThan(0);

    const evidenceResponse = await modules.getMenuPublicationRoute(
      new Request(
        `http://smart-menu.test/api/admin/menu-review/publications/${created.data.publication.id}?restaurantSlug=demo-bistro&format=evidence-html`,
        {
          headers: { cookie }
        }
      ),
      { params: { publicationId: created.data.publication.id } }
    );
    expect(evidenceResponse.status).toBe(200);
    expect(evidenceResponse.headers.get("content-type")).toContain("text/html");
    expect(evidenceResponse.headers.get("content-disposition")).toContain("menu-publication-v1");
    const evidenceHtml = await evidenceResponse.text();
    expect(evidenceHtml).toContain("Locked menu publication evidence");
    expect(evidenceHtml).toContain(created.data.publication.checksum);
    expect(evidenceHtml).toContain("Owner / manager");

    const duplicateResponse = await modules.createMenuPublicationRoute(
      new Request("http://smart-menu.test/api/admin/menu-review/publications?restaurantSlug=demo-bistro", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({})
      })
    );
    expect(duplicateResponse.status).toBe(409);
    const duplicate = (await duplicateResponse.json()) as { error: { code: string; details?: { version?: number } } };
    expect(duplicate.error).toMatchObject({ code: "CONFLICT", details: { version: 1 } });

    const auditLog = await prisma.auditLog.findFirstOrThrow({
      where: { action: "menu_publication.create", entityId: created.data.publication.id }
    });
    expect(JSON.stringify(auditLog.metadata)).toContain(created.data.publication.checksum);
    expect(JSON.stringify(auditLog.metadata)).not.toContain("integration-password");
  });
});
