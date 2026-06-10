import type { OrderItemStatus, OrderStatus, PaymentStatus } from "@prisma/client";
import { pickTranslation } from "@/lib/i18n";
import { calculateLineTotal, calculateOrderTotals } from "@/lib/pricing";
import { createOrderSchema, type CreateOrderInput } from "@/server/schemas/order.schema";
import type { CreateOrderResultDTO, PublicOrderStatusDTO } from "@/types/order";
import {
  createOrderStatusLog,
  createOrderWithItems,
  findOrderByCode as findOrderByCodeRecord,
  findOrderByClientRequestId,
  findOrderById,
  updateOrderItemStatus as updateOrderItemStatusRecord,
  updateOrderStatus as updateOrderStatusRecord,
  type CreateOrderRecordInput
} from "@/server/repositories/order.repository";
import { findMenuItemForOrderValidation } from "@/server/repositories/menu.repository";
import { findSessionByToken } from "@/server/repositories/table-session.repository";
import type { Actor } from "@/lib/permissions";

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export interface MenuItemForOrderValidation {
  id: string;
  restaurantId: string;
  basePriceCents: number;
  currency: string;
  isActive: boolean;
  isSoldOut: boolean;
  taxRate: { rate: string | { toString(): string } };
  translations: Array<{ locale: string; name: string }>;
  modifiers?: Array<{
    modifier: {
      id?: string;
      name?: string;
      isRequired?: boolean;
      minChoices?: number;
      maxChoices?: number;
      options: Array<{
        id: string;
        name: string;
        priceDeltaCents: number;
        isActive: boolean;
      }>;
    };
  }>;
}

export interface TableSessionForOrder {
  id: string;
  restaurantId: string;
  tableId: string;
  status: "OPEN" | "CLOSED" | "EXPIRED";
  expiresAt?: Date | null;
  restaurant?: { slug?: string; name?: string; currency?: string; isActive?: boolean };
  table?: { code?: string; label?: string; isActive?: boolean };
}

export interface OrderRecordForStatus {
  id: string;
  status: OrderStatus;
}

export interface PublicOrderRecord {
  orderCode: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  submittedAt?: Date | null;
  acceptedAt?: Date | null;
  rejectedAt?: Date | null;
  servedAt?: Date | null;
  cancelledAt?: Date | null;
  subtotalCents: number;
  taxTotalCents: number;
  serviceFeeCents: number;
  discountCents: number;
  grandTotalCents: number;
  currency: string;
  restaurant: { name: string };
  table: { label: string };
  items: Array<{
    id: string;
    itemNameSnapshot: string;
    quantity: number;
    status: OrderItemStatus;
    customerNote?: string | null;
    modifiers: Array<{ nameSnapshot: string; priceDeltaCentsAtOrder: number }>;
    unitPriceCentsAtOrder: number;
    taxRateAtOrder: string | { toString(): string };
    taxAmountCents: number;
    totalPriceCents: number;
  }>;
  statusLogs?: Array<{
    toStatus: OrderStatus;
    reason?: string | null;
    createdAt: Date;
  }>;
}

export interface OrderServiceDeps {
  findMenuItemForOrderValidation(menuItemId: string): Promise<MenuItemForOrderValidation | null>;
  findSessionByToken(sessionToken: string): Promise<TableSessionForOrder | null>;
  createOrderWithItems(input: CreateOrderRecordInput): Promise<unknown>;
  findOrderByClientRequestId(tableSessionId: string, clientRequestId: string): Promise<{ orderCode: string; status: OrderStatus } | null>;
  findOrderByCode(orderCode: string): Promise<PublicOrderRecord | null>;
  findOrderById(orderId: string): Promise<OrderRecordForStatus | null>;
  updateOrderStatus(orderId: string, status: OrderStatus, itemStatus?: OrderItemStatus): Promise<unknown>;
  createOrderStatusLog(input: {
    orderId: string;
    fromStatus?: OrderStatus;
    toStatus: OrderStatus;
    changedByUserId?: string;
    reason?: string;
  }): Promise<unknown>;
  updateOrderItemStatus(orderItemId: string, status: OrderItemStatus): Promise<unknown>;
}

