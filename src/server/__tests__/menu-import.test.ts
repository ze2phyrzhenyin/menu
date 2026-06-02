import { describe, expect, it } from "vitest";
import sampleMenu from "../../../data/menu.sample.json";
import {
  DEFAULT_MENU_IMPORT_REFERENCE,
  executeMenuImport,
  validateMenuImportDocument,
  type MenuImportDocument
} from "../menu-import";

function cloneSample(): MenuImportDocument {
  return structuredClone(sampleMenu) as MenuImportDocument;
}

function errorCodes(document: MenuImportDocument): string[] {
  return validateMenuImportDocument(document, DEFAULT_MENU_IMPORT_REFERENCE).errors.map((error) => error.code);
}

describe("menu import validation", () => {
  it("accepts the legal sample menu", () => {
    const result = validateMenuImportDocument(cloneSample(), DEFAULT_MENU_IMPORT_REFERENCE);

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.stats.items).toBeGreaterThanOrEqual(4);
  });

  it("rejects items without a price", () => {
    const document = cloneSample();
    delete document.items[0].price;
    delete document.items[0].priceCents;

    expect(errorCodes(document)).toContain("MISSING_PRICE");
  });

  it("rejects unknown allergens", () => {
    const document = cloneSample();
    document.items[0].allergens = ["dragon-fruit-shell"];

    expect(errorCodes(document)).toContain("UNKNOWN_ALLERGEN");
  });

  it("rejects unconfigured TVA names", () => {
    const document = cloneSample();
    document.items[0].taxRateName = "TVA 7%";

    expect(errorCodes(document)).toContain("UNKNOWN_TAX_RATE");
  });

  it("rejects duplicate SKUs", () => {
    const document = cloneSample();
    document.items[1].sku = document.items[0].sku;

    expect(errorCodes(document)).toContain("DUPLICATE_SKU");
  });

  it("rejects duplicate translated item names in the same locale", () => {
    const document = cloneSample();
    document.items[1].translations.fr.name = document.items[0].translations.fr.name;

    expect(errorCodes(document)).toContain("DUPLICATE_ITEM_TRANSLATION");
  });

  it("does not call the writer in dry-run mode", async () => {
    let writes = 0;
    const result = await executeMenuImport(cloneSample(), {
      apply: false,
      write: async () => {
        writes += 1;
      }
    });

    expect(result.ok).toBe(true);
    expect(result.applied).toBe(false);
    expect(writes).toBe(0);
  });

  it("calls the writer exactly once in apply mode", async () => {
    let writes = 0;
    const result = await executeMenuImport(cloneSample(), {
      apply: true,
      write: async () => {
        writes += 1;
      }
    });

    expect(result.ok).toBe(true);
    expect(result.applied).toBe(true);
    expect(writes).toBe(1);
  });

  it("accepts menu bundle choice groups", () => {
    const document = cloneSample();
    document.items[0].bundleChoices = [
      {
        name: "Entrée au choix",
        options: [{ name: "Salade" }, { name: "Rillettes" }]
      }
    ];

    const result = validateMenuImportDocument(document, DEFAULT_MENU_IMPORT_REFERENCE);

    expect(result.ok).toBe(true);
  });
});
