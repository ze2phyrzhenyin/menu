import { describe, expect, it } from "vitest";
import {
  computeMenuPublicationChecksum,
  menuPublicationEvidenceToHtml,
  stableJson,
  summarizeMenuPublicationDrift
} from "@/server/services/menu-publication.service";

describe("menu publication serialization", () => {
  it("serializes objects with stable key order", () => {
    const left = stableJson({
      restaurant: { slug: "au-gascon", name: "Au Gascon" },
      items: [{ name: "Menu midi", priceCents: 1990 }]
    });
    const right = stableJson({
      items: [{ priceCents: 1990, name: "Menu midi" }],
      restaurant: { name: "Au Gascon", slug: "au-gascon" }
    });

    expect(left).toBe(right);
  });

  it("computes the same checksum for equivalent snapshots", () => {
    const first = computeMenuPublicationChecksum({
      schemaVersion: 1,
      restaurant: { slug: "au-gascon", supportedLocales: ["fr", "en", "zh"] },
      categories: [{ id: "cat-1", items: [{ id: "item-1", basePriceCents: 1200 }] }]
    });
    const second = computeMenuPublicationChecksum({
      categories: [{ items: [{ basePriceCents: 1200, id: "item-1" }], id: "cat-1" }],
      restaurant: { supportedLocales: ["fr", "en", "zh"], slug: "au-gascon" },
      schemaVersion: 1
    });

    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
  });

  it("renders printable publication evidence without leaking raw JSON", () => {
    const html = menuPublicationEvidenceToHtml({
      id: "publication-1",
      restaurantId: "restaurant-1",
      version: 3,
      checksum: "abc123",
      totalItems: 2,
      activeItems: 2,
      notes: "Owner sign-off <confirmed>",
      createdAt: "2026-05-28T10:00:00.000Z",
      publishedBy: { name: "Owner", email: "owner@example.invalid", role: "OWNER" },
      gateSummary: { publishable: true, issues: [] },
      snapshot: {
        restaurant: { slug: "au-gascon" },
        categories: [
          {
            translations: [{ locale: "fr", name: "Menus" }],
            items: [
              { isSoldOut: false, translations: [{ locale: "fr", name: "Menu découverte" }] },
              { isSoldOut: true, translations: [{ locale: "fr", name: "Cassoulet <sold out>" }] }
            ]
          }
        ]
      }
    });

    expect(html).toContain("Locked menu publication evidence");
    expect(html).toContain("Version: v3");
    expect(html).toContain("Checksum");
    expect(html).toContain("Owner sign-off &lt;confirmed&gt;");
    expect(html).toContain("Cassoulet &lt;sold out&gt;");
    expect(html).toContain("Owner / manager");
    expect(html).toContain("window.print()");
  });

  it("summarizes menu drift against the latest locked publication", () => {
    const previousSnapshot = {
      categories: [
        {
          items: [
            {
              id: "item-1",
              sku: "MIDI",
              basePriceCents: 1990,
              currency: "EUR",
              taxRate: { rate: "10" },
              isSoldOut: false,
              translations: [{ locale: "fr", name: "Menu midi" }],
              allergens: [{ code: "milk" }],
              dietaryTags: []
            },
            {
              id: "item-2",
              sku: "OLD",
              basePriceCents: 1200,
              currency: "EUR",
              taxRate: { rate: "10" },
              isSoldOut: false,
              translations: [{ locale: "fr", name: "Ancien plat" }]
            }
          ]
        }
      ]
    };
    const currentSnapshot = {
      categories: [
        {
          items: [
            {
              id: "item-1",
              sku: "MIDI",
              basePriceCents: 2190,
              currency: "EUR",
              taxRate: { rate: "20" },
              isSoldOut: true,
              translations: [{ locale: "fr", name: "Menu midi" }],
              allergens: [{ code: "milk" }],
              dietaryTags: []
            },
            {
              id: "item-3",
              sku: "NEW",
              basePriceCents: 900,
              currency: "EUR",
              taxRate: { rate: "10" },
              isSoldOut: false,
              translations: [{ locale: "fr", name: "Nouveau plat" }]
            }
          ]
        }
      ]
    };

    const summary = summarizeMenuPublicationDrift({
      currentSnapshot,
      currentChecksum: computeMenuPublicationChecksum(currentSnapshot),
      currentPublication: null,
      latestPublication: {
        version: 2,
        checksum: computeMenuPublicationChecksum(previousSnapshot),
        createdAt: "2026-05-28T10:00:00.000Z",
        snapshot: previousSnapshot
      }
    });

    expect(summary.status).toBe("changed_since_latest");
    expect(summary.qrPrintRecommendation).toBe("lock_menu_before_printing");
    expect(summary.counts).toMatchObject({ addedItems: 1, removedItems: 1, changedItems: 1 });
    expect(summary.changedItems[0]).toMatchObject({ menuItemId: "item-1", reasons: ["price", "tva", "availability"] });
    expect(summary.addedItems[0]?.name).toBe("Nouveau plat");
    expect(summary.removedItems[0]?.name).toBe("Ancien plat");
  });

  it("marks QR printing safe when the current snapshot is already locked", () => {
    const snapshot = {
      categories: [{ items: [{ id: "item-1", translations: [{ locale: "fr", name: "Cassoulet" }] }] }]
    };
    const checksum = computeMenuPublicationChecksum(snapshot);

    const summary = summarizeMenuPublicationDrift({
      currentSnapshot: snapshot,
      currentChecksum: checksum,
      currentPublication: { version: 4, checksum, createdAt: "2026-05-28T10:00:00.000Z" },
      latestPublication: { version: 4, checksum, createdAt: "2026-05-28T10:00:00.000Z", snapshot }
    });

    expect(summary.status).toBe("current_locked");
    expect(summary.qrPrintRecommendation).toBe("safe_to_print_locked_version");
    expect(summary.lockedVersion).toBe(4);
  });
});
