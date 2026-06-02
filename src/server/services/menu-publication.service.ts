import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getMenuPublishGateSummary } from "@/server/services/menu-publish-gate.service";
import { DomainError } from "@/server/services/order.service";
import { resolveRestaurantId } from "@/server/services/restaurant.service";
import { writeAuditLog } from "@/server/services/audit.service";

type JsonRecord = Record<string, unknown>;

type PublicationEvidenceInput = {
  id: string;
  restaurantId: string;
  version: number;
  checksum: string;
  totalItems: number;
  activeItems: number;
  notes: string | null;
  createdAt: Date | string;
  publishedBy?: { name: string | null; email: string; role: string } | null;
  gateSummary: unknown;
  snapshot: unknown;
};

export type MenuPublicationDriftItem = {
  menuItemId: string;
  sku: string | null;
  name: string;
  reasons: string[];
};

export type MenuPublicationDriftSummary = {
  generatedAt: string;
  status: "no_locked_version" | "current_locked" | "changed_since_latest";
  message: string;
  qrPrintRecommendation: "lock_menu_before_printing" | "safe_to_print_locked_version" | "no_locked_version";
  currentChecksum: string;
  latestChecksum: string | null;
  latestVersion: number | null;
  latestCreatedAt: string | null;
  lockedVersion: number | null;
  counts: {
    currentItems: number;
    currentActiveItems: number;
    latestItems: number;
    latestActiveItems: number;
    addedItems: number;
    removedItems: number;
    changedItems: number;
  };
  addedItems: MenuPublicationDriftItem[];
  removedItems: MenuPublicationDriftItem[];
  changedItems: MenuPublicationDriftItem[];
};

function normalizeForStableJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeForStableJson);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as JsonRecord)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, nested]) => [key, normalizeForStableJson(nested)])
    );
  }
  return value;
}

export function stableJson(value: unknown): string {
  return JSON.stringify(normalizeForStableJson(value));
}

export function computeMenuPublicationChecksum(snapshot: unknown): string {
  return createHash("sha256").update(stableJson(snapshot)).digest("hex");
}

