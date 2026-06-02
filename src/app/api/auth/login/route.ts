import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/server/http";
import { loginSchema } from "@/server/schemas/auth.schema";
import { checkRateLimit, requestRateLimitIdentifier } from "@/server/auth/rate-limit";
import { createAuthSession, createSessionCookieHeader } from "@/server/auth/session";
import { assertPasswordAllowedForEnvironment, verifyPassword } from "@/server/auth/password";
import { createMfaChallenge, userRequiresMfa } from "@/server/services/mfa.service";
import { DomainError } from "@/server/services/order.service";

export async function POST(request: Request) {
  try {
    const body = loginSchema.parse(await request.json());
    await checkRateLimit({
      action: "login",
      identifier: requestRateLimitIdentifier(request, body.email),
      limit: 5,
      windowSeconds: 15 * 60,
      blockSeconds: 15 * 60
    });
    assertPasswordAllowedForEnvironment(body.password);
    const user = await db.user.findUnique({
      where: { email: body.email },
      include: { restaurant: true }
    });
    if (!user || !user.isActive || !verifyPassword(body.password, user.passwordHash)) {
      throw new DomainError("AUTHENTICATION_REQUIRED", "Invalid email or password");
    }
    if (await userRequiresMfa(user.id)) {
      const challenge = await createMfaChallenge(user.id);
      return ok({
        mfaRequired: true,
        challengeToken: challenge.challengeToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          restaurantId: user.restaurantId,
          restaurantSlug: user.restaurant?.slug ?? null
        }
      });
    }
    const session = await createAuthSession(user.id, request);
    if (!session) throw new DomainError("AUTHENTICATION_REQUIRED", "Could not create session");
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
