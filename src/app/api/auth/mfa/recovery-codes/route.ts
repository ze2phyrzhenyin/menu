import { requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { listMfaRecoveryCodeStatus, regenerateMfaRecoveryCodes } from "@/server/services/mfa.service";

export async function GET(request: Request) {
  try {
    const actor = await requireAuthActor(request);
    return ok(await listMfaRecoveryCodeStatus(actor.id));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAuthActor(request);
    return ok(await regenerateMfaRecoveryCodes(actor.id), { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
