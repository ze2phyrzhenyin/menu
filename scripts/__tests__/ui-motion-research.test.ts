import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadResearchManifest, renderResearchBrief, runResearchBrief } from "../ui-motion-research";

const tempRoots: string[] = [];

function makeRoot() {
  const root = join(tmpdir(), `smart-menu-ui-motion-research-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  tempRoots.push(root);
  mkdirSync(join(root, "docs/product"), { recursive: true });
  writeFileSync(
    join(root, "docs/product/UI_MOTION_RESEARCH_QUERIES.json"),
    JSON.stringify(
      {
        version: 1,
        sourcePolicy: {
          preferredSourceTypes: ["official-doc"],
          preferredDomains: ["web.dev"],
          mustAvoid: ["copying source code"]
        },
        queries: [
          {
            id: "motion-accessibility",
            surface: "global",
            query: "prefers reduced motion",
            targetComponents: ["src/app/globals.css"],
            patternsToLookFor: ["reduced motion fallback"]
          }
        ]
      },
      null,
      2
    )
  );
  return root;
}

afterEach(() => {
  for (const root of tempRoots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("ui motion research brief", () => {
  it("renders queries and guardrails from the manifest", () => {
    const root = makeRoot();
    const manifest = loadResearchManifest(root);
    const brief = renderResearchBrief(manifest);

    expect(brief).toContain("motion-accessibility");
    expect(brief).toContain("prefers reduced motion");
    expect(brief).toContain("copying source code");
  });

  it("writes a research brief and ledger template when requested", () => {
    const root = makeRoot();
    const result = runResearchBrief({ rootDir: root, date: "2026-06-05", write: true });

    expect(result.outDir).toContain("2026-06-05");
    expect(result.ledgerTemplate.queries).toHaveLength(1);
  });
});
