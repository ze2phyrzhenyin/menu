import type { OrderStatus } from "@prisma/client";
import { ORDER_STATUSES } from "@/lib/constants";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/permissions";
import { canAcceptOrders, canRejectOrders, canToggleSoldOut } from "@/lib/permissions";
import { assertActorCanAccessRestaurant } from "@/server/auth/guards";
import { DomainError, updateOrderStatus } from "@/server/services/order.service";
import { resolveRestaurantId } from "@/server/services/restaurant.service";

const visibleOrderStatuses: OrderStatus[] = ["SUBMITTED", "ACCEPTED", "PREPARING", "READY"];
const MINUTE_MS = 60_000;
const STAFF_ACCEPT_WARN_MINUTES = 10;
const READY_SERVE_WARN_MINUTES = 15;
const KITCHEN_START_WARN_MINUTES = 8;
const KITCHEN_PREPARE_WARN_MINUTES = 25;
const TABLE_SESSION_WARN_MINUTES = 120;
const orderStatusValues = new Set<string>(ORDER_STATUSES);

function parseStaffOrderStatuses(input?: string | null): OrderStatus[] | undefined {
  const statuses = input
    ?.split(",")
    .map((status) => status.trim())
    .filter(Boolean);
  if (!statuses || statuses.length === 0) return undefined;
  const invalid = statuses.filter((status) => !orderStatusValues.has(status));
  if (invalid.length > 0) {
    throw new DomainError("VALIDATION_ERROR", "Invalid order status filter", { invalid });
  }
  return statuses as OrderStatus[];
}

export function minutesSince(value: Date | string | null | undefined, now = new Date()) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / MINUTE_MS));
}

