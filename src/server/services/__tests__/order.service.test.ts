import { describe, expect, it } from "vitest";
import {
  createOrder,
  DomainError,
  getOrderByCode,
  orderItemStatusForOrderStatus,
  updateOrderStatus,
  type OrderServiceDeps
} from "@/server/services/order.service";
import type { CreateOrderRecordInput } from "@/server/repositories/order.repository";

const openSession = {
  id: "session-1",
  restaurantId: "restaurant-1",
  tableId: "table-1",
  status: "OPEN" as const,
  restaurant: { slug: "au-gascon", name: "Au Gascon", currency: "EUR", isActive: true },
  table: { code: "T01", label: "Table 1", isActive: true }
};

const baseItem = {
  id: "item-1",
  restaurantId: "restaurant-1",
  basePriceCents: 1000,
  currency: "EUR",
  isActive: true,
  isSoldOut: false,
  taxRate: { rate: "0.1000" },
  translations: [
    { locale: "fr", name: "Soupe" },
    { locale: "en", name: "Soup" }
  ],
  modifiers: [
    {
      modifier: {
        id: "modifier-1",
        name: "Supplément",
        isRequired: false,
        minChoices: 0,
        maxChoices: 1,
        options: [{ id: "option-1", name: "Extra cheese", priceDeltaCents: 150, isActive: true }]
      }
    }
  ]
};

const orderInput = {
  restaurantSlug: "au-gascon",
  tableCode: "T01",
  sessionToken: "session-token-123456",
  locale: "fr",
  items: [{ menuItemId: "item-1", quantity: 2, modifiers: ["option-1"] }]
};

function makeDeps(overrides: Partial<OrderServiceDeps> = {}) {
  let createdInput: CreateOrderRecordInput | undefined;
  const deps: OrderServiceDeps = {
    findMenuItemForOrderValidation: async () => baseItem,
    findSessionByToken: async () => openSession,
    createOrderWithItems: async (input) => {
      createdInput = input;
      return { id: "order-1", ...input };
    },
    findOrderByClientRequestId: async () => null,
    findOrderByCode: async () => ({
      orderCode: "ORD-1",
      status: "SUBMITTED",
      paymentStatus: "NOT_REQUIRED",
      subtotalCents: 1000,
      taxTotalCents: 100,
      serviceFeeCents: 0,
      discountCents: 0,
      grandTotalCents: 1100,
      currency: "EUR",
      restaurant: { name: "Au Gascon" },
      table: { label: "Table 1" },
      items: []
    }),
    findOrderById: async () => ({ id: "order-1", status: "SUBMITTED" }),
    updateOrderStatus: async (_orderId, status) => ({ id: "order-1", status }),
    createOrderStatusLog: async (input) => input,
    updateOrderItemStatus: async (_orderItemId, status) => ({ id: "item-1", status }),
    ...overrides
  };
  return { deps, getCreatedInput: () => createdInput };
}