const defaultDeps: OrderServiceDeps = {
  findMenuItemForOrderValidation,
  findSessionByToken,
  createOrderWithItems,
  findOrderByClientRequestId,
  findOrderByCode: findOrderByCodeRecord,
  findOrderById,
  updateOrderStatus: updateOrderStatusRecord,
  createOrderStatusLog,
  updateOrderItemStatus: updateOrderItemStatusRecord
};

const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: ["SUBMITTED", "CANCELLED"],
  SUBMITTED: ["ACCEPTED", "REJECTED", "CANCELLED"],
  ACCEPTED: ["PREPARING", "READY", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["SERVED", "CANCELLED"],
  SERVED: [],
  CANCELLED: [],
  REJECTED: []
};

export function orderItemStatusForOrderStatus(status: OrderStatus): OrderItemStatus | undefined {
  const itemStatusByOrderStatus: Partial<Record<OrderStatus, OrderItemStatus>> = {
    SUBMITTED: "PENDING",
    ACCEPTED: "ACCEPTED",
    PREPARING: "PREPARING",
    READY: "READY",
    SERVED: "SERVED",
    CANCELLED: "CANCELLED",
    REJECTED: "CANCELLED"
  };
  return itemStatusByOrderStatus[status];
}

function generateOrderCode(): string {
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `ORD-${Date.now().toString(36).toUpperCase()}-${suffix}`;
}

function assertSessionCanOrderRecord(session: TableSessionForOrder | null, input: CreateOrderInput): TableSessionForOrder {
  if (!session || session.status !== "OPEN") {
    throw new DomainError("TABLE_SESSION_CLOSED", "Table session is closed or missing");
  }
  if (session.expiresAt && session.expiresAt.getTime() <= Date.now()) {
    throw new DomainError("TABLE_SESSION_CLOSED", "Table session has expired");
  }
  if (session.restaurant?.isActive === false || session.restaurant?.slug !== input.restaurantSlug) {
    throw new DomainError("NOT_FOUND", "Restaurant does not match this table session");
  }
  if (session.table?.isActive === false || session.table?.code !== input.tableCode) {
    throw new DomainError("TABLE_SESSION_CLOSED", "Table is inactive or does not match this session");
  }
  return session;
}

function findModifierOptions(item: MenuItemForOrderValidation, modifierOptionIds: string[]) {
  const selectedOptionIds = new Set(modifierOptionIds);
  const modifiers = item.modifiers?.map(({ modifier }) => modifier) ?? [];
  const selectedOptions = [];
  const knownOptionIds = new Set<string>();

  for (const modifier of modifiers) {
    const optionsForModifier = modifier.options.filter((option) => {
      knownOptionIds.add(option.id);
      return selectedOptionIds.has(option.id);
    });
    const activeOptionsForModifier = optionsForModifier.filter((option) => option.isActive);
    if (activeOptionsForModifier.length !== optionsForModifier.length) {
      throw new DomainError("NOT_FOUND", "Modifier option is not available", { modifierId: modifier.id });
    }
    if (modifier.isRequired && (modifier.minChoices ?? 0) > 0 && activeOptionsForModifier.length < (modifier.minChoices ?? 1)) {
      throw new DomainError("VALIDATION_ERROR", "Required menu choice is missing", { modifierId: modifier.id, modifierName: modifier.name });
    }
    if ((modifier.maxChoices ?? 0) > 0 && activeOptionsForModifier.length > (modifier.maxChoices ?? 0)) {
      throw new DomainError("VALIDATION_ERROR", "Too many choices selected for menu group", {
        modifierId: modifier.id,
        modifierName: modifier.name
      });
    }
    for (const option of activeOptionsForModifier) {
      selectedOptions.push({
        ...option,
        nameSnapshot: modifier.name ? `${modifier.name}: ${option.name}` : option.name
      });
    }
  }

  for (const optionId of selectedOptionIds) {
    if (!knownOptionIds.has(optionId)) {
      throw new DomainError("NOT_FOUND", "Modifier option is not available", { optionId });
    }
  }

  return selectedOptions;
}

