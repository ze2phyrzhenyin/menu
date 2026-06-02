import { z } from "zod";
import { requireAuthActor } from "@/server/auth/guards";
import { listAuthSessionsForRequest, revokeAuthSessionById, trustAuthSessionById } from "@/server/auth/session";
import { handleRouteError, ok } from "@/server/http";

const revokeSessionSchema = z.object({
  sessionId: z.string().min(1)
});

const trustSessionSchema = z.object({
  sessionId: z.string().min(1),
  action: z.literal("trust")
});

export async function GET(request: Request) {
  try {
    await requireAuthActor(request);
    const sessions = await listAuthSessionsForRequest(request);
    return ok({ sessions });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await requireAuthActor(request);
    const body = revokeSessionSchema.parse(await request.json());
    return ok(await revokeAuthSessionById(request, body.sessionId));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireAuthActor(request);
    const body = trustSessionSchema.parse(await request.json());
    return ok(await trustAuthSessionById(request, body.sessionId));
  } catch (error) {
    return handleRouteError(error);
  }
}
