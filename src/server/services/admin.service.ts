import type { OrderStatus } from "@prisma/client";
import { ORDER_STATUSES } from "@/lib/constants";
import { db } from "@/lib/db";
import { parseMoneyToCents } from "@/lib/validation";
import { DomainError } from "@/server/services/order.service";
import { resolveRestaurantId } from "@/server/services/restaurant.service";

const adminOrderStatusValues = new Set<string>(ORDER_STATUSES.filter((status) => status !== "DRAFT"));

function parseAdminOrderStatuses(input?: string | null): OrderStatus[] {
  if (!input) return ORDER_STATUSES.filter((status) => status !== "DRAFT") as OrderStatus[];
  const statuses = input
    .split(",")
    .map((status) => status.trim())
    .filter(Boolean);
  if (statuses.length === 0) return ORDER_STATUSES.filter((status) => status !== "DRAFT") as OrderStatus[];
  const invalid = statuses.filter((status) => !adminOrderStatusValues.has(status));
  if (invalid.length > 0) {
    throw new DomainError("VALIDATION_ERROR", "Invalid order status filter", { invalid });
  }
  return statuses as OrderStatus[];
}

export function eurosToCents(input: string | number) {
  return parseMoneyToCents(input);
}

export async function getAdminBootstrap(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  const [restaurant, categories, taxRates, allergens, dietaryTags, tables] = await Promise.all([
    db.restaurant.findUnique({ where: { id: restaurantId } }),
    db.category.findMany({ where: { restaurantId }, include: { translations: true }, orderBy: { sortOrder: "asc" } }),
    db.taxRate.findMany({ where: { restaurantId, active: true }, orderBy: { name: "asc" } }),
    db.allergen.findMany({ orderBy: { code: "asc" } }),
    db.dietaryTag.findMany({ orderBy: { code: "asc" } }),
    db.diningTable.findMany({ where: { restaurantId }, orderBy: { code: "asc" } })
  ]);
  return { restaurant, categories, taxRates, allergens, dietaryTags, tables };
}

export async function listAdminMenuItems(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  return db.menuItem.findMany({
    where: { restaurantId },
    include: {
      category: { include: { translations: true } },
      taxRate: true,
      translations: true,
      allergens: { include: { allergen: true } },
      tags: { include: { tag: true } },
      images: true,
      modifiers: {
        include: {
          modifier: {
            include: {
              options: { orderBy: { sortOrder: "asc" } }
            }
          }
        }
      },
      complianceReview: {
        include: {
          reviewedBy: {
            select: { id: true, name: true, email: true, role: true }
          }
        }
      }
    },
    orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }]
  });
}

export async function listAdminCategories(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  return db.category.findMany({
    where: { restaurantId },
    include: { translations: true },
    orderBy: { sortOrder: "asc" }
  });
}

export async function listAdminTables(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  return db.diningTable.findMany({ where: { restaurantId }, orderBy: { code: "asc" } });
}

export async function listAdminUsers(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  return db.user.findMany({
    where: { restaurantId },
    select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true },
    orderBy: { createdAt: "asc" }
  });
}

export async function listAdminOrders(input: {
  restaurantId?: string | null;
  restaurantSlug?: string | null;
  status?: string | null;
  tableCode?: string | null;
  limit?: number | null;
}) {
  const restaurantId = await resolveRestaurantId(input);
  const statuses = parseAdminOrderStatuses(input.status);
  const normalizedTableCode = input.tableCode?.trim() || null;
  const requestedLimit = typeof input.limit === "number" && Number.isFinite(input.limit) ? input.limit : 100;
  const orders = await db.order.findMany({
    where: {
      restaurantId,
      status: { in: statuses },
      ...(normalizedTableCode ? { table: { code: { contains: normalizedTableCode, mode: "insensitive" } } } : {})
    },
    include: {
      table: true,
      tableSession: { select: { status: true, openedAt: true, closedAt: true } },
      items: { include: { modifiers: true } },
      statusLogs: {
        orderBy: { createdAt: "desc" },
        select: { toStatus: true, reason: true, createdAt: true, changedByUserId: true }
      }
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(requestedLimit, 1), 200)
  });

  return orders.map((order) => {
    const statusReason =
      order.status === "REJECTED" || order.status === "CANCELLED"
        ? (order.statusLogs.find((log) => log.toStatus === order.status && log.reason)?.reason ?? null)
        : null;
    return {
      id: order.id,
      orderCode: order.orderCode,
      status: order.status,
      paymentStatus: order.paymentStatus,
      tableCode: order.table.code,
      tableLabel: order.table.label,
      tableSessionStatus: order.tableSession?.status ?? null,
      submittedAt: order.submittedAt?.toISOString() ?? order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      customerNote: order.customerNote,
      statusReason,
      subtotalCents: order.subtotalCents,
      taxTotalCents: order.taxTotalCents,
      grandTotalCents: order.grandTotalCents,
      currency: order.currency,
      items: order.items.map((item) => ({
        id: item.id,
        name: item.itemNameSnapshot,
        quantity: item.quantity,
        status: item.status,
        totalPriceCents: item.totalPriceCents,
        customerNote: item.customerNote,
        modifiers: item.modifiers.map((modifier) => ({
          name: modifier.nameSnapshot,
          priceDeltaCents: modifier.priceDeltaCentsAtOrder
        }))
      }))
    };
  });
}
