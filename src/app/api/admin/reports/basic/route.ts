import { db } from "@/lib/db";
import { canViewReports } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { DomainError } from "@/server/services/order.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canViewReports(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot view reports");
    const now = Date.now();
    const minutesAgo = (minutes: number) => new Date(now - minutes * 60_000);
    const [
      orders,
      menuItems,
      openSessions,
      activeOrders,
      submittedOrders,
      acceptedOrders,
      preparingOrders,
      readyOrders,
      attentionOrders,
      longSessions,
      recentCompletedOrders
    ] = await Promise.all([
      db.order.count({ where: { restaurantId } }),
      db.menuItem.count({ where: { restaurantId } }),
      db.tableSession.count({ where: { restaurantId, status: "OPEN" } }),
      db.order.count({ where: { restaurantId, status: { in: ["SUBMITTED", "ACCEPTED", "PREPARING", "READY"] } } }),
      db.order.count({ where: { restaurantId, status: "SUBMITTED" } }),
      db.order.count({ where: { restaurantId, status: "ACCEPTED" } }),
      db.order.count({ where: { restaurantId, status: "PREPARING" } }),
      db.order.count({ where: { restaurantId, status: "READY" } }),
      db.order.count({
        where: {
          restaurantId,
          OR: [
            { status: "SUBMITTED", submittedAt: { lte: minutesAgo(10) } },
            { status: "ACCEPTED", acceptedAt: { lte: minutesAgo(8) } },
            { status: "PREPARING", updatedAt: { lte: minutesAgo(25) } },
            { status: "READY", updatedAt: { lte: minutesAgo(15) } }
          ]
        }
      }),
      db.tableSession.count({ where: { restaurantId, status: "OPEN", openedAt: { lte: minutesAgo(120) } } }),
      db.order.findMany({
        where: {
          restaurantId,
          submittedAt: { not: null },
          OR: [{ acceptedAt: { not: null } }, { servedAt: { not: null } }]
        },
        select: { submittedAt: true, acceptedAt: true, servedAt: true },
        orderBy: { createdAt: "desc" },
        take: 100
      })
    ]);
    const acceptedDurations = recentCompletedOrders
      .filter((order) => order.submittedAt && order.acceptedAt)
      .map((order) => Math.max(0, Math.round((order.acceptedAt!.getTime() - order.submittedAt!.getTime()) / 60_000)));
    const servedDurations = recentCompletedOrders
      .filter((order) => order.submittedAt && order.servedAt)
      .map((order) => Math.max(0, Math.round((order.servedAt!.getTime() - order.submittedAt!.getTime()) / 60_000)));
    const average = (values: number[]) => (values.length > 0 ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null);
    return ok({
      orders,
      menuItems,
      openSessions,
      activeOrders,
      submittedOrders,
      acceptedOrders,
      preparingOrders,
      readyOrders,
      attentionOrders,
      longSessions,
      avgAcceptMinutes: average(acceptedDurations),
      avgServeMinutes: average(servedDurations)
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
