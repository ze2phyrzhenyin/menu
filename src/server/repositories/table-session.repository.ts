import type { OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";

const TABLE_SESSION_TTL_MINUTES = 6 * 60;
const ACTIVE_ORDER_STATUSES: OrderStatus[] = ["SUBMITTED", "ACCEPTED", "PREPARING", "READY"];

function tableSessionExpiresAt(now = new Date()) {
  return new Date(now.getTime() + TABLE_SESSION_TTL_MINUTES * 60_000);
}

export async function findActiveSession(restaurantSlug: string, tableCode: string) {
  return db.tableSession.findFirst({
    where: {
      status: "OPEN",
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      restaurant: { slug: restaurantSlug, isActive: true },
      table: { code: tableCode, isActive: true }
    },
    include: { restaurant: true, table: true }
  });
}

export async function findActiveTable(restaurantSlug: string, tableCode: string) {
  return db.diningTable.findFirst({
    where: { code: tableCode, restaurant: { slug: restaurantSlug, isActive: true }, isActive: true },
    include: { restaurant: true }
  });
}

export async function createSession(restaurantSlug: string, tableCode: string, sessionToken: string) {
  const table = await findActiveTable(restaurantSlug, tableCode);
  if (!table) return null;
  const session = await db.tableSession.create({
    data: {
      restaurantId: table.restaurantId,
      tableId: table.id,
      sessionToken,
      status: "OPEN",
      expiresAt: tableSessionExpiresAt()
    },
    include: { restaurant: true, table: true }
  });
  await db.qRCode.updateMany({
    where: { restaurantId: table.restaurantId, tableId: table.id, status: "ACTIVE" },
    data: { lastUsedAt: new Date() }
  });
  return session;
}

export async function findSessionByToken(sessionToken: string) {
  return db.tableSession.findUnique({
    where: { sessionToken },
    include: { restaurant: true, table: true }
  });
}

export async function findTableSessionScope(sessionId: string) {
  return db.tableSession.findUnique({
    where: { id: sessionId },
    select: { restaurantId: true, status: true }
  });
}

export async function listOpenTableSessions(restaurantId: string) {
  return db.tableSession.findMany({
    where: { restaurantId, status: "OPEN" },
    include: {
      table: true,
      orders: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderCode: true,
          status: true,
          submittedAt: true,
          updatedAt: true
        }
      }
    },
    orderBy: { openedAt: "asc" },
    take: 100
  });
}

export async function closeSession(sessionId: string, staffId?: string) {
  return db.tableSession.update({
    where: { id: sessionId },
    data: {
      status: "CLOSED",
      closedByStaffId: staffId,
      closedAt: new Date()
    }
  });
}

export async function countActiveOrdersForSession(sessionId: string) {
  return db.order.count({
    where: {
      tableSessionId: sessionId,
      status: { in: ACTIVE_ORDER_STATUSES }
    }
  });
}

export const findOpenTableSession = findSessionByToken;
export const tableSessionTtlMinutes = TABLE_SESSION_TTL_MINUTES;
