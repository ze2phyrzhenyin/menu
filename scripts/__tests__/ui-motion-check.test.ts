import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runUiMotionChecks, summarizeUiMotionChecks } from "../ui-motion-check";

const tempRoots: string[] = [];

function makeRoot(css: string) {
  const root = join(tmpdir(), `smart-menu-ui-motion-check-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  tempRoots.push(root);
  mkdirSync(join(root, "src/app"), { recursive: true });
  mkdirSync(join(root, "docs/product"), { recursive: true });
  mkdirSync(join(root, ".agents/skills/smart-menu-ui-motion"), { recursive: true });
  writeFileSync(join(root, "src/app/globals.css"), css);
  writeFileSync(join(root, "docs/product/UI_MOTION_SYSTEM.md"), "# UI Motion System\n");
  writeFileSync(join(root, ".agents/skills/smart-menu-ui-motion/SKILL.md"), "---\nname: smart-menu-ui-motion\ndescription: Test\n---\n");
  return root;
}

afterEach(() => {
  for (const root of tempRoots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("ui motion checks", () => {
  it("fails motion CSS without reduced-motion fallback", () => {
    const root = makeRoot(".card { transition: transform 140ms ease; }\n");
    const checks = runUiMotionChecks({ rootDir: root });

    expect(checks.filter((check) => check.severity === "fail").map((check) => check.code)).toContain("reduced-motion");
  });

  it("passes scoped durations and reduced-motion fallback", () => {
    const root = makeRoot(
      [
        "html { scroll-behavior: smooth; }",
        ".card { transition: transform 180ms ease; }",
        "@media (prefers-reduced-motion: reduce) {",
        "  html { scroll-behavior: auto; }",
        "  * { transition-duration: 0.01ms !important; }",
        "}"
      ].join("\n")
    );
    const checks = runUiMotionChecks({ rootDir: root });

    expect(summarizeUiMotionChecks(checks).fail).toBe(0);
    expect(checks.map((check) => check.code)).toContain("ui-motion-ready");
  });

  it("fails long durations", () => {
    const root = makeRoot(
      [
        ".card { transition: transform 450ms ease; }",
        "@media (prefers-reduced-motion: reduce) {",
        "  * { transition-duration: 0.01ms !important; }",
        "}"
      ].join("\n")
    );
    const checks = runUiMotionChecks({ rootDir: root });

    expect(checks.filter((check) => check.severity === "fail").map((check) => check.code)).toContain("duration-limit");
  });
});
