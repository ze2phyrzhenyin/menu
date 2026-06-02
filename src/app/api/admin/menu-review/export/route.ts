import { canManageMenu } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import {
  filterMenuComplianceReviewExportRows,
  menuComplianceReviewCategorySummaryRowsToCsv,
  listMenuComplianceReviewExportRows,
  menuComplianceReviewExportRowsToCsv,
  menuComplianceReviewExportRowsToHtml,
  type MenuComplianceReviewExportFilter
} from "@/server/services/menu-compliance-review.service";
import { DomainError } from "@/server/services/order.service";

const supportedFilters = new Set<MenuComplianceReviewExportFilter>(["all", "needs-attention", "unconfirmed", "confirmed"]);

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const format = searchParams.get("format") ?? "json";
    const filter = (searchParams.get("filter") ?? "all") as MenuComplianceReviewExportFilter;
    if (!["json", "csv", "html", "category-summary-csv"].includes(format)) {
      throw new DomainError("VALIDATION_ERROR", "Unsupported export format");
    }
    if (!supportedFilters.has(filter)) {
      throw new DomainError("VALIDATION_ERROR", "Unsupported review export filter");
    }

    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot export menu compliance review");

    const restaurantSlug = searchParams.get("restaurantSlug") ?? "demo-bistro";
    const generatedAt = new Date().toISOString();
    const rows = filterMenuComplianceReviewExportRows(await listMenuComplianceReviewExportRows({ restaurantId }), filter);
    if (format === "csv") {
      return new Response(menuComplianceReviewExportRowsToCsv(rows), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": "attachment; filename=\"menu-compliance-review.csv\"",
          "cache-control": "no-store"
        }
      });
    }
    if (format === "category-summary-csv") {
      return new Response(menuComplianceReviewCategorySummaryRowsToCsv(rows), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": "attachment; filename=\"menu-compliance-category-summary.csv\"",
          "cache-control": "no-store"
        }
      });
    }
    if (format === "html") {
      return new Response(menuComplianceReviewExportRowsToHtml(rows, { restaurantSlug, filter, generatedAt }), {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store"
        }
      });
    }

    return ok({ generatedAt, filter, rows });
  } catch (error) {
    return handleRouteError(error);
  }
}
