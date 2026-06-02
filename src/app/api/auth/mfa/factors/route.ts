import { requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { mfaFactorDeleteSchema } from "@/server/schemas/auth.schema";
import { deleteMfaFactor, listMfaFactors } from "@/server/services/mfa.service";

export async function GET(request: Request) {
  try {
    const actor = await requireAuthActor(request);
    return ok({ factors: await listMfaFactors(actor.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const actor = await requireAuthActor(request);
    const body = mfaFactorDeleteSchema.parse(await request.json());
    return ok(await deleteMfaFactor({ userId: actor.id, factorId: body.factorId }));
  } catch (error) {
    return handleRouteError(error);
  }
}
