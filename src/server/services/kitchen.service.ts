import { db } from "@/lib/db";
import type { Actor } from "@/lib/permissions";
import { canUpdateKitchenStatus } from "@/lib/permissions";
import { assertActorCanAccessRestaurant } from "@/server/auth/guards";
import { DomainError } from "@/server/services/order.service";
import { updateOrderItemStatus, updateOrderStatus } from "@/server/services/order.service";

export async function listKitchenOrders(restaurantId: string) {
  return db.order.findMany({
    where: {
      restaurantId,
      status: { in: ["ACCEPTED", "PREPARING", "READY"] }
    },
    include: { items: true, table: true, kitchenTickets: true },
    orderBy: { createdAt: "asc" }
  });
}

export async function markOrderPreparing(orderId: string, actor?: Actor) {
  await assertKitchenOrderScope(orderId, actor);
  return updateOrderStatus(orderId, "PREPARING", actor);
}

export async function markOrderReady(orderId: string, actor?: Actor) {
  await assertKitchenOrderScope(orderId, actor);
  return updateOrderStatus(orderId, "READY", actor);
}

export async function markItemReady(orderItemId: string, actor?: Actor) {
  await assertKitchenOrderItemScope(orderItemId, actor, "READY");
  return updateOrderItemStatus(orderItemId, "READY", actor);
}

export async function updateKitchenItemStatus(orderItemId: string, status: string, actor?: Actor) {
  if (!["PREPARING", "READY", "SERVED", "CANCELLED"].includes(status)) {
    throw new DomainError("VALIDATION_ERROR", "Invalid kitchen item status");
  }
  await assertKitchenOrderItemScope(orderItemId, actor, status);
  return updateOrderItemStatus(orderItemId, status as "PREPARING" | "READY" | "SERVED" | "CANCELLED", actor);
}

async function assertKitchenOrderScope(orderId: string, actor?: Actor) {
  if (!actor || !canUpdateKitchenStatus(actor.role)) {
    throw new DomainError("FORBIDDEN", "Actor cannot update kitchen status");
  }
  const order = await db.order.findUnique({ where: { id: orderId }, select: { restaurantId: true } });
  if (!order) throw new DomainError("NOT_FOUND", "Order not found");
  assertActorCanAccessRestaurant(actor, order.restaurantId);
}

const itemParentStatusAllowlist: Record<string, string[]> = {
  PREPARING: ["ACCEPTED", "PREPARING"],
  READY: ["ACCEPTED", "PREPARING", "READY"],
  SERVED: ["READY", "SERVED"],
  CANCELLED: ["SUBMITTED", "ACCEPTED", "PREPARING", "READY"]
};

async function assertKitchenOrderItemScope(orderItemId: string, actor?: Actor, nextStatus?: string) {
  if (!actor || !canUpdateKitchenStatus(actor.role)) {
    throw new DomainError("FORBIDDEN", "Actor cannot update kitchen item status");
  }
  const item = await db.orderItem.findUnique({
    where: { id: orderItemId },
    select: { status: true, order: { select: { restaurantId: true, status: true } } }
  });
  if (!item) throw new DomainError("NOT_FOUND", "Order item not found");
  assertActorCanAccessRestaurant(actor, item.order.restaurantId);
  if (["SERVED", "CANCELLED", "UNAVAILABLE"].includes(item.status)) {
    throw new DomainError("INVALID_STATUS_TRANSITION", `Cannot move order item from ${item.status}`);
  }
  if (nextStatus && !itemParentStatusAllowlist[nextStatus]?.includes(item.order.status)) {
    throw new DomainError("INVALID_STATUS_TRANSITION", `Cannot move order item to ${nextStatus} while order is ${item.order.status}`);
  }
}
