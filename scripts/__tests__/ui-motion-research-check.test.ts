import { describe, expect, it } from "vitest";
import { summarizeResearchChecks, validateResearchLedger } from "../ui-motion-research-check";

const validLedger = {
  version: 1,
  queries: [{ id: "motion-accessibility" }],
  entries: [
    {
      queryId: "motion-accessibility",
      url: "https://web.dev/learn/accessibility/motion/",
      sourceTitle: "web.dev motion accessibility",
      sourceType: "official-doc",
      patternName: "Reduced motion media query",
      whyUseful: "Defines a platform-backed way to reduce nonessential motion.",
      smartMenuFit: "global",
      applyToComponents: ["src/app/globals.css", "docs/product/UI_MOTION_SYSTEM.md"],
      accessibilityNotes: "Use prefers-reduced-motion and keep the UI usable with reduced motion.",
      copyrightRisk: "low",
      decision: "adapt"
    }
  ]
};

describe("ui motion research ledger checks", () => {
  it("passes a scoped source ledger with reduced-motion notes", () => {
    const checks = validateResearchLedger(validLedger, { allowedQueryIds: ["motion-accessibility"] });

    expect(summarizeResearchChecks(checks).fail).toBe(0);
    expect(checks.map((check) => check.code)).toContain("research-ledger-ready");
  });

  it("fails adopted entries without reduced-motion notes", () => {
    const checks = validateResearchLedger(
      {
        ...validLedger,
        entries: [{ ...validLedger.entries[0], accessibilityNotes: "Decorative movement only." }]
      },
      { allowedQueryIds: ["motion-accessibility"] }
    );

    expect(checks.filter((check) => check.severity === "fail").map((check) => check.code)).toContain("entry-1-reduced-motion");
  });

  it("rejects high-copyright-risk adopted sources", () => {
    const checks = validateResearchLedger(
      {
        ...validLedger,
        entries: [{ ...validLedger.entries[0], copyrightRisk: "high", decision: "adopt" }]
      },
      { allowedQueryIds: ["motion-accessibility"] }
    );

    expect(checks.filter((check) => check.severity === "fail").map((check) => check.code)).toContain("entry-1-copyright-boundary");
  });

  it("fails query ids that are not in the canonical manifest", () => {
    const checks = validateResearchLedger(
      {
        ...validLedger,
        queries: [{ id: "invented-query" }],
        entries: [{ ...validLedger.entries[0], queryId: "invented-query" }]
      },
      { allowedQueryIds: ["motion-accessibility"] }
    );

    expect(checks.filter((check) => check.severity === "fail").map((check) => check.code)).toEqual(
      expect.arrayContaining(["canonical-query-ids", "entry-1-canonical-query"])
    );
  });

  it("rejects backend API paths in UI motion applyToComponents", () => {
    const checks = validateResearchLedger(
      {
        ...validLedger,
        entries: [{ ...validLedger.entries[0], applyToComponents: ["src/app/api/public/orders/route.ts"] }]
      },
      { allowedQueryIds: ["motion-accessibility"] }
    );

    expect(checks.filter((check) => check.severity === "fail").map((check) => check.code)).toContain("entry-1-components");
  });

  it("flags broader payment, POS, and AI boundary language", () => {
    const checks = validateResearchLedger(
      {
        ...validLedger,
        entries: [{ ...validLedger.entries[0], whyUseful: "Adds online payments and POS system motion." }]
      },
      { allowedQueryIds: ["motion-accessibility"] }
    );

    expect(checks.filter((check) => check.severity === "fail").map((check) => check.code)).toContain("entry-1-v1-boundary");
  });
});
