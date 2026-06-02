import { execFileSync } from "node:child_process";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required for browser E2E. Use a disposable local PostgreSQL database.");
}

if (!/(localhost|127\.0\.0\.1|host=\/tmp|test|e2e)/.test(databaseUrl)) {
  throw new Error("Refusing to reset a non-local/non-test DATABASE_URL for E2E.");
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
