import { handleRouteError, ok } from "@/server/http";
import { getPublicMenu } from "@/server/services/menu.service";

export async function GET(request: Request, { params }: { params: { slug: string } }) {
  try {
    const locale = new URL(request.url).searchParams.get("locale") ?? "fr";
    return ok(await getPublicMenu(params.slug, locale));
  } catch (error) {
    return handleRouteError(error);
  }
}
