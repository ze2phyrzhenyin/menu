import { canManageMenu } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import {
  getMenuPublishGateSummary,
  menuPublishGateIssuesToCsv,
  menuPublishGateIssuesToHtml,
  menuPublishGateItemSummaryToCsv
} from "@/server/services/menu-publish-gate.service";
import { DomainError } from "@/server/services/order.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot view menu publish gate");
    const format = searchParams.get("format") ?? "json";
    if (!["json", "csv", "html", "item-summary-csv"].includes(format)) {
      throw new DomainError("VALIDATION_ERROR", "Unsupported publish gate format");
    }
    const summary = await getMenuPublishGateSummary({ restaurantId });
    if (format === "item-summary-csv") {
      return new Response(menuPublishGateItemSummaryToCsv(summary), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="menu-publish-gate-item-summary-${summary.restaurantSlug}.csv"`
        }
      });
    }
    if (format === "csv") {
      return new Response(menuPublishGateIssuesToCsv(summary), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="menu-publish-gate-${summary.restaurantSlug}.csv"`
        }
      });
    }
    if (format === "html") {
      return new Response(menuPublishGateIssuesToHtml(summary), {
        headers: {
          "content-type": "text/html; charset=utf-8"
        }
      });
    }
    return ok(summary);
  } catch (error) {
    return handleRouteError(error);
  }
}
