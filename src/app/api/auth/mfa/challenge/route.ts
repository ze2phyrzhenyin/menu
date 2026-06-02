import { createSessionCookieHeader } from "@/server/auth/session";
import { handleRouteError, ok } from "@/server/http";
import { checkRateLimit, requestRateLimitIdentifier } from "@/server/auth/rate-limit";
import { mfaChallengeSchema } from "@/server/schemas/auth.schema";
import { completeMfaChallenge } from "@/server/services/mfa.service";

export async function POST(request: Request) {
  try {
    const body = mfaChallengeSchema.parse(await request.json());
    await checkRateLimit({
      action: "mfa_challenge",
      identifier: requestRateLimitIdentifier(request, body.challengeToken),
      limit: 5,
      windowSeconds: 5 * 60,
      blockSeconds: 15 * 60
    });
    const { session, user } = await completeMfaChallenge({ ...body, request });
    const response = ok({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        restaurantId: user.restaurantId,
        restaurantSlug: user.restaurant?.slug ?? null
      }
    });
    response.headers.set("set-cookie", createSessionCookieHeader(session.token));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
