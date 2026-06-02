import { requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";

export async function GET(request: Request) {
  try {
    const actor = await requireAuthActor(request);
    return ok({ actor });
  } catch (error) {
    return handleRouteError(error);
  }
}
