import { clearSessionCookieHeader, revokeAuthSession } from "@/server/auth/session";
import { handleRouteError, ok } from "@/server/http";

export async function POST(request: Request) {
  try {
    await revokeAuthSession(request);
    const response = ok({ loggedOut: true });
    response.headers.set("set-cookie", clearSessionCookieHeader());
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