export async function validateCartBeforeSubmit(input: CreateOrderInput, deps: OrderServiceDeps = defaultDeps) {
  const session = assertSessionCanOrderRecord(await deps.findSessionByToken(input.sessionToken), input);
  const validatedItems = [];

  for (const cartItem of input.items) {
    if (cartItem.quantity <= 0) {
      throw new DomainError("INVALID_QUANTITY", "Quantity must be greater than zero");
    }
    const item = await deps.findMenuItemForOrderValidation(cartItem.menuItemId);
    if (!item || !item.isActive) {
      throw new DomainError("MENU_ITEM_UNAVAILABLE", "Menu item is not available", { menuItemId: cartItem.menuItemId });
    }
    if (item.restaurantId !== session.restaurantId) {
      throw new DomainError("NOT_FOUND", "Menu item does not belong to this restaurant");
    }
    if (item.isSoldOut) {
      throw new DomainError("SOLD_OUT", "Menu item is sold out", { menuItemId: item.id });
    }

    const modifierOptions = findModifierOptions(item, cartItem.modifiers);
    const modifierPriceDeltaCents = modifierOptions.reduce((sum, option) => sum + option.priceDeltaCents, 0);
    const line = calculateLineTotal({
      unitPriceCents: item.basePriceCents,
      modifierPriceDeltaCents,
      quantity: cartItem.quantity,
      taxRate: item.taxRate.rate
    });
    const translation = pickTranslation(item.translations, input.locale);
    validatedItems.push({
      cartItem,
      item,
      itemNameSnapshot: translation?.name ?? "Unnamed item",
      line,
      modifiers: modifierOptions.map((option) => ({
        modifierOptionId: option.id,
        nameSnapshot: option.nameSnapshot,
        priceDeltaCentsAtOrder: option.priceDeltaCents
      }))
    });
  }

  return { session, validatedItems };
}

export async function createOrder(input: unknown, deps: OrderServiceDeps = defaultDeps): Promise<CreateOrderResultDTO> {
  const parsed = createOrderSchema.parse(input);
  const { session, validatedItems } = await validateCartBeforeSubmit(parsed, deps);
  if (parsed.clientRequestId) {
    const existingOrder = await deps.findOrderByClientRequestId(session.id, parsed.clientRequestId);
    if (existingOrder) {
      return {
        orderCode: existingOrder.orderCode,
        status: existingOrder.status,
        redirectUrl: `/${parsed.locale}/order/${existingOrder.orderCode}`
      };
    }
  }
  const totals = calculateOrderTotals({ lines: validatedItems.map(({ line }) => line) });
  const record: CreateOrderRecordInput = {
    restaurantId: session.restaurantId,
    tableId: session.tableId,
    tableSessionId: session.id,
    orderCode: generateOrderCode(),
    clientRequestId: parsed.clientRequestId,
    locale: parsed.locale,
    customerNote: parsed.customerNote,
    subtotalCents: totals.subtotalCents,
    taxTotalCents: totals.taxTotalCents,
    serviceFeeCents: totals.serviceFeeCents,
    discountCents: totals.discountCents,
    grandTotalCents: totals.grandTotalCents,
    currency: session.restaurant?.currency ?? validatedItems[0]?.item.currency ?? "EUR",
    paymentStatus: "NOT_REQUIRED" as PaymentStatus,
    items: validatedItems.map(({ cartItem, item, itemNameSnapshot, line, modifiers }) => ({
      menuItemId: item.id,
      quantity: cartItem.quantity,
      itemNameSnapshot,
      unitPriceCentsAtOrder: item.basePriceCents,
      taxRateAtOrder: line.taxRate,
      taxAmountCents: line.taxAmountCents,
      totalPriceCents: line.totalPriceCents,
      customerNote: cartItem.customerNote,
      modifiers
    }))
  };
  const created = (await deps.createOrderWithItems(record)) as { orderCode?: string; status?: OrderStatus };
  const orderCode = created?.orderCode ?? record.orderCode;
  return {
    orderCode,
    status: created?.status ?? "SUBMITTED",
    redirectUrl: `/${parsed.locale}/order/${orderCode}`
  };
}

