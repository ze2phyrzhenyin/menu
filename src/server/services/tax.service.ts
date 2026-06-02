import { db } from "@/lib/db";

export async function getTaxRateForMenuItem(menuItemId: string) {
  const menuItem = await db.menuItem.findUnique({
    where: { id: menuItemId },
    include: { taxRate: true }
  });
  return menuItem?.taxRate ?? null;
}

export async function createDefaultTaxRates(restaurantId: string) {
  const rows = [
    { name: "TVA 10%", rate: "0.1000" },
    { name: "TVA 20%", rate: "0.2000" },
    { name: "TVA 5.5%", rate: "0.0550" }
  ];
  return Promise.all(
    rows.map((row) =>
      db.taxRate.upsert({
        where: { restaurantId_name: { restaurantId, name: row.name } },
        update: { rate: row.rate, active: true, country: "FR" },
        create: { restaurantId, name: row.name, rate: row.rate, country: "FR", active: true }
      })
    )
  );
}
