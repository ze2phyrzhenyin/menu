import { randomUUID } from "node:crypto";
import type { KitchenTicketStatus, OrderItemStatus, OrderStatus, UserRole } from "@prisma/client";
import { db } from "@/lib/db";
import { createOrder, updateOrderStatus } from "@/server/services/order.service";

const MARKER = "[Au Gascon local test data]";
const now = new Date();

const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
const minutesFromNow = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

type Actor = { id: string; role: UserRole };
type TableCode = "T01" | "T02" | "TER01";
type Locale = "fr" | "en" | "zh";

type SessionDTO = {
  id: string;
  tableId: string;
  tableCode: string;
  tableLabel: string;
  sessionToken: string;
};

type Scenario = {
  label: string;
  tableCode: TableCode;
  locale: Locale;
  itemIndexes: number[];
  quantities: number[];
  transitions: OrderStatus[];
  finalItemStatus: OrderItemStatus;
  ticketStatus: KitchenTicketStatus;
  submittedAgeMinutes: number;
  acceptedAgeMinutes?: number;
  updatedAgeMinutes: number;
  note: string;
  itemNote?: string;
};

async function createOrRestoreSession(restaurantId: string, tableCode: TableCode): Promise<SessionDTO> {
  const existing = await db.tableSession.findFirst({
    where: {
      restaurantId,
      status: "OPEN",
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      table: { code: tableCode, isActive: true }
    },
    include: { table: true }
  });
  if (existing) {
    return {
      id: existing.id,
      tableId: existing.tableId,
      tableCode: existing.table.code,
      tableLabel: existing.table.label,
      sessionToken: existing.sessionToken
    };
  }

  const table = await db.diningTable.findFirst({ where: { restaurantId, code: tableCode, isActive: true } });
  if (!table) throw new Error(`Missing active table ${tableCode} for Au Gascon.`);

  const created = await db.tableSession.create({
    data: {
      restaurantId,
      tableId: table.id,
      sessionToken: `tbl_${randomUUID()}`,
      status: "OPEN",
      expiresAt: minutesFromNow(360)
    },
    include: { table: true }
  });
  await db.qRCode.updateMany({ where: { restaurantId, tableId: table.id, status: "ACTIVE" }, data: { lastUsedAt: now } });

  return {
    id: created.id,
    tableId: created.tableId,
    tableCode: created.table.code,
    tableLabel: created.table.label,
    sessionToken: created.sessionToken
  };
}

