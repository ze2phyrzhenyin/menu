import { describe, expect, it } from "vitest";
import { rowsFromCsv, validateDecisionRow, type DecisionRow } from "../apply-au-gascon-decisions";

const headers = [
  "sku",
  "current allergens",
  "current dietary tags",
  "current TVA",
  "kitchen allergen status",
  "kitchen corrected allergens",
  "kitchen dietary status",
  "kitchen corrected dietary tags",
  "accounting TVA status",
  "accounting corrected TVA",
  "price decision",
  "reviewer name",
  "reviewer role",
  "source notes"
];

function decisionRow(overrides: Partial<DecisionRow> = {}): DecisionRow {
  return {
    sku: "SOFTS-COCA-COLA-33CL",
    "current allergens": "TO CONFIRM",
    "current dietary tags": "TO CONFIRM",
    "current TVA": "TVA 10%",
    "kitchen allergen status": "",
    "kitchen corrected allergens": "",
    "kitchen dietary status": "",
    "kitchen corrected dietary tags": "",
    "accounting TVA status": "",
    "accounting corrected TVA": "",
    "price decision": "",
    "reviewer name": "",
    "reviewer role": "",
    "source notes": "",
    ...overrides
  };
}

function csvCell(value: string): string {
  return value.includes(",") || value.includes('"') ? `"${value.replaceAll('"', '""')}"` : value;
}

function csvForRows(rows: DecisionRow[]): string {
  return `${headers.join(",")}\n${rows
    .map((row) => headers.map((header) => csvCell(row[header] ?? "")).join(","))
    .join("\n")}\n`;
}

describe("Au Gascon human decision import helpers", () => {
  it("parses quoted CSV cells without treating blank decisions as confirmations", () => {
    const rows = rowsFromCsv(
      csvForRows([
        decisionRow({
          sku: "SOFTS-ORANGINA-33CL",
          "price decision": "3,00"
        })
      ])
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].sku).toBe("SOFTS-ORANGINA-33CL");
    expect(rows[0]["price decision"]).toBe("3,00");
    expect(validateDecisionRow(rows[0]).messages).toContain("no human review statuses filled");
  });

  it("requires explicit status, reviewer metadata, and source notes", () => {
    const result = validateDecisionRow(
      decisionRow({
        "kitchen allergen status": "CONFIRMED",
        "kitchen dietary status": "CONFIRMED",
        "accounting TVA status": "CONFIRMED"
      })
    );

    expect(result.statuses).toBeUndefined();
    expect(result.messages).toEqual(
      expect.arrayContaining(["reviewer name is required", "reviewer role is required", "source notes are required"])
    );
  });

  it("blocks confirming TO CONFIRM fields without explicit none or corrected codes", () => {
    const result = validateDecisionRow(
      decisionRow({
        "kitchen allergen status": "CONFIRMED",
        "kitchen dietary status": "CONFIRMED",
        "accounting TVA status": "CONFIRMED",
        "reviewer name": "Kitchen Lead",
        "reviewer role": "kitchen lead",
        "source notes": "Recipe binder checked."
      })
    );

    expect(result.statuses).toBeUndefined();
    expect(result.messages).toEqual(
      expect.arrayContaining([
        "missing allergens require explicit 'none' or corrected allergen codes",
        "missing dietary tags require explicit 'none' or corrected dietary tag codes"
      ])
    );
  });

  it("accepts complete rows that explicitly confirm no current allergens or tags", () => {
    const result = validateDecisionRow(
      decisionRow({
        "kitchen allergen status": "CONFIRMED",
        "kitchen corrected allergens": "none",
        "kitchen dietary status": "CONFIRMED",
        "kitchen corrected dietary tags": "none",
        "accounting TVA status": "CONFIRMED",
        "accounting corrected TVA": "TVA 10%",
        "price decision": "current accepted",
        "reviewer name": "Owner",
        "reviewer role": "owner/accounting",
        "source notes": "Supplier label and accounting review checked."
      })
    );

    expect(result.messages).toEqual([]);
    expect(result.statuses).toEqual({
      allergenStatus: "CONFIRMED",
      dietaryTagStatus: "CONFIRMED",
      tvaStatus: "CONFIRMED"
    });
  });

  it("blocks corrected structured values that have not been updated on the menu item first", () => {
    const result = validateDecisionRow(
      decisionRow({
        "current allergens": "milk",
        "kitchen allergen status": "CONFIRMED",
        "kitchen corrected allergens": "milk; gluten",
        "kitchen dietary status": "NEEDS_REVIEW",
        "accounting TVA status": "CONFIRMED",
        "reviewer name": "Kitchen Lead",
        "reviewer role": "kitchen lead",
        "source notes": "Recipe binder checked."
      })
    );

    expect(result.statuses).toBeUndefined();
    expect(result.messages).toContain("corrected allergens differ from current structured data; update menu item allergens first");
  });

  it("blocks non-confirmed statuses from CSV apply", () => {
    const result = validateDecisionRow(
      decisionRow({
        "kitchen allergen status": "NEEDS_REVIEW",
        "kitchen dietary status": "REJECTED",
        "accounting TVA status": "NEEDS_REVIEW",
        "price decision": "current accepted",
        "reviewer name": "Owner",
        "reviewer role": "owner/accounting",
        "source notes": "Restaurant reviewer intentionally left this row unresolved."
      })
    );

    expect(result.statuses).toBeUndefined();
    expect(result.messages).toEqual(
      expect.arrayContaining([
        "kitchen allergen status must be CONFIRMED before CSV apply",
        "kitchen dietary status must be CONFIRMED before CSV apply",
        "accounting TVA status must be CONFIRMED before CSV apply"
      ])
    );
  });

  it("blocks technical placeholder rows before apply", () => {
    const result = validateDecisionRow(
      decisionRow({
        "kitchen allergen status": "NEEDS_REVIEW",
        "kitchen dietary status": "NEEDS_REVIEW",
        "accounting TVA status": "NEEDS_REVIEW",
        "reviewer name": "Pending restaurant reviewers",
        "reviewer role": "owner/manager; kitchen lead; accounting/TVA reviewer",
        "source notes": "Technical placeholder only; restaurant kitchen/accounting source not yet provided."
      })
    );

    expect(result.statuses).toBeUndefined();
    expect(result.messages).toContain("technical placeholder rows must be replaced with restaurant reviewer source before apply");
  });

  it("blocks price decisions that still need accounting review", () => {
    const result = validateDecisionRow(
      decisionRow({
        "kitchen allergen status": "NEEDS_REVIEW",
        "kitchen dietary status": "NEEDS_REVIEW",
        "accounting TVA status": "NEEDS_REVIEW",
        "price decision": "NEEDS_REVIEW",
        "reviewer name": "Owner",
        "reviewer role": "owner/accounting",
        "source notes": "Accounting source has not confirmed the pilot price yet."
      })
    );

    expect(result.statuses).toBeUndefined();
    expect(result.messages).toContain("price decision still needs accounting review");
  });
});
