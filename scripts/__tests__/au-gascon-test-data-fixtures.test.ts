import { describe, expect, it } from "vitest";
import {
  AU_GASCON_DEMO_TABLES,
  AU_GASCON_DEMO_USERS,
  AU_GASCON_ORDER_SCENARIOS,
  REQUIRED_DEMO_ITEM_STATUSES,
  REQUIRED_DEMO_ORDER_STATUSES,
  REQUIRED_DEMO_TICKET_STATUSES
} from "../au-gascon-test-data-fixtures";

describe("Au Gascon demo test data fixtures", () => {
  it("contains at least triple the original five order scenarios", () => {
    expect(AU_GASCON_ORDER_SCENARIOS.length).toBeGreaterThanOrEqual(15);
  });

  it("covers every demo-visible order, item, and kitchen ticket stage", () => {
    const finalOrderStatuses = new Set(AU_GASCON_ORDER_SCENARIOS.map((scenario) => scenario.transitions.at(-1) ?? "SUBMITTED"));
    const itemStatuses = new Set(AU_GASCON_ORDER_SCENARIOS.map((scenario) => scenario.finalItemStatus));
    const ticketStatuses = new Set(AU_GASCON_ORDER_SCENARIOS.map((scenario) => scenario.ticketStatus));

    expect([...finalOrderStatuses].sort()).toEqual([...REQUIRED_DEMO_ORDER_STATUSES].sort());
    expect([...itemStatuses].sort()).toEqual([...REQUIRED_DEMO_ITEM_STATUSES].sort());
    expect([...ticketStatuses].sort()).toEqual([...REQUIRED_DEMO_TICKET_STATUSES].sort());
  });

  it("covers all demo locales, table zones, and operational roles", () => {
    expect(new Set(AU_GASCON_ORDER_SCENARIOS.map((scenario) => scenario.locale))).toEqual(new Set(["fr", "en", "zh"]));
    expect(AU_GASCON_DEMO_TABLES.length).toBeGreaterThanOrEqual(9);
    expect(new Set(AU_GASCON_DEMO_TABLES.map((table) => table.zone))).toEqual(new Set(["Salle", "Bar", "Terrasse", "Salon"]));
    expect(new Set(AU_GASCON_DEMO_USERS.map((user) => user.role))).toEqual(new Set(["OWNER", "MANAGER", "WAITER", "KITCHEN"]));
    expect(AU_GASCON_DEMO_USERS.some((user) => user.isActive === false)).toBe(true);
  });

  it("keeps rejected and cancelled scenarios auditable with explicit reasons", () => {
    for (const scenario of AU_GASCON_ORDER_SCENARIOS) {
      const finalStatus = scenario.transitions.at(-1) ?? "SUBMITTED";
      if (finalStatus === "REJECTED" || finalStatus === "CANCELLED") {
        expect(scenario.reason?.length).toBeGreaterThan(10);
      }
    }
  });
});
