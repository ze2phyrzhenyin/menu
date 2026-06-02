import { requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { startTotpSetup } from "@/server/services/mfa.service";

export async function POST(request: Request) {
  try {
    const actor = await requireAuthActor(request);
    return ok(await startTotpSetup(actor.id), { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
