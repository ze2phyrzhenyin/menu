import { beforeEach, describe, expect, it, vi } from "vitest";

const repo = vi.hoisted(() => ({
  findActiveSession: vi.fn(),
  createSession: vi.fn(),
  findSessionByToken: vi.fn(),
  listOpenTableSessions: vi.fn(),
  countActiveOrdersForSession: vi.fn(),
  closeSession: vi.fn()
}));

vi.mock("@/server/repositories/table-session.repository", () => repo);

const { assertSessionCanOrder, closeTableSession, createOrRestoreTableSession, listOpenTableSessionsForAdmin } = await import(
  "@/server/services/table-session.service"
);

const session = {
  id: "session-1",
  tableId: "table-1",
  sessionToken: "session-token",
  status: "OPEN",
  expiresAt: null,
  table: { code: "T01", label: "Table 1", isActive: true },
  restaurant: { isActive: true }
};

describe("table session service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("creates an open table session when none exists", async () => {
    repo.findActiveSession.mockResolvedValue(null);
    repo.createSession.mockResolvedValue(session);
    await expect(createOrRestoreTableSession("au-gascon", "T01")).resolves.toMatchObject({
      sessionToken: "session-token",
      status: "OPEN"
    });
  });

  it("reuses an open table session", async () => {
    repo.findActiveSession.mockResolvedValue(session);
    await expect(createOrRestoreTableSession("au-gascon", "T01")).resolves.toMatchObject({ id: "session-1" });
  });

  it("rejects closed table sessions for ordering", async () => {
    repo.findSessionByToken.mockResolvedValue({ ...session, status: "CLOSED" });
    await expect(assertSessionCanOrder("session-token")).rejects.toMatchObject({ code: "TABLE_SESSION_CLOSED" });
  });

  it("maps open table sessions with active-order attention", async () => {
    repo.listOpenTableSessions.mockResolvedValue([
      {
        id: "session-1",
        status: "OPEN",
        openedAt: new Date("2026-06-02T10:00:00.000Z"),
        expiresAt: null,
        table: { id: "table-1", code: "T01", label: "Table 1", zone: "terrace" },
        orders: [
          {
            id: "order-1",
            orderCode: "ORD-1",
            status: "READY",
            submittedAt: new Date("2026-06-02T11:00:00.000Z"),
            updatedAt: new Date("2026-06-02T11:30:00.000Z")
          },
          {
            id: "order-2",
            orderCode: "ORD-2",
            status: "SERVED",
            submittedAt: new Date("2026-06-02T10:30:00.000Z"),
            updatedAt: new Date("2026-06-02T11:20:00.000Z")
          }
        ]
      }
    ]);

    await expect(listOpenTableSessionsForAdmin("restaurant-1", new Date("2026-06-02T12:05:00.000Z"))).resolves.toMatchObject([
      {
        id: "session-1",
        ageMinutes: 125,
        needsAttention: true,
        table: { code: "T01", label: "Table 1" },
        orderCount: 2,
        activeOrderCount: 1,
        latestOrder: { orderCode: "ORD-1", status: "READY" }
      }
    ]);
  });

  it("marks expired open table sessions for admin attention", async () => {
    repo.listOpenTableSessions.mockResolvedValue([
      {
        id: "session-1",
        status: "OPEN",
        openedAt: new Date("2026-06-02T11:30:00.000Z"),
        expiresAt: new Date("2026-06-02T12:00:00.000Z"),
        table: { id: "table-1", code: "T01", label: "Table 1", zone: null },
        orders: []
      }
    ]);

    await expect(listOpenTableSessionsForAdmin("restaurant-1", new Date("2026-06-02T12:01:00.000Z"))).resolves.toMatchObject([
      {
        id: "session-1",
        ageMinutes: 31,
        needsAttention: true,
        orderCount: 0,
        activeOrderCount: 0
      }
    ]);
  });

  it("rejects closing a table session while active orders remain unless explicitly allowed", async () => {
    repo.countActiveOrdersForSession.mockResolvedValue(1);
    await expect(closeTableSession("session-1", "staff-1")).rejects.toMatchObject({
      code: "CONFLICT",
      details: { activeOrderCount: 1 }
    });
    await closeTableSession("session-1", "manager-1", { allowActiveOrders: true });
    expect(repo.closeSession).toHaveBeenCalledWith("session-1", "manager-1");
  });
});
