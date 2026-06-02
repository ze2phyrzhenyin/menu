import { handleRouteError, ok } from "@/server/http";
import { checkRateLimit, requestRateLimitIdentifier } from "@/server/auth/rate-limit";
import { passwordResetRequestSchema } from "@/server/schemas/auth.schema";
import { requestPasswordReset } from "@/server/services/password-reset.service";

export async function POST(request: Request) {
  try {
    const body = passwordResetRequestSchema.parse(await request.json());
    await checkRateLimit({
      action: "password_reset_request",
      identifier: requestRateLimitIdentifier(request, body.email),
      limit: 3,
      windowSeconds: 15 * 60,
      blockSeconds: 15 * 60
    });
    await requestPasswordReset(body);
    return ok({ requested: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