async function main() {
  const restaurant = await db.restaurant.findUnique({ where: { slug: "au-gascon" } });
  if (!restaurant) throw new Error("Au Gascon restaurant is missing. Run e2e/prepare-au-gascon-e2e.ts first.");

  const oldOrders = await db.order.findMany({
    where: { restaurantId: restaurant.id, customerNote: { startsWith: MARKER } },
    select: { id: true }
  });
  if (oldOrders.length > 0) {
    await db.order.deleteMany({ where: { id: { in: oldOrders.map((order) => order.id) } } });
  }

  const [waiter, kitchen] = await Promise.all([
    db.user.findUnique({ where: { email: "au-waiter@example.invalid" } }),
    db.user.findUnique({ where: { email: "au-kitchen@example.invalid" } })
  ]);
  const waiterActor: Actor | undefined = waiter ? { id: waiter.id, role: waiter.role } : undefined;
  const kitchenActor: Actor | undefined = kitchen ? { id: kitchen.id, role: kitchen.role } : waiterActor;

  const sessions = {
    T01: await createOrRestoreSession(restaurant.id, "T01"),
    T02: await createOrRestoreSession(restaurant.id, "T02"),
    TER01: await createOrRestoreSession(restaurant.id, "TER01")
  };

  await Promise.all([
    db.tableSession.update({ where: { id: sessions.T01.id }, data: { status: "OPEN", openedAt: minutesAgo(135), expiresAt: minutesFromNow(360) } }),
    db.tableSession.update({ where: { id: sessions.T02.id }, data: { status: "OPEN", openedAt: minutesAgo(55), expiresAt: minutesFromNow(360) } }),
    db.tableSession.update({ where: { id: sessions.TER01.id }, data: { status: "OPEN", openedAt: minutesAgo(42), expiresAt: minutesFromNow(360) } })
  ]);

  const items = await db.menuItem.findMany({
    where: { restaurantId: restaurant.id, isActive: true, isSoldOut: false, modifiers: { none: {} } },
    include: { translations: true },
    orderBy: [{ isRecommended: "desc" }, { sortOrder: "asc" }],
    take: 16
  });
  if (items.length < 8) throw new Error(`Need at least 8 active Au Gascon menu items without required modifiers; found ${items.length}.`);

  const scenarios: Scenario[] = [
    {
      label: "A1待接单",
      tableCode: "T01",
      locale: "fr",
      itemIndexes: [0, 2],
      quantities: [1, 1],
      transitions: [],
      finalItemStatus: "PENDING",
      ticketStatus: "OPEN",
      submittedAgeMinutes: 16,
      updatedAgeMinutes: 16,
      note: "Client demande une carafe d'eau. Priorite test: attente acceptation.",
      itemNote: "Servir sauce a part."
    },
    {
      label: "B2已接单待厨房",
      tableCode: "T02",
      locale: "en",
      itemIndexes: [4, 10],
      quantities: [2, 1],
      transitions: ["ACCEPTED"],
      finalItemStatus: "ACCEPTED",
      ticketStatus: "OPEN",
      submittedAgeMinutes: 18,
      acceptedAgeMinutes: 12,
      updatedAgeMinutes: 12,
      note: "Accepted by waiter; kitchen has not started yet."
    },
    {
      label: "C3制作中",
      tableCode: "TER01",
      locale: "zh",
      itemIndexes: [5, 11],
      quantities: [1, 2],
      transitions: ["ACCEPTED", "PREPARING"],
      finalItemStatus: "PREPARING",
      ticketStatus: "IN_PROGRESS",
      submittedAgeMinutes: 39,
      acceptedAgeMinutes: 35,
      updatedAgeMinutes: 30,
      note: "露台客人，测试厨房制作超时提醒。",
      itemNote: "甜点稍后出。"
    },
    {
      label: "D4待上菜",
      tableCode: "T01",
      locale: "fr",
      itemIndexes: [6, 3],
      quantities: [1, 1],
      transitions: ["ACCEPTED", "PREPARING", "READY"],
      finalItemStatus: "READY",
      ticketStatus: "READY",
      submittedAgeMinutes: 31,
      acceptedAgeMinutes: 27,
      updatedAgeMinutes: 18,
      note: "Commande prete, test service salle."
    },
    {
      label: "E5已上菜历史",
      tableCode: "T02",
      locale: "en",
      itemIndexes: [8, 1],
      quantities: [1, 1],
      transitions: ["ACCEPTED", "PREPARING", "READY", "SERVED"],
      finalItemStatus: "SERVED",
      ticketStatus: "CLOSED",
      submittedAgeMinutes: 68,
      acceptedAgeMinutes: 62,
      updatedAgeMinutes: 8,
      note: "Served test order for history and totals."
    }
  ];

  const created: Array<{ code: string; status: string; table: string; totalCents: number }> = [];

  for (const [index, scenario] of scenarios.entries()) {
    const session = sessions[scenario.tableCode];
    const result = await createOrder({
      restaurantSlug: "au-gascon",
      tableCode: scenario.tableCode,
      sessionToken: session.sessionToken,
      clientRequestId: `manual-au-gascon-${Date.now()}-${index}`,
      locale: scenario.locale,
      customerNote: `${MARKER} ${scenario.label}: ${scenario.note}`,
      items: scenario.itemIndexes.map((itemIndex, itemPosition) => ({
        menuItemId: items[itemIndex].id,
        quantity: scenario.quantities[itemPosition] ?? 1,
        modifiers: [],
        customerNote: itemPosition === 0 ? scenario.itemNote : undefined
      }))
    });

    const order = await db.order.findFirstOrThrow({
      where: { restaurantId: restaurant.id, orderCode: result.orderCode },
      include: { items: true }
    });

    for (const nextStatus of scenario.transitions) {
      const actor = nextStatus === "PREPARING" || nextStatus === "READY" ? kitchenActor : waiterActor;
      await updateOrderStatus(order.id, nextStatus, actor);
    }

    const finalOrder = await db.order.update({
      where: { id: order.id },
      data: {
        submittedAt: minutesAgo(scenario.submittedAgeMinutes),
        createdAt: minutesAgo(scenario.submittedAgeMinutes),
        updatedAt: minutesAgo(scenario.updatedAgeMinutes),
        acceptedAt: scenario.acceptedAgeMinutes === undefined ? undefined : minutesAgo(scenario.acceptedAgeMinutes),
        servedAt: scenario.transitions.includes("SERVED") ? minutesAgo(scenario.updatedAgeMinutes) : undefined
      },
      include: { table: true }
    });
    await db.orderItem.updateMany({ where: { orderId: order.id }, data: { status: scenario.finalItemStatus } });
    await db.kitchenTicket.updateMany({ where: { orderId: order.id }, data: { status: scenario.ticketStatus } });

    created.push({ code: finalOrder.orderCode, status: finalOrder.status, table: finalOrder.table.code, totalCents: finalOrder.grandTotalCents });
  }

  const summary = await db.order.groupBy({
    by: ["status"],
    where: { restaurantId: restaurant.id, customerNote: { startsWith: MARKER } },
    _count: { _all: true }
  });

  console.log(JSON.stringify({ restaurant: restaurant.slug, removedOldOrders: oldOrders.length, created, summary }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
