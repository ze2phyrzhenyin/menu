import { randomUUID } from "node:crypto";
import type { UserRole } from "@prisma/client";
import { db } from "@/lib/db";
import { createOrder, updateOrderStatus } from "@/server/services/order.service";
import {
  AU_GASCON_DEMO_TABLES,
  AU_GASCON_ORDER_SCENARIOS,
  type AuGasconTableCode
} from "./au-gascon-test-data-fixtures";

const MARKER = "[Au Gascon local test data]";
const now = new Date();

const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
const minutesFromNow = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

type Actor = { id: string; role: UserRole };
type SessionDTO = {
  id: string;
  tableId: string;
  tableCode: string;
  tableLabel: string;
  sessionToken: string;
};

async function createOrRestoreSession(restaurantId: string, tableCode: AuGasconTableCode): Promise<SessionDTO> {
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

  const sessionEntries = await Promise.all(AU_GASCON_DEMO_TABLES.map((table) => createOrRestoreSession(restaurant.id, table.code)));
  const sessions = Object.fromEntries(sessionEntries.map((session) => [session.tableCode, session])) as Record<AuGasconTableCode, SessionDTO>;

  await Promise.all([
    db.tableSession.update({ where: { id: sessions.T01.id }, data: { status: "OPEN", openedAt: minutesAgo(135), expiresAt: minutesFromNow(360) } }),
    db.tableSession.update({ where: { id: sessions.T02.id }, data: { status: "OPEN", openedAt: minutesAgo(55), expiresAt: minutesFromNow(360) } }),
    db.tableSession.update({ where: { id: sessions.T03.id }, data: { status: "OPEN", openedAt: minutesAgo(75), expiresAt: minutesFromNow(360) } }),
    db.tableSession.update({ where: { id: sessions.T04.id }, data: { status: "OPEN", openedAt: minutesAgo(44), expiresAt: minutesFromNow(360) } }),
    db.tableSession.update({ where: { id: sessions.T05.id }, data: { status: "OPEN", openedAt: minutesAgo(96), expiresAt: minutesFromNow(360) } }),
    db.tableSession.update({ where: { id: sessions.BAR01.id }, data: { status: "OPEN", openedAt: minutesAgo(64), expiresAt: minutesFromNow(360) } }),
    db.tableSession.update({ where: { id: sessions.TER01.id }, data: { status: "OPEN", openedAt: minutesAgo(42), expiresAt: minutesFromNow(360) } }),
    db.tableSession.update({ where: { id: sessions.TER02.id }, data: { status: "OPEN", openedAt: minutesAgo(88), expiresAt: minutesFromNow(360) } }),
    db.tableSession.update({ where: { id: sessions.VIP01.id }, data: { status: "OPEN", openedAt: minutesAgo(128), expiresAt: minutesFromNow(360) } })
  ]);

  const items = await db.menuItem.findMany({
    where: { restaurantId: restaurant.id, isActive: true, isSoldOut: false, modifiers: { none: {} } },
    include: { translations: true },
    orderBy: [{ isRecommended: "desc" }, { sortOrder: "asc" }],
    take: 32
  });
  const requiredItemCount = Math.max(...AU_GASCON_ORDER_SCENARIOS.flatMap((scenario) => scenario.itemIndexes)) + 1;
  if (items.length < requiredItemCount) {
    throw new Error(`Need at least ${requiredItemCount} active Au Gascon menu items without required modifiers; found ${items.length}.`);
  }

  const created: Array<{ code: string; status: string; table: string; totalCents: number }> = [];

  for (const [index, scenario] of AU_GASCON_ORDER_SCENARIOS.entries()) {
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
      await updateOrderStatus(order.id, nextStatus, actor, scenario.reason);
    }

    const finalOrder = await db.order.update({
      where: { id: order.id },
      data: {
        submittedAt: minutesAgo(scenario.submittedAgeMinutes),
        createdAt: minutesAgo(scenario.submittedAgeMinutes),
        updatedAt: minutesAgo(scenario.updatedAgeMinutes),
        acceptedAt: scenario.acceptedAgeMinutes === undefined ? undefined : minutesAgo(scenario.acceptedAgeMinutes),
        servedAt: scenario.transitions.includes("SERVED") ? minutesAgo(scenario.updatedAgeMinutes) : undefined,
        rejectedAt: scenario.transitions.includes("REJECTED") ? minutesAgo(scenario.updatedAgeMinutes) : undefined,
        cancelledAt: scenario.transitions.includes("CANCELLED") ? minutesAgo(scenario.updatedAgeMinutes) : undefined
      },
      include: { table: true }
    });
    await db.orderItem.updateMany({ where: { orderId: order.id }, data: { status: scenario.finalItemStatus } });
    await db.kitchenTicket.updateMany({ where: { orderId: order.id }, data: { status: scenario.ticketStatus } });

    created.push({ code: finalOrder.orderCode, status: finalOrder.status, table: finalOrder.table.code, totalCents: finalOrder.grandTotalCents });
  }

  await Promise.all([
    db.tableSession.update({ where: { id: sessions.T05.id }, data: { status: "CLOSED", closedAt: minutesAgo(5), expiresAt: minutesFromNow(60) } }),
    db.tableSession.update({ where: { id: sessions.BAR01.id }, data: { status: "EXPIRED", expiresAt: minutesAgo(10) } })
  ]);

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
