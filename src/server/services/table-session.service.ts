import { randomUUID } from "node:crypto";
import {
  closeSession,
  countActiveOrdersForSession,
  createSession,
  findActiveSession,
  findSessionByToken,
  listOpenTableSessions
} from "@/server/repositories/table-session.repository";
import { DomainError } from "@/server/services/order.service";
import type { TableSessionDTO } from "@/types/public-menu";

const ACTIVE_ORDER_STATUSES = new Set(["SUBMITTED", "ACCEPTED", "PREPARING", "READY"]);

function toTableSessionDTO(session: {
  id: string;
  tableId: string;
  sessionToken: string;
  status: string;
  expiresAt?: Date | null;
  table: { code: string; label: string };
}): TableSessionDTO {
  return {
    id: session.id,
    tableId: session.tableId,
    tableCode: session.table.code,
    tableLabel: session.table.label,
    sessionToken: session.sessionToken,
    status: session.status,
    expiresAt: session.expiresAt?.toISOString() ?? null
  };
}

export async function createOrRestoreTableSession(restaurantSlug: string, tableCode: string) {
  const existing = await findActiveSession(restaurantSlug, tableCode);
  if (existing) return toTableSessionDTO(existing);
  const created = await createSession(restaurantSlug, tableCode, `tbl_${randomUUID()}`);
  if (!created) {
    throw new DomainError("NOT_FOUND", "Restaurant table not found or inactive");
  }
  return toTableSessionDTO(created);
}

export async function closeTableSession(sessionId: string, staffId?: string, options: { allowActiveOrders?: boolean } = {}) {
  if (!options.allowActiveOrders) {
    const activeOrderCount = await countActiveOrdersForSession(sessionId);
    if (activeOrderCount > 0) {
      throw new DomainError("CONFLICT", "Table session still has active orders", { activeOrderCount });
    }
  }
  return closeSession(sessionId, staffId);
}

export async function listOpenTableSessionsForAdmin(restaurantId: string, now = new Date()) {
  const sessions = await listOpenTableSessions(restaurantId);

  return sessions.map((session) => {
    const activeOrders = session.orders.filter((order) => ACTIVE_ORDER_STATUSES.has(order.status));
    const ageMinutes = Math.max(0, Math.floor((now.getTime() - session.openedAt.getTime()) / 60_000));
    const expired = Boolean(session.expiresAt && session.expiresAt.getTime() <= now.getTime());
    const latestOrder = session.orders[0] ?? null;
    return {
      id: session.id,
      status: session.status,
      openedAt: session.openedAt.toISOString(),
      expiresAt: session.expiresAt?.toISOString() ?? null,
      ageMinutes,
      needsAttention: expired || ageMinutes >= 120 || activeOrders.length > 0,
      table: {
        id: session.table.id,
        code: session.table.code,
        label: session.table.label,
        zone: session.table.zone
      },
      orderCount: session.orders.length,
      activeOrderCount: activeOrders.length,
      latestOrder: latestOrder
        ? {
            id: latestOrder.id,
            orderCode: latestOrder.orderCode,
            status: latestOrder.status,
            submittedAt: latestOrder.submittedAt?.toISOString() ?? null,
            updatedAt: latestOrder.updatedAt.toISOString()
          }
        : null
    };
  });
}

export async function assertSessionCanOrder(sessionToken: string) {
  const session = await findSessionByToken(sessionToken);
  if (!session) {
    throw new DomainError("TABLE_SESSION_CLOSED", "Table session not found or closed");
  }
  if (session.status !== "OPEN") {
    throw new DomainError("TABLE_SESSION_CLOSED", "Table session is not open");
  }
  if (session.expiresAt && session.expiresAt.getTime() <= Date.now()) {
    throw new DomainError("TABLE_SESSION_CLOSED", "Table session has expired");
  }
  if (!session.table.isActive || !session.restaurant.isActive) {
    throw new DomainError("TABLE_SESSION_CLOSED", "Table or restaurant is inactive");
  }
  return session;
}

export const validateOpenTableSession = assertSessionCanOrder;
