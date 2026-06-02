import { ZodError } from "zod";
import { fail, ok } from "@/lib/api-response";
import { DomainError } from "@/server/services/order.service";

export function handleRouteError(error: unknown) {
  if (error instanceof ZodError) {
    return fail("VALIDATION_ERROR", "Invalid request payload", error.flatten(), 400);
  }
  if (error instanceof DomainError) {
    const statusByCode: Record<string, number> = {
      NOT_FOUND: 404,
      SOLD_OUT: 409,
      TABLE_SESSION_CLOSED: 409,
      INVALID_STATUS_TRANSITION: 409,
      FORBIDDEN: 403,
      AUTHENTICATION_REQUIRED: 401,
      MENU_ITEM_UNAVAILABLE: 409,
      MENU_NOT_READY: 409,
      INVALID_QUANTITY: 400,
      CONFLICT: 409,
      RATE_LIMITED: 429
    };
    return fail(error.code, error.message, error.details, statusByCode[error.code] ?? 400);
  }
  return fail("INTERNAL_ERROR", "Unexpected server error", undefined, 500);
}

export { fail, ok };
