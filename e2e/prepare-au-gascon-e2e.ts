import { execFileSync } from "node:child_process";
import { PrismaClient, UserRole } from "@prisma/client";
import { hashPassword } from "../src/server/auth/password";

const databaseUrl = process.env.DATABASE_URL;
const demoPassword = process.env.E2E_PASSWORD ?? "demo-password-replace-before-use";

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required for Au Gascon browser E2E. Use a disposable local PostgreSQL database.");
}

if (!/(localhost|127\.0\.0\.1|host=\/tmp|test|e2e|rehearsal)/.test(databaseUrl)) {
  throw new Error("Refusing to reset a non-local/non-test DATABASE_URL for Au Gascon E2E.");
}

const env = { ...process.env, DATABASE_URL: databaseUrl };

execFileSync("pnpm", ["prisma", "db", "push", "--force-reset", "--skip-generate"], {
  env,
  stdio: "inherit"
});

execFileSync("pnpm", ["db:seed"], {
  env,
  stdio: "inherit"
});

const prisma = new PrismaClient();

async function prepareAuGasconTenant() {
  const restaurant = await prisma.restaurant.upsert({
    where: { slug: "au-gascon" },
    update: {
      name: "Au Gascon",
      legalName: "Au Gascon",
      defaultLocale: "fr",
      supportedLocales: ["fr", "en", "zh"],
      currency: "EUR",
      timezone: "Europe/Paris",
      isActive: true
    },
    create: {
      slug: "au-gascon",
      name: "Au Gascon",
      legalName: "Au Gascon",
      defaultLocale: "fr",
      supportedLocales: ["fr", "en", "zh"],
      currency: "EUR",
      timezone: "Europe/Paris",
      isActive: true
    }
  });

  const tax10 = await prisma.taxRate.upsert({
    where: { restaurantId_name: { restaurantId: restaurant.id, name: "TVA 10%" } },
    update: { rate: "0.1000", active: true, country: "FR" },
    create: { restaurantId: restaurant.id, name: "TVA 10%", rate: "0.1000", country: "FR", active: true }
  });
  await prisma.taxRate.upsert({
    where: { restaurantId_name: { restaurantId: restaurant.id, name: "TVA 20%" } },
    update: { rate: "0.2000", active: true, country: "FR" },
    create: { restaurantId: restaurant.id, name: "TVA 20%", rate: "0.2000", country: "FR", active: true }
  });
  await prisma.taxRate.upsert({
    where: { restaurantId_name: { restaurantId: restaurant.id, name: "TVA 5.5%" } },
    update: { rate: "0.0550", active: true, country: "FR" },
    create: { restaurantId: restaurant.id, name: "TVA 5.5%", rate: "0.0550", country: "FR", active: true }
  });

  await prisma.restaurantSettings.upsert({
    where: { restaurantId: restaurant.id },
    update: {
      orderConfirmationRequired: true,
      allowGuestOrdering: true,
      defaultTaxRateId: tax10.id,
      serviceFeeEnabled: false,
      serviceFeeRate: null
    },
    create: {
      restaurantId: restaurant.id,
      orderConfirmationRequired: true,
      allowGuestOrdering: true,
      defaultTaxRateId: tax10.id,
      serviceFeeEnabled: false
    }
  });

  const tables = [
    { code: "T01", label: "Table 1", zone: "Salle", seats: 2 },
    { code: "T02", label: "Table 2", zone: "Salle", seats: 4 },
    { code: "TER01", label: "Terrasse 1", zone: "Terrasse", seats: 2 }
  ];
  for (const tableRow of tables) {
    const table = await prisma.diningTable.upsert({
      where: { restaurantId_code: { restaurantId: restaurant.id, code: tableRow.code } },
      update: { ...tableRow, isActive: true },
      create: { restaurantId: restaurant.id, ...tableRow, isActive: true }
    });
    await prisma.qRCode.upsert({
      where: { code: `${restaurant.slug}-${table.code}` },
      update: {
        restaurantId: restaurant.id,
        tableId: table.id,
        url: `/fr/r/${restaurant.slug}/t/${table.code}`,
        status: "ACTIVE"
      },
      create: {
        restaurantId: restaurant.id,
        tableId: table.id,
        code: `${restaurant.slug}-${table.code}`,
        url: `/fr/r/${restaurant.slug}/t/${table.code}`,
        status: "ACTIVE"
      }
    });
  }

  const passwordHash = hashPassword(demoPassword);
  const users = [
    { email: "au-owner@example.invalid", name: "Au Gascon Owner", role: UserRole.OWNER },
    { email: "au-waiter@example.invalid", name: "Au Gascon Waiter", role: UserRole.WAITER },
    { email: "au-kitchen@example.invalid", name: "Au Gascon Kitchen", role: UserRole.KITCHEN }
  ];
  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        restaurantId: restaurant.id,
        name: user.name,
        role: user.role,
        passwordHash,
        isActive: true
      },
      create: {
        restaurantId: restaurant.id,
        email: user.email,
        name: user.name,
        role: user.role,
        passwordHash,
        isActive: true
      }
    });
  }
}

prepareAuGasconTenant()
  .then(async () => {
    await prisma.$disconnect();
    execFileSync("pnpm", ["run", "menu:import", "--", "--file", "data/au-gascon-menu.import.json", "--apply"], {
      env,
      stdio: "inherit"
    });
  })
  .catch(async (error: unknown) => {
    await prisma.$disconnect();
    const message = error instanceof Error ? error.message : "Unknown Au Gascon E2E setup error";
    console.error(message);
    process.exitCode = 1;
  });
