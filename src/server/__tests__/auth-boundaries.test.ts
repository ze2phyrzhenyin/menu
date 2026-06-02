import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");

function routeFiles() {
  const manifest = readFileSync(join(repoRoot, "tsconfig.json"), "utf8");
  expect(manifest).toContain("compilerOptions");
  return execSync("rg --files src/app/api", { cwd: repoRoot, encoding: "utf8" })
    .split("\n")
    .filter((file) => file.endsWith(".ts"));
}

describe("auth boundaries", () => {
  it("does not import mock actor helpers from API routes", () => {
    const offenders = routeFiles().filter((file) => {
      const source = readFileSync(join(repoRoot, file), "utf8");
      return /mock-actor|getMockActor|mockActor/.test(source);
    });

    expect(offenders).toEqual([]);
  });
});