export function operationalAlertForOrder(input: {
  status: OrderStatus;
  submittedAt?: Date | string | null;
  acceptedAt?: Date | string | null;
  updatedAt?: Date | string | null;
  tableSessionOpenedAt?: Date | string | null;
  tableSessionStatus?: string | null;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const submittedAgeMinutes = minutesSince(input.submittedAt, now);
  const acceptedAgeMinutes = minutesSince(input.acceptedAt ?? input.submittedAt, now);
  const updatedAgeMinutes = minutesSince(input.updatedAt, now);
  const tableSessionAgeMinutes = minutesSince(input.tableSessionOpenedAt, now);
  const messages: string[] = [];

  if (input.status === "SUBMITTED" && submittedAgeMinutes !== null && submittedAgeMinutes >= STAFF_ACCEPT_WARN_MINUTES) {
    messages.push(`Waiting for staff acceptance for ${submittedAgeMinutes} min`);
  }
  if (input.status === "ACCEPTED" && acceptedAgeMinutes !== null && acceptedAgeMinutes >= KITCHEN_START_WARN_MINUTES) {
    messages.push(`Kitchen has not started after ${acceptedAgeMinutes} min`);
  }
  if (input.status === "PREPARING" && updatedAgeMinutes !== null && updatedAgeMinutes >= KITCHEN_PREPARE_WARN_MINUTES) {
    messages.push(`Preparing for ${updatedAgeMinutes} min`);
  }
  if (input.status === "READY" && updatedAgeMinutes !== null && updatedAgeMinutes >= READY_SERVE_WARN_MINUTES) {
    messages.push(`Ready for service for ${updatedAgeMinutes} min`);
  }
  if (input.tableSessionStatus === "OPEN" && tableSessionAgeMinutes !== null && tableSessionAgeMinutes >= TABLE_SESSION_WARN_MINUTES) {
    messages.push(`Table session open for ${tableSessionAgeMinutes} min`);
  }

  return {
    submittedAgeMinutes,
    acceptedAgeMinutes,
    updatedAgeMinutes,
    tableSessionAgeMinutes,
    needsAttention: messages.length > 0,
    messages
  };
}

export async function listStaffOrders(input: {
  restaurantId?: string | null;
  restaurantSlug?: string | null;
  status?: string | null;
  view?: "staff" | "kitchen" | null;
}) {
  const restaurantId = await resolveRestaurantId(input);
  const requestedStatuses = parseStaffOrderStatuses(input.status);
  const statuses =
    requestedStatuses && requestedStatuses.length > 0
      ? requestedStatuses
      : input.view === "kitchen"
        ? (["ACCEPTED", "PREPARING", "READY"] as OrderStatus[])
        : visibleOrderStatuses;

  const orders = await db.order.findMany({
    where: { restaurantId, status: { in: statuses } },
    include: {
      table: true,
      tableSession: true,
      items: {
        include: {
          modifiers: true,
          menuItem: {
            include: {
              allergens: { include: { allergen: true } }
            }
          }
        }
      }
    },
    orderBy: { createdAt: "asc" },
    take: 100
  });
  return orders.map((order) => {
    const alert = operationalAlertForOrder({
      status: order.status,
      submittedAt: order.submittedAt ?? order.createdAt,
      acceptedAt: order.acceptedAt,
      updatedAt: order.updatedAt,
      tableSessionOpenedAt: order.tableSession?.openedAt,
      tableSessionStatus: order.tableSession?.status
    });

    return {
      id: order.id,
      orderCode: order.orderCode,
      status: order.status,
      paymentStatus: order.paymentStatus,
      tableSessionId: order.tableSessionId,
      tableSessionStatus: order.tableSession?.status ?? null,
      tableSessionOpenedAt: order.tableSession?.openedAt.toISOString() ?? null,
      tableSessionAgeMinutes: alert.tableSessionAgeMinutes,
      tableCode: order.table.code,
      tableLabel: order.table.label,
      customerNote: order.customerNote,
      submittedAt: order.submittedAt?.toISOString() ?? order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      ageMinutes: alert.submittedAgeMinutes,
      needsAttention: alert.needsAttention,
      attentionMessages: alert.messages,
      grandTotalCents: order.grandTotalCents,
      currency: order.currency,
      items: order.items.map((item) => ({
        id: item.id,
        name: item.itemNameSnapshot,
        quantity: item.quantity,
        status: item.status,
        customerNote: item.customerNote,
        kitchenNote: item.kitchenNote,
        modifiers: item.modifiers.map((modifier) => ({
          name: modifier.nameSnapshot,
          priceDeltaCents: modifier.priceDeltaCentsAtOrder
        })),
        allergens:
          item.menuItem?.allergens.map(({ allergen }) => ({
            code: allergen.code,
            nameFr: allergen.nameFr,
            nameEn: allergen.nameEn,
            nameZh: allergen.nameZh
          })) ?? []
      }))
    };
  });
}

async function assertOrderScope(orderId: string, actor: Actor) {
  const order = await db.order.findUnique({ where: { id: orderId }, select: { restaurantId: true } });
  if (!order) throw new DomainError("NOT_FOUND", "Order not found");
  assertActorCanAccessRestaurant(actor, order.restaurantId);
}

async function assertMenuItemScope(itemId: string, actor: Actor) {
  const item = await db.menuItem.findUnique({ where: { id: itemId }, select: { restaurantId: true } });
  if (!item) throw new DomainError("NOT_FOUND", "Menu item not found");
  assertActorCanAccessRestaurant(actor, item.restaurantId);
}

export async function acceptOrder(orderId: string, actor: Actor) {
  if (!canAcceptOrders(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot accept orders");
  await assertOrderScope(orderId, actor);
  return updateOrderStatus(orderId, "ACCEPTED", actor);
}

export async function rejectOrder(orderId: string, reason: string, actor: Actor) {
  if (!canRejectOrders(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot reject orders");
  await assertOrderScope(orderId, actor);
  return updateOrderStatus(orderId, "REJECTED", actor, reason);
}

export async function markOrderServed(orderId: string, actor: Actor) {
  if (!canAcceptOrders(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot mark orders served");
  await assertOrderScope(orderId, actor);
  return updateOrderStatus(orderId, "SERVED", actor);
}

export async function updateMenuItemAvailability(itemId: string, input: { isSoldOut?: boolean; isActive?: boolean }, actor: Actor) {
  if (!canToggleSoldOut(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot update menu availability");
  await assertMenuItemScope(itemId, actor);
  return db.menuItem.update({
    where: { id: itemId },
    data: input
  });
}
