import { Prisma, type OrderItemStatus, type OrderStatus, type PaymentStatus } from "@prisma/client";
import { db } from "@/lib/db";

export interface CreateOrderItemRecord {
  menuItemId: string;
  quantity: number;
  itemNameSnapshot: string;
  unitPriceCentsAtOrder: number;
  taxRateAtOrder: string;
  taxAmountCents: number;
  totalPriceCents: number;
  customerNote?: string;
  modifiers?: Array<{
    modifierOptionId?: string;
    nameSnapshot: string;
    priceDeltaCentsAtOrder: number;
  }>;
}

export interface CreateOrderRecordInput {
  restaurantId: string;
  tableId: string;
  tableSessionId: string;
  orderCode: string;
  clientRequestId?: string;
  locale: string;
  customerNote?: string;
  subtotalCents: number;
  taxTotalCents: number;
  serviceFeeCents: number;
  discountCents: number;
  grandTotalCents: number;
  currency: string;
  paymentStatus: PaymentStatus;
  items: CreateOrderItemRecord[];
}

export async function createOrderWithItems(input: CreateOrderRecordInput) {
  try {
    return await db.order.create({
      data: {
        restaurantId: input.restaurantId,
        tableId: input.tableId,
        tableSessionId: input.tableSessionId,
        orderCode: input.orderCode,
        clientRequestId: input.clientRequestId,
        status: "SUBMITTED",
        paymentStatus: input.paymentStatus,
        locale: input.locale,
        customerNote: input.customerNote,
        subtotalCents: input.subtotalCents,
        taxTotalCents: input.taxTotalCents,
        serviceFeeCents: input.serviceFeeCents,
        discountCents: input.discountCents,
        grandTotalCents: input.grandTotalCents,
        currency: input.currency,
        submittedAt: new Date(),
        items: {
          create: input.items.map((item) => ({
            menuItemId: item.menuItemId,
            status: "PENDING",
            quantity: item.quantity,
            itemNameSnapshot: item.itemNameSnapshot,
            unitPriceCentsAtOrder: item.unitPriceCentsAtOrder,
            taxRateAtOrder: item.taxRateAtOrder,
            taxAmountCents: item.taxAmountCents,
            totalPriceCents: item.totalPriceCents,
            customerNote: item.customerNote,
            ...(item.modifiers?.length
              ? {
                  modifiers: {
                    create: item.modifiers.map((modifier) => ({
                      modifierOptionId: modifier.modifierOptionId,
                      nameSnapshot: modifier.nameSnapshot,
                      priceDeltaCentsAtOrder: modifier.priceDeltaCentsAtOrder
                    }))
                  }
                }
              : {})
          }))
        },
        statusLogs: {
          create: {
            toStatus: "SUBMITTED",
            reason: "Order submitted by guest"
          }
        },
        kitchenTickets: {
          create: {
            restaurantId: input.restaurantId,
            status: "OPEN"
          }
        }
      },
      include: { items: true, statusLogs: true, kitchenTickets: true }
    });
  } catch (error) {
    if (input.clientRequestId && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await findOrderByClientRequestId(input.tableSessionId, input.clientRequestId);
      if (existing) return existing;
    }
    throw error;
  }
}

export async function findOrderByClientRequestId(tableSessionId: string, clientRequestId: string) {
  return db.order.findUnique({
    where: { tableSessionId_clientRequestId: { tableSessionId, clientRequestId } },
    include: { items: true, statusLogs: true, kitchenTickets: true }
  });
}

export async function findOrderByCode(orderCode: string) {
  return db.order.findFirst({
    where: { orderCode },
    include: {
      restaurant: true,
      table: true,
      items: { include: { modifiers: true } },
      statusLogs: {
        orderBy: { createdAt: "desc" },
        select: {
          toStatus: true,
          reason: true,
          createdAt: true
        }
      }
    }
  });
}

export async function findOrderById(orderId: string) {
  return db.order.findUnique({
    where: { id: orderId },
    include: { items: true, statusLogs: true }
  });
}

export async function updateOrderStatus(orderId: string, status: OrderStatus, itemStatus?: OrderItemStatus) {
  const timestamp =
    status === "ACCEPTED"
      ? { acceptedAt: new Date() }
      : status === "REJECTED"
        ? { rejectedAt: new Date() }
        : status === "SERVED"
          ? { servedAt: new Date() }
          : status === "CANCELLED"
            ? { cancelledAt: new Date() }
            : {};
  return db.$transaction(async (transaction) => {
    const order = await transaction.order.update({
      where: { id: orderId },
      data: { status, ...timestamp }
    });
    if (itemStatus) {
      await transaction.orderItem.updateMany({
        where: { orderId },
        data: { status: itemStatus }
      });
    }
    return order;
  });
}

export async function createOrderStatusLog(input: {
  orderId: string;
  fromStatus?: OrderStatus;
  toStatus: OrderStatus;
  changedByUserId?: string;
  reason?: string;
}) {
  return db.orderStatusLog.create({
    data: {
      orderId: input.orderId,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      changedByUserId: input.changedByUserId,
      reason: input.reason
    }
  });
}

export async function updateOrderItemStatus(orderItemId: string, status: OrderItemStatus) {
  return db.orderItem.update({
    where: { id: orderItemId },
    data: { status }
  });
}
