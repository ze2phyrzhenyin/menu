import { createAuthSession, createSessionCookieHeader } from "@/server/auth/session";
import { handleRouteError, ok } from "@/server/http";
import { invitationAcceptSchema } from "@/server/schemas/auth.schema";
import { acceptUserInvitation } from "@/server/services/invitation.service";
import { DomainError } from "@/server/services/order.service";

export async function POST(request: Request) {
  try {
    const body = invitationAcceptSchema.parse(await request.json());
    const { user } = await acceptUserInvitation(body);
    const session = await createAuthSession(user.id, request);
    if (!session) throw new DomainError("AUTHENTICATION_REQUIRED", "Could not create session");
    const response = ok({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        restaurantId: user.restaurantId
      }
    });
    response.headers.set("set-cookie", createSessionCookieHeader(session.token));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
