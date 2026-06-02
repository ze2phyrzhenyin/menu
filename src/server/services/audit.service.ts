import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export type AuditAction =
  | "category.create"
  | "category.update"
  | "menu_item.create"
  | "menu_item.update"
  | "table.create"
  | "table.update"
  | "user.create"
  | "user.update";

export async function writeAuditLog(input: {
  restaurantId?: string | null;
  userId?: string | null;
  action: AuditAction | string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonObject;
}) {
  return db.auditLog.create({
    data: {
      restaurantId: input.restaurantId,
      userId: input.userId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: input.metadata
    }
  });
}

export async function listAuditLogs(input: { restaurantId: string; limit?: number }) {
  return db.auditLog.findMany({
    where: { restaurantId: input.restaurantId },
    orderBy: { createdAt: "desc" },
    take: input.limit ?? 50,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      }
    }
  });
}
