import { handleRouteError, ok } from "@/server/http";
import { createTableSessionSchema } from "@/server/schemas/table-session.schema";
import { createOrRestoreTableSession } from "@/server/services/table-session.service";

export async function POST(request: Request) {
  try {
    const body = createTableSessionSchema.parse(await request.json());
    const session = await createOrRestoreTableSession(body.restaurantSlug, body.tableCode);
    return ok(session);
  } catch (error) {
    return handleRouteError(error);
  }
}
