import { db } from "@/lib/db";
import { canManageUsers } from "@/lib/permissions";
import { requireRestaurantActor } from "@/server/auth/guards";
import { hashPassword } from "@/server/auth/password";
import { handleRouteError, ok } from "@/server/http";
import { userInputSchema } from "@/server/schemas/admin.schema";
import { assertRestaurantUserRole } from "@/server/services/admin-user-policy.service";
import { DomainError } from "@/server/services/order.service";
import { listAdminUsers } from "@/server/services/admin.service";
import { writeAuditLog } from "@/server/services/audit.service";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "au-gascon"
    });
    if (!canManageUsers(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot list users");
    const users = await listAdminUsers({
      restaurantId
    });
    return ok({ users });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const { actor, restaurantId } = await requireRestaurantActor(request, {
      restaurantId: searchParams.get("restaurantId"),
      restaurantSlug: searchParams.get("restaurantSlug") ?? "au-gascon"
    });
    if (!canManageUsers(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot create users");
    const body = userInputSchema.parse(await request.json());
    assertRestaurantUserRole(body.role);
    const user = await db.user.create({
      data: {
        restaurantId,
        email: body.email,
        name: body.name,
        role: body.role,
        passwordHash: hashPassword(body.initialPassword),
        isActive: true
      }
    });
    await writeAuditLog({
      restaurantId,
      userId: actor.id,
      action: "user.create",
      entityType: "User",
      entityId: user.id,
      metadata: { email: user.email, role: user.role }
    });
    return ok({ user: { id: user.id, email: user.email, name: user.name, role: user.role, isActive: user.isActive } }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