describe("order service", () => {
  it("rejects sold out items", async () => {
    const { deps } = makeDeps({
      findMenuItemForOrderValidation: async () => ({ ...baseItem, isSoldOut: true })
    });
    await expect(createOrder(orderInput, deps)).rejects.toMatchObject({ code: "SOLD_OUT" });
  });

  it("rejects inactive items", async () => {
    const { deps } = makeDeps({
      findMenuItemForOrderValidation: async () => ({ ...baseItem, isActive: false })
    });
    await expect(createOrder(orderInput, deps)).rejects.toMatchObject({ code: "MENU_ITEM_UNAVAILABLE" });
  });

  it("rejects closed table sessions", async () => {
    const { deps } = makeDeps({
      findSessionByToken: async () => ({ ...openSession, status: "CLOSED" })
    });
    await expect(createOrder(orderInput, deps)).rejects.toMatchObject({ code: "TABLE_SESSION_CLOSED" });
  });

  it("saves price and tax snapshots", async () => {
    const { deps, getCreatedInput } = makeDeps();
    await createOrder(orderInput, deps);
    const created = getCreatedInput();
    expect(created?.items[0]).toMatchObject({
      itemNameSnapshot: "Soupe",
      unitPriceCentsAtOrder: 1000,
      taxRateAtOrder: "0.1000",
      taxAmountCents: 230,
      totalPriceCents: 2530
    });
  });

  it("saves selected combo choices as order item modifier snapshots", async () => {
    const { deps, getCreatedInput } = makeDeps({
      findMenuItemForOrderValidation: async () => ({
        ...baseItem,
        modifiers: [
          {
            modifier: {
              id: "starter-choice",
              name: "Entrée au choix",
              isRequired: true,
              minChoices: 1,
              maxChoices: 1,
              options: [
                { id: "starter-salad", name: "Salade au chèvre", priceDeltaCents: 0, isActive: true },
                { id: "starter-rillettes", name: "Rillettes de canard maison", priceDeltaCents: 0, isActive: true }
              ]
            }
          },
          {
            modifier: {
              id: "main-choice",
              name: "Plat au choix",
              isRequired: true,
              minChoices: 1,
              maxChoices: 1,
              options: [{ id: "main-confit", name: "Confit de canard maison", priceDeltaCents: 0, isActive: true }]
            }
          }
        ]
      })
    });

    await createOrder(
      {
        ...orderInput,
        items: [{ menuItemId: "item-1", quantity: 1, modifiers: ["starter-rillettes", "main-confit"] }]
      },
      deps
    );

    expect(getCreatedInput()?.items[0].modifiers).toEqual([
      {
        modifierOptionId: "starter-rillettes",
        nameSnapshot: "Entrée au choix: Rillettes de canard maison",
        priceDeltaCentsAtOrder: 0
      },
      {
        modifierOptionId: "main-confit",
        nameSnapshot: "Plat au choix: Confit de canard maison",
        priceDeltaCentsAtOrder: 0
      }
    ]);
  });

  it("rejects combo orders missing a required choice group", async () => {
    const { deps } = makeDeps({
      findMenuItemForOrderValidation: async () => ({
        ...baseItem,
        modifiers: [
          {
            modifier: {
              id: "starter-choice",
              name: "Entrée au choix",
              isRequired: true,
              minChoices: 1,
              maxChoices: 1,
              options: [{ id: "starter-salad", name: "Salade au chèvre", priceDeltaCents: 0, isActive: true }]
            }
          }
        ]
      })
    });

    await expect(createOrder({ ...orderInput, items: [{ menuItemId: "item-1", quantity: 1, modifiers: [] }] }, deps)).rejects.toMatchObject({
      code: "VALIDATION_ERROR"
    });
  });

  it("creates submitted orders with not required payment in v1", async () => {
    const { deps, getCreatedInput } = makeDeps();
    const result = await createOrder(orderInput, deps);
    expect(getCreatedInput()).toMatchObject({
      paymentStatus: "NOT_REQUIRED",
      subtotalCents: 2300,
      taxTotalCents: 230,
      grandTotalCents: 2530
    });
    expect(result).toMatchObject({ status: "SUBMITTED" });
    expect(result.redirectUrl).toContain("/fr/order/");
  });

  it("returns the existing order when client request id is reused", async () => {
    const { deps } = makeDeps({
      findOrderByClientRequestId: async () => ({ orderCode: "ORD-EXISTING", status: "SUBMITTED" }),
      createOrderWithItems: async () => {
        throw new Error("duplicate request should not create a second order");
      }
    });
    const result = await createOrder({ ...orderInput, clientRequestId: "request-123456" }, deps);
    expect(result).toMatchObject({
      orderCode: "ORD-EXISTING",
      status: "SUBMITTED",
      redirectUrl: "/fr/order/ORD-EXISTING"
    });
  });

  it("writes status log during status update", async () => {
    let statusLog: unknown;
    const { deps } = makeDeps({
      createOrderStatusLog: async (input) => {
        statusLog = input;
        return input;
      }
    });
    await updateOrderStatus("order-1", "ACCEPTED", { id: "waiter-1", role: "WAITER" }, undefined, deps);
    expect(statusLog).toMatchObject({
      fromStatus: "SUBMITTED",
      toStatus: "ACCEPTED",
      changedByUserId: "waiter-1"
    });
  });

  it("passes the derived item status when whole-order status changes", async () => {
    let syncedItemStatus: unknown;
    const { deps } = makeDeps({
      findOrderById: async () => ({ id: "order-1", status: "ACCEPTED" }),
      updateOrderStatus: async (_orderId, status, itemStatus) => {
        syncedItemStatus = itemStatus;
        return { id: "order-1", status };
      }
    });
    await updateOrderStatus("order-1", "READY", { id: "kitchen-1", role: "KITCHEN" }, undefined, deps);
    expect(syncedItemStatus).toBe("READY");
    expect(orderItemStatusForOrderStatus("REJECTED")).toBe("CANCELLED");
  });

  it("allows staff cancellation from active orders only with a reason", async () => {
    let statusLog: unknown;
    const { deps } = makeDeps({
      findOrderById: async () => ({ id: "order-1", status: "READY" }),
      createOrderStatusLog: async (input) => {
        statusLog = input;
        return input;
      }
    });

    await expect(updateOrderStatus("order-1", "CANCELLED", { id: "waiter-1", role: "WAITER" }, undefined, deps)).rejects.toMatchObject({
      code: "VALIDATION_ERROR"
    });
    await expect(updateOrderStatus("order-1", "CANCELLED", { id: "waiter-1", role: "WAITER" }, "Guest left", deps)).resolves.toMatchObject({
      status: "CANCELLED"
    });
    expect(statusLog).toMatchObject({
      fromStatus: "READY",
      toStatus: "CANCELLED",
      reason: "Guest left"
    });
  });

  it("rejects invalid status transitions", async () => {
    const { deps } = makeDeps({
      findOrderById: async () => ({ id: "order-1", status: "SERVED" })
    });
    await expect(updateOrderStatus("order-1", "ACCEPTED", undefined, undefined, deps)).rejects.toBeInstanceOf(DomainError);
  });

  it("maps public order status without internal logs", async () => {
    const { deps } = makeDeps();
    const order = await getOrderByCode("ORD-1", deps);
    expect(order).toMatchObject({
      orderCode: "ORD-1",
      restaurantName: "Au Gascon",
      paymentStatus: "NOT_REQUIRED"
    });
    expect(order).not.toHaveProperty("statusLogs");
  });

  it("exposes only the current public rejection or cancellation reason", async () => {
    const { deps } = makeDeps({
      findOrderByCode: async () => ({
        orderCode: "ORD-1",
        status: "CANCELLED",
        paymentStatus: "NOT_REQUIRED",
        subtotalCents: 1000,
        taxTotalCents: 100,
        serviceFeeCents: 0,
        discountCents: 0,
        grandTotalCents: 1100,
        currency: "EUR",
        restaurant: { name: "Au Gascon" },
        table: { label: "Table 1" },
        items: [],
        statusLogs: [
          { toStatus: "CANCELLED", reason: "Item no longer available", createdAt: new Date("2026-06-02T12:00:00Z") },
          { toStatus: "ACCEPTED", reason: "Accepted internally", createdAt: new Date("2026-06-02T11:00:00Z") }
        ]
      })
    });

    await expect(getOrderByCode("ORD-1", deps)).resolves.toMatchObject({
      status: "CANCELLED",
      statusReason: "Item no longer available"
    });
  });
});
