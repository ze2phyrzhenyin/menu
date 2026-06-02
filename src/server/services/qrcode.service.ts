import { db } from "@/lib/db";
import { tableQrPath } from "@/lib/qrcode";

export function generateTableQRCodeUrl(restaurantSlug: string, tableCode: string, locale = "fr") {
  return tableQrPath(locale, restaurantSlug, tableCode);
}

export async function listQRCodes(restaurantId: string) {
  return db.qRCode.findMany({
    where: { restaurantId },
    include: { table: true },
    orderBy: { createdAt: "asc" }
  });
}

export function buildTableQrPayload(locale: string, restaurantSlug: string, tableCode: string) {
  return { path: generateTableQRCodeUrl(restaurantSlug, tableCode, locale) };
}
