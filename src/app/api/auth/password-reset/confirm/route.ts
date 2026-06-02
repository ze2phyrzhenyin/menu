import { handleRouteError, ok } from "@/server/http";
import { passwordResetConfirmSchema } from "@/server/schemas/auth.schema";
import { confirmPasswordReset } from "@/server/services/password-reset.service";

export async function POST(request: Request) {
  try {
    const body = passwordResetConfirmSchema.parse(await request.json());
    return ok(await confirmPasswordReset(body));
  } catch (error) {
    return handleRouteError(error);
  }
}