function htmlText(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function snapshotTranslationName(translations: unknown): string {
  const rows = asArray(translations).map(asRecord);
  const fr = rows.find((row) => row.locale === "fr");
  return String(fr?.name ?? rows[0]?.name ?? "Untitled");
}

function snapshotItems(snapshot: unknown) {
  const rows = new Map<string, JsonRecord>();
  const categories = asArray(asRecord(snapshot).categories).map(asRecord);
  for (const category of categories) {
    for (const item of asArray(category.items).map(asRecord)) {
      const id = String(item.id ?? "");
      if (id) rows.set(id, item);
    }
  }
  return rows;
}

function snapshotActiveItemCount(snapshot: unknown) {
  return Array.from(snapshotItems(snapshot).values()).filter((item) => item.isSoldOut !== true).length;
}

function snapshotItemLabel(item: JsonRecord): MenuPublicationDriftItem {
  return {
    menuItemId: String(item.id ?? ""),
    sku: typeof item.sku === "string" && item.sku.trim() ? item.sku : null,
    name: snapshotTranslationName(item.translations),
    reasons: []
  };
}

function itemChangeReasons(previous: JsonRecord, current: JsonRecord): string[] {
  const reasons: string[] = [];
  if (previous.basePriceCents !== current.basePriceCents || previous.currency !== current.currency) reasons.push("price");
  if (stableJson(previous.taxRate) !== stableJson(current.taxRate)) reasons.push("tva");
  if (previous.isSoldOut !== current.isSoldOut) reasons.push("availability");
  if (
    previous.isRecommended !== current.isRecommended ||
    previous.isSignature !== current.isSignature ||
    previous.isNew !== current.isNew ||
    previous.isAlcohol !== current.isAlcohol ||
    previous.spiceLevel !== current.spiceLevel
  ) {
    reasons.push("flags");
  }
  if (stableJson(previous.translations) !== stableJson(current.translations)) reasons.push("translations");
  if (stableJson(previous.allergens) !== stableJson(current.allergens)) reasons.push("allergens");
  if (stableJson(previous.dietaryTags) !== stableJson(current.dietaryTags)) reasons.push("dietary tags");
  if (stableJson(previous.modifiers) !== stableJson(current.modifiers)) reasons.push("choices");
  if (stableJson(previous.complianceReview) !== stableJson(current.complianceReview)) reasons.push("review status");
  if (reasons.length === 0 && stableJson(previous) !== stableJson(current)) reasons.push("other menu data");
  return reasons;
}

export function summarizeMenuPublicationDrift(input: {
  currentSnapshot: unknown;
  currentChecksum: string;
  currentPublication: { version: number; checksum: string; createdAt: Date | string } | null;
  latestPublication: { version: number; checksum: string; createdAt: Date | string; snapshot: unknown } | null;
}): MenuPublicationDriftSummary {
  const currentItems = snapshotItems(input.currentSnapshot);
  const latestItems = input.latestPublication ? snapshotItems(input.latestPublication.snapshot) : new Map<string, JsonRecord>();
  const addedItems: MenuPublicationDriftItem[] = [];
  const removedItems: MenuPublicationDriftItem[] = [];
  const changedItems: MenuPublicationDriftItem[] = [];

  for (const [menuItemId, current] of currentItems.entries()) {
    const previous = latestItems.get(menuItemId);
    if (!previous) {
      addedItems.push({ ...snapshotItemLabel(current), reasons: ["new in current menu"] });
      continue;
    }
    const reasons = itemChangeReasons(previous, current);
    if (reasons.length > 0) changedItems.push({ ...snapshotItemLabel(current), reasons });
  }

  for (const [menuItemId, previous] of latestItems.entries()) {
    if (!currentItems.has(menuItemId)) {
      removedItems.push({ ...snapshotItemLabel(previous), reasons: ["missing from current menu"] });
    }
  }

  const hasLockedVersion = Boolean(input.latestPublication);
  const status = !hasLockedVersion
    ? "no_locked_version"
    : input.currentPublication
      ? "current_locked"
      : "changed_since_latest";
  const message =
    status === "no_locked_version"
      ? "No locked menu version exists yet. Lock a reviewed menu before printing QR codes."
      : status === "current_locked"
        ? `Current menu matches locked version v${input.currentPublication?.version}.`
        : "Current menu differs from the latest locked version. Review and lock a new version before printing QR codes.";

  return {
    generatedAt: new Date().toISOString(),
    status,
    message,
    qrPrintRecommendation:
      status === "current_locked" ? "safe_to_print_locked_version" : status === "no_locked_version" ? "no_locked_version" : "lock_menu_before_printing",
    currentChecksum: input.currentChecksum,
    latestChecksum: input.latestPublication?.checksum ?? null,
    latestVersion: input.latestPublication?.version ?? null,
    latestCreatedAt: input.latestPublication ? new Date(input.latestPublication.createdAt).toISOString() : null,
    lockedVersion: input.currentPublication?.version ?? null,
    counts: {
      currentItems: currentItems.size,
      currentActiveItems: snapshotActiveItemCount(input.currentSnapshot),
      latestItems: latestItems.size,
      latestActiveItems: input.latestPublication ? snapshotActiveItemCount(input.latestPublication.snapshot) : 0,
      addedItems: addedItems.length,
      removedItems: removedItems.length,
      changedItems: changedItems.length
    },
    addedItems: addedItems.slice(0, 20),
    removedItems: removedItems.slice(0, 20),
    changedItems: changedItems.slice(0, 20)
  };
}

export function menuPublicationEvidenceToHtml(publication: PublicationEvidenceInput): string {
  const gateSummary = asRecord(publication.gateSummary);
  const snapshot = asRecord(publication.snapshot);
  const restaurant = asRecord(snapshot.restaurant);
  const categories = asArray(snapshot.categories).map(asRecord);
  const categoryRows = categories
    .map((category) => {
      const items = asArray(category.items).map(asRecord);
      const categoryName = snapshotTranslationName(category.translations);
      const activeCount = items.filter((item) => item.isSoldOut !== true).length;
      return `<tr>
        <td>${htmlText(categoryName)}</td>
        <td>${items.length}</td>
        <td>${activeCount}</td>
        <td>${htmlText(items.slice(0, 6).map((item) => snapshotTranslationName(item.translations)).join(", "))}</td>
      </tr>`;
    })
    .join("\n");
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Menu publication evidence - v${publication.version}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 24px; color: #1f2933; }
    h1 { margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 12px; }
    th, td { border: 1px solid #d0d5dd; padding: 8px; vertical-align: top; text-align: left; }
    th { background: #f2f4f7; }
    .meta { color: #667085; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 16px 0; }
    .summary div, .signatures div { border: 1px solid #d0d5dd; padding: 10px; }
    .signatures { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 24px; }
    .signature-line { height: 54px; }
    @media print { button { display: none; } body { margin: 12mm; } }
  </style>
</head>
<body>
  <button onclick="window.print()">Print</button>
  <h1>Locked menu publication evidence</h1>
  <p class="meta">Restaurant: ${htmlText(restaurant.slug)} | Version: v${publication.version} | Locked: ${htmlText(new Date(publication.createdAt).toISOString())}</p>
  <p class="meta">Checksum: <code>${htmlText(publication.checksum)}</code></p>
  <div class="summary">
    <div><strong>Total items</strong><br>${publication.totalItems}</div>
    <div><strong>Active items</strong><br>${publication.activeItems}</div>
    <div><strong>Gate publishable</strong><br>${gateSummary.publishable === true ? "yes" : "no"}</div>
    <div><strong>Gate issues</strong><br>${asArray(gateSummary.issues).length}</div>
  </div>
  <p><strong>Locked by:</strong> ${htmlText(publication.publishedBy?.name ?? publication.publishedBy?.email ?? "Unknown")} (${htmlText(publication.publishedBy?.role ?? "-")})</p>
  <p><strong>Notes:</strong> ${htmlText(publication.notes ?? "-")}</p>
  <h2>Category snapshot</h2>
  <table>
    <thead>
      <tr>
        <th>Category</th>
        <th>Items</th>
        <th>Not sold out</th>
        <th>Sample items</th>
      </tr>
    </thead>
    <tbody>
      ${categoryRows || `<tr><td colspan="4">No active categories in snapshot.</td></tr>`}
    </tbody>
  </table>
  <section class="signatures">
    <div><strong>Owner / manager</strong><div class="signature-line"></div><span>Date:</span></div>
    <div><strong>Kitchen lead</strong><div class="signature-line"></div><span>Date:</span></div>
    <div><strong>Accounting / TVA reviewer</strong><div class="signature-line"></div><span>Date:</span></div>
  </section>
</body>
</html>`;
}

export async function buildMenuPublicationSnapshot(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  const restaurant = await db.restaurant.findUnique({
    where: { id: restaurantId },
    select: {
      id: true,
      slug: true,
      name: true,
      defaultLocale: true,
      supportedLocales: true,
      currency: true,
      timezone: true
    }
  });
  if (!restaurant) throw new DomainError("NOT_FOUND", "Restaurant not found");

  const categories = await db.category.findMany({
    where: { restaurantId, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: {
      translations: { orderBy: { locale: "asc" } },
      items: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { sku: "asc" }, { id: "asc" }],
        include: {
          translations: { orderBy: { locale: "asc" } },
          images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
          allergens: { include: { allergen: true }, orderBy: { allergen: { code: "asc" } } },
          tags: { include: { tag: true }, orderBy: { tag: { code: "asc" } } },
          taxRate: true,
          complianceReview: true,
          modifiers: {
            include: {
              modifier: {
                include: {
                  options: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }
                }
              }
            }
          }
        }
      }
    }
  });

  return {
    schemaVersion: 1,
    restaurant,
    categories: categories.map((category) => ({
      id: category.id,
      sortOrder: category.sortOrder,
      translations: category.translations.map((translation) => ({
        locale: translation.locale,
        name: translation.name,
        description: translation.description
      })),
      items: category.items.map((item) => ({
        id: item.id,
        sku: item.sku,
        basePriceCents: item.basePriceCents,
        currency: item.currency,
        taxRate: {
          id: item.taxRate.id,
          name: item.taxRate.name,
          rate: item.taxRate.rate.toString(),
          country: item.taxRate.country
        },
        sortOrder: item.sortOrder,
        isSoldOut: item.isSoldOut,
        isRecommended: item.isRecommended,
        isSignature: item.isSignature,
        isNew: item.isNew,
        isAlcohol: item.isAlcohol,
        spiceLevel: item.spiceLevel,
        suitableForKids: item.suitableForKids,
        suitableForSharing: item.suitableForSharing,
        translations: item.translations.map((translation) => ({
          locale: translation.locale,
          name: translation.name,
          description: translation.description,
          highlights: translation.highlights,
          recommendationReason: translation.recommendationReason,
          imageAlt: translation.imageAlt
        })),
        images: item.images.map((image) => ({
          url: image.url,
          alt: image.alt,
          sortOrder: image.sortOrder,
          isPrimary: image.isPrimary
        })),
        allergens: item.allergens.map(({ allergen }) => ({
          code: allergen.code,
          nameFr: allergen.nameFr,
          nameEn: allergen.nameEn,
          nameZh: allergen.nameZh,
          isEuMajor: allergen.isEuMajor
        })),
        dietaryTags: item.tags.map(({ tag }) => ({
          code: tag.code,
          nameFr: tag.nameFr,
          nameEn: tag.nameEn,
          nameZh: tag.nameZh,
          kind: tag.kind
        })),
        modifiers: item.modifiers
          .map(({ modifier }) => modifier)
          .sort((left, right) => left.name.localeCompare(right.name))
          .map((modifier) => ({
            name: modifier.name,
            type: modifier.type,
            isRequired: modifier.isRequired,
            minChoices: modifier.minChoices,
            maxChoices: modifier.maxChoices,
            options: modifier.options.map((option) => ({
              name: option.name,
              priceDeltaCents: option.priceDeltaCents,
              isActive: option.isActive,
              sortOrder: option.sortOrder
            }))
          })),
        complianceReview: item.complianceReview
          ? {
              allergenStatus: item.complianceReview.allergenStatus,
              dietaryTagStatus: item.complianceReview.dietaryTagStatus,
              tvaStatus: item.complianceReview.tvaStatus,
              reviewedAt: item.complianceReview.reviewedAt?.toISOString() ?? null
            }
          : null
      }))
    }))
  };
}

export async function listMenuPublications(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  return db.menuPublication.findMany({
    where: { restaurantId },
    orderBy: { version: "desc" },
    include: {
      publishedBy: { select: { id: true, name: true, email: true, role: true } }
    }
  });
}

export async function getCurrentMenuPublicationStatus(input: { restaurantId?: string | null; restaurantSlug?: string | null }) {
  const restaurantId = await resolveRestaurantId(input);
  const snapshot = await buildMenuPublicationSnapshot({ restaurantId });
  const currentChecksum = computeMenuPublicationChecksum(snapshot);
  const [currentPublication, latestPublication] = await Promise.all([
    db.menuPublication.findUnique({
      where: { restaurantId_checksum: { restaurantId, checksum: currentChecksum } },
      select: { id: true, version: true, checksum: true, createdAt: true }
    }),
    db.menuPublication.findFirst({
      where: { restaurantId },
      orderBy: { version: "desc" },
      select: { id: true, version: true, checksum: true, createdAt: true, snapshot: true }
    })
  ]);
  const drift = summarizeMenuPublicationDrift({
    currentSnapshot: snapshot,
    currentChecksum,
    currentPublication,
    latestPublication
  });
  return {
    currentChecksum,
    currentSnapshotLocked: Boolean(currentPublication),
    currentPublication,
    latestPublication: latestPublication
      ? {
          id: latestPublication.id,
          version: latestPublication.version,
          checksum: latestPublication.checksum,
          createdAt: latestPublication.createdAt
        }
      : null,
    drift
  };
}

export async function getMenuPublication(input: {
  restaurantId?: string | null;
  restaurantSlug?: string | null;
  publicationId: string;
}) {
  const restaurantId = await resolveRestaurantId(input);
  const publication = await db.menuPublication.findFirst({
    where: { id: input.publicationId, restaurantId },
    include: {
      publishedBy: { select: { id: true, name: true, email: true, role: true } }
    }
  });
  if (!publication) throw new DomainError("NOT_FOUND", "Menu publication not found");
  return publication;
}

export async function createMenuPublication(input: {
  restaurantId?: string | null;
  restaurantSlug?: string | null;
  publishedByUserId?: string | null;
  notes?: string | null;
}) {
  const restaurantId = await resolveRestaurantId(input);
  const gateSummary = await getMenuPublishGateSummary({ restaurantId });
  if (!gateSummary.publishable) {
    throw new DomainError("MENU_NOT_READY", "Menu cannot be locked until the publish gate passes", {
      issueCount: gateSummary.issues.filter((issue) => issue.severity === "blocker").length,
      issues: gateSummary.issues.slice(0, 20)
    });
  }

  const snapshot = await buildMenuPublicationSnapshot({ restaurantId });
  const checksum = computeMenuPublicationChecksum(snapshot);
  const duplicate = await db.menuPublication.findUnique({
    where: { restaurantId_checksum: { restaurantId, checksum } },
    select: { id: true, version: true, checksum: true, createdAt: true }
  });
  if (duplicate) {
    throw new DomainError("CONFLICT", "Current menu snapshot is already locked", {
      publicationId: duplicate.id,
      version: duplicate.version,
      checksum: duplicate.checksum,
      createdAt: duplicate.createdAt.toISOString()
    });
  }

  const latest = await db.menuPublication.findFirst({
    where: { restaurantId },
    orderBy: { version: "desc" },
    select: { version: true }
  });
  const publication = await db.menuPublication.create({
    data: {
      restaurantId,
      version: (latest?.version ?? 0) + 1,
      checksum,
      snapshot: snapshot as Prisma.InputJsonObject,
      gateSummary: gateSummary as unknown as Prisma.InputJsonObject,
      totalItems: gateSummary.totalItems,
      activeItems: gateSummary.activeItems,
      publishedByUserId: input.publishedByUserId ?? null,
      notes: input.notes?.trim() || null
    },
    include: {
      publishedBy: { select: { id: true, name: true, email: true, role: true } }
    }
  });

  await writeAuditLog({
    restaurantId,
    userId: input.publishedByUserId,
    action: "menu_publication.create",
    entityType: "MenuPublication",
    entityId: publication.id,
    metadata: {
      version: publication.version,
      checksum: publication.checksum,
      totalItems: publication.totalItems,
      activeItems: publication.activeItems
    }
  });

  return publication;
}