export async function getOrderByCode(orderCode: string, deps: OrderServiceDeps = defaultDeps): Promise<PublicOrderStatusDTO> {
  const order = await deps.findOrderByCode(orderCode);
  if (!order) {
    throw new DomainError("NOT_FOUND", "Order not found");
  }
  const publicStatusReason =
    order.status === "REJECTED" || order.status === "CANCELLED"
      ? (order.statusLogs?.find((log) => log.toStatus === order.status && log.reason)?.reason ?? null)
      : null;
  return {
    orderCode: order.orderCode,
    restaurantName: order.restaurant.name,
    tableLabel: order.table.label,
    status: order.status,
    statusReason: publicStatusReason,
    paymentStatus: order.paymentStatus,
    submittedAt: order.submittedAt?.toISOString() ?? null,
    acceptedAt: order.acceptedAt?.toISOString() ?? null,
    rejectedAt: order.rejectedAt?.toISOString() ?? null,
    servedAt: order.servedAt?.toISOString() ?? null,
    cancelledAt: order.cancelledAt?.toISOString() ?? null,
    items: order.items.map((item) => ({
      id: item.id,
      name: item.itemNameSnapshot,
      quantity: item.quantity,
      status: item.status,
      customerNote: item.customerNote,
      modifiers: item.modifiers.map((modifier) => ({
        name: modifier.nameSnapshot,
        priceDeltaCents: modifier.priceDeltaCentsAtOrder
      })),
      unitPriceCentsAtOrder: item.unitPriceCentsAtOrder,
      taxRateAtOrder: item.taxRateAtOrder.toString(),
      taxAmountCents: item.taxAmountCents,
      totalPriceCents: item.totalPriceCents
    })),
    subtotalCents: order.subtotalCents,
    taxTotalCents: order.taxTotalCents,
    serviceFeeCents: order.serviceFeeCents,
    discountCents: order.discountCents,
    grandTotalCents: order.grandTotalCents,
    currency: order.currency
  };
}

export async function updateOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  actor?: Actor,
  reason?: string,
  deps: OrderServiceDeps = defaultDeps
) {
  const order = await deps.findOrderById(orderId);
  if (!order) {
    throw new DomainError("NOT_FOUND", "Order not found");
  }
  if (!allowedTransitions[order.status].includes(nextStatus)) {
    throw new DomainError("INVALID_STATUS_TRANSITION", `Cannot move order from ${order.status} to ${nextStatus}`);
  }
  if ((nextStatus === "REJECTED" || nextStatus === "CANCELLED") && !reason) {
    throw new DomainError("VALIDATION_ERROR", "A reason is required for rejected or cancelled orders");
  }
  const updated = await deps.updateOrderStatus(orderId, nextStatus, orderItemStatusForOrderStatus(nextStatus));
  await deps.createOrderStatusLog({
    orderId,
    fromStatus: order.status,
    toStatus: nextStatus,
    changedByUserId: actor?.id,
    reason
  });
  return updated;
}

export async function updateOrderItemStatus(
  orderItemId: string,
  nextStatus: OrderItemStatus,
  _actor?: Actor,
  deps: OrderServiceDeps = defaultDeps
) {
  return deps.updateOrderItemStatus(orderItemId, nextStatus);
}

export async function submitOrder(input: unknown) {
  return createOrder(input);
}
