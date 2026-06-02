import { NextResponse } from "next/server";
import { canManageMenu } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { getMenuPublication, menuPublicationEvidenceToHtml } from "@/server/services/menu-publication.service";
import { DomainError } from "@/server/services/order.service";

export async function GET(request: Request, { params }: { params: { publicationId: string } }) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const format = searchParams.get("format") ?? "json";
    if (!["json", "snapshot-json", "evidence-html"].includes(format)) {
      throw new DomainError("VALIDATION_ERROR", "Unsupported publication export format");
    }
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "demo-bistro"
    });
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot view menu publications");

    const publication = await getMenuPublication({ restaurantId, publicationId: params.publicationId });
    if (format === "snapshot-json") {
      return NextResponse.json(
        {
          schemaVersion: 1,
          publication: {
            id: publication.id,
            restaurantId: publication.restaurantId,
            version: publication.version,
            checksum: publication.checksum,
            totalItems: publication.totalItems,
            activeItems: publication.activeItems,
            notes: publication.notes,
            createdAt: publication.createdAt,
            publishedBy: publication.publishedBy
          },
          gateSummary: publication.gateSummary,
          snapshot: publication.snapshot
        },
        {
          headers: {
            "content-disposition": `attachment; filename="menu-publication-v${publication.version}-${publication.checksum.slice(0, 12)}.json"`
          }
        }
      );
    }
    if (format === "evidence-html") {
      return new Response(menuPublicationEvidenceToHtml(publication), {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "content-disposition": `attachment; filename="menu-publication-v${publication.version}-${publication.checksum.slice(0, 12)}.html"`
        }
      });
    }

    return ok({ publication });
  } catch (error) {
    return handleRouteError(error);
  }
}
