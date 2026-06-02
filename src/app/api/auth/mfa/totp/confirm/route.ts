import { requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { mfaTotpSetupConfirmSchema } from "@/server/schemas/auth.schema";
import { confirmTotpSetup } from "@/server/services/mfa.service";

export async function POST(request: Request) {
  try {
    const actor = await requireAuthActor(request);
    const body = mfaTotpSetupConfirmSchema.parse(await request.json());
    return ok(await confirmTotpSetup({ userId: actor.id, factorId: body.factorId, code: body.code }));
  } catch (error) {
    return handleRouteError(error);
  }
}
