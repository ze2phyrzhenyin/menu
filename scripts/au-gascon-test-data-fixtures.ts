import type { KitchenTicketStatus, OrderItemStatus, OrderStatus, UserRole } from "@prisma/client";

export type AuGasconTableCode = "T01" | "T02" | "T03" | "T04" | "T05" | "BAR01" | "TER01" | "TER02" | "VIP01";
export type AuGasconLocale = "fr" | "en" | "zh";

export type AuGasconOrderScenario = {
  label: string;
  tableCode: AuGasconTableCode;
  locale: AuGasconLocale;
  itemIndexes: number[];
  quantities: number[];
  transitions: OrderStatus[];
  finalItemStatus: OrderItemStatus;
  ticketStatus: KitchenTicketStatus;
  submittedAgeMinutes: number;
  acceptedAgeMinutes?: number;
  updatedAgeMinutes: number;
  note: string;
  itemNote?: string;
  reason?: string;
};

export const AU_GASCON_DEMO_TABLES: Array<{ code: AuGasconTableCode; label: string; zone: string; seats: number }> = [
  { code: "T01", label: "Table 1", zone: "Salle", seats: 2 },
  { code: "T02", label: "Table 2", zone: "Salle", seats: 4 },
  { code: "T03", label: "Table 3", zone: "Salle", seats: 2 },
  { code: "T04", label: "Table 4", zone: "Salle", seats: 6 },
  { code: "T05", label: "Table 5", zone: "Salle", seats: 4 },
  { code: "BAR01", label: "Comptoir 1", zone: "Bar", seats: 2 },
  { code: "TER01", label: "Terrasse 1", zone: "Terrasse", seats: 2 },
  { code: "TER02", label: "Terrasse 2", zone: "Terrasse", seats: 4 },
  { code: "VIP01", label: "Salon Prive", zone: "Salon", seats: 8 }
];

export const AU_GASCON_DEMO_USERS: Array<{ email: string; name: string; role: UserRole; isActive?: boolean }> = [
  { email: "au-owner@example.invalid", name: "Au Gascon Owner", role: "OWNER" },
  { email: "au-manager@example.invalid", name: "Au Gascon Manager", role: "MANAGER" },
  { email: "au-waiter@example.invalid", name: "Au Gascon Waiter", role: "WAITER" },
  { email: "au-waiter-2@example.invalid", name: "Au Gascon Terrace Waiter", role: "WAITER" },
  { email: "au-waiter-3@example.invalid", name: "Au Gascon Bar Waiter", role: "WAITER" },
  { email: "au-kitchen@example.invalid", name: "Au Gascon Kitchen", role: "KITCHEN" },
  { email: "au-kitchen-2@example.invalid", name: "Au Gascon Pastry Kitchen", role: "KITCHEN" },
  { email: "au-disabled-waiter@example.invalid", name: "Au Gascon Disabled Waiter", role: "WAITER", isActive: false },
  { email: "au-disabled-kitchen@example.invalid", name: "Au Gascon Disabled Kitchen", role: "KITCHEN", isActive: false }
];

export const AU_GASCON_ORDER_SCENARIOS: AuGasconOrderScenario[] = [
  {
    label: "A1待接单-超时",
    tableCode: "T01",
    locale: "fr",
    itemIndexes: [0, 2],
    quantities: [1, 1],
    transitions: [],
    finalItemStatus: "PENDING",
    ticketStatus: "OPEN",
    submittedAgeMinutes: 16,
    updatedAgeMinutes: 16,
    note: "Client demande une carafe d'eau. Priorite test: attente acceptation.",
    itemNote: "Servir sauce a part."
  },
  {
    label: "A2待接单-新单",
    tableCode: "T02",
    locale: "en",
    itemIndexes: [1, 3],
    quantities: [2, 1],
    transitions: [],
    finalItemStatus: "PENDING",
    ticketStatus: "OPEN",
    submittedAgeMinutes: 3,
    updatedAgeMinutes: 3,
    note: "Fresh submitted order for staff acceptance."
  },
  {
    label: "A3待接单-过敏备注",
    tableCode: "VIP01",
    locale: "zh",
    itemIndexes: [4, 5],
    quantities: [1, 1],
    transitions: [],
    finalItemStatus: "PENDING",
    ticketStatus: "OPEN",
    submittedAgeMinutes: 9,
    updatedAgeMinutes: 9,
    note: "客人要求确认坚果过敏，测试服务员接单前提示。",
    itemNote: "无坚果接触。"
  },
  {
    label: "B1已接单-待厨房",
    tableCode: "T03",
    locale: "fr",
    itemIndexes: [6, 7],
    quantities: [1, 2],
    transitions: ["ACCEPTED"],
    finalItemStatus: "ACCEPTED",
    ticketStatus: "OPEN",
    submittedAgeMinutes: 18,
    acceptedAgeMinutes: 12,
    updatedAgeMinutes: 12,
    note: "Commande acceptee, la cuisine n'a pas encore demarre."
  },
  {
    label: "B2已接单-刚确认",
    tableCode: "TER01",
    locale: "en",
    itemIndexes: [8, 9],
    quantities: [1, 1],
    transitions: ["ACCEPTED"],
    finalItemStatus: "ACCEPTED",
    ticketStatus: "OPEN",
    submittedAgeMinutes: 6,
    acceptedAgeMinutes: 2,
    updatedAgeMinutes: 2,
    note: "Recently accepted order for normal queue state."
  },
  {
    label: "B3已接单-大桌",
    tableCode: "VIP01",
    locale: "zh",
    itemIndexes: [10, 11],
    quantities: [3, 2],
    transitions: ["ACCEPTED"],
    finalItemStatus: "ACCEPTED",
    ticketStatus: "OPEN",
    submittedAgeMinutes: 22,
    acceptedAgeMinutes: 14,
    updatedAgeMinutes: 14,
    note: "大桌已确认，测试厨房未开始提醒。"
  },
  {
    label: "C1制作中-超时",
    tableCode: "TER02",
    locale: "zh",
    itemIndexes: [12, 13],
    quantities: [1, 2],
    transitions: ["ACCEPTED", "PREPARING"],
    finalItemStatus: "PREPARING",
    ticketStatus: "IN_PROGRESS",
    submittedAgeMinutes: 39,
    acceptedAgeMinutes: 35,
    updatedAgeMinutes: 30,
    note: "露台客人，测试厨房制作超时提醒。",
    itemNote: "甜点稍后出。"
  },
  {
    label: "C2制作中-正常",
    tableCode: "T04",
    locale: "fr",
    itemIndexes: [14, 15],
    quantities: [1, 1],
    transitions: ["ACCEPTED", "PREPARING"],
    finalItemStatus: "PREPARING",
    ticketStatus: "IN_PROGRESS",
    submittedAgeMinutes: 17,
    acceptedAgeMinutes: 10,
    updatedAgeMinutes: 7,
    note: "Preparation normale, pas encore prete."
  },
  {
    label: "C3制作中-饮品配餐",
    tableCode: "BAR01",
    locale: "en",
    itemIndexes: [16, 17],
    quantities: [2, 2],
    transitions: ["ACCEPTED", "PREPARING"],
    finalItemStatus: "PREPARING",
    ticketStatus: "IN_PROGRESS",
    submittedAgeMinutes: 21,
    acceptedAgeMinutes: 17,
    updatedAgeMinutes: 13,
    note: "Bar and kitchen mixed order in preparation."
  },
  {
    label: "D1待上菜-超时",
    tableCode: "T01",
    locale: "fr",
    itemIndexes: [18, 19],
    quantities: [1, 1],
    transitions: ["ACCEPTED", "PREPARING", "READY"],
    finalItemStatus: "READY",
    ticketStatus: "READY",
    submittedAgeMinutes: 31,
    acceptedAgeMinutes: 27,
    updatedAgeMinutes: 18,
    note: "Commande prete, test service salle."
  },
  {
    label: "D2待上菜-新出餐",
    tableCode: "T02",
    locale: "en",
    itemIndexes: [20, 21],
    quantities: [1, 1],
    transitions: ["ACCEPTED", "PREPARING", "READY"],
    finalItemStatus: "READY",
    ticketStatus: "READY",
    submittedAgeMinutes: 24,
    acceptedAgeMinutes: 20,
    updatedAgeMinutes: 4,
    note: "Fresh ready order for runner pickup."
  },
  {
    label: "D3待上菜-露台",
    tableCode: "TER01",
    locale: "zh",
    itemIndexes: [22, 23],
    quantities: [1, 3],
    transitions: ["ACCEPTED", "PREPARING", "READY"],
    finalItemStatus: "READY",
    ticketStatus: "READY",
    submittedAgeMinutes: 29,
    acceptedAgeMinutes: 24,
    updatedAgeMinutes: 11,
    note: "露台已出餐，测试服务员送餐。"
  },
  {
    label: "E1已上菜-历史",
    tableCode: "T05",
    locale: "en",
    itemIndexes: [2, 8],
    quantities: [1, 1],
    transitions: ["ACCEPTED", "PREPARING", "READY", "SERVED"],
    finalItemStatus: "SERVED",
    ticketStatus: "CLOSED",
    submittedAgeMinutes: 68,
    acceptedAgeMinutes: 62,
    updatedAgeMinutes: 8,
    note: "Served test order for history and totals."
  },
  {
    label: "E2已上菜-中文",
    tableCode: "TER02",
    locale: "zh",
    itemIndexes: [9, 14],
    quantities: [2, 1],
    transitions: ["ACCEPTED", "PREPARING", "READY", "SERVED"],
    finalItemStatus: "SERVED",
    ticketStatus: "CLOSED",
    submittedAgeMinutes: 94,
    acceptedAgeMinutes: 88,
    updatedAgeMinutes: 22,
    note: "已上菜历史单，用于店长订单列表。"
  },
  {
    label: "F1已拒绝-缺货",
    tableCode: "T03",
    locale: "fr",
    itemIndexes: [5, 12],
    quantities: [1, 1],
    transitions: ["REJECTED"],
    finalItemStatus: "CANCELLED",
    ticketStatus: "CANCELLED",
    submittedAgeMinutes: 51,
    updatedAgeMinutes: 48,
    note: "Commande refusee pour rupture test.",
    reason: "Article indisponible apres verification cuisine."
  },
  {
    label: "F2已拒绝-过敏风险",
    tableCode: "T04",
    locale: "zh",
    itemIndexes: [6, 13],
    quantities: [1, 1],
    transitions: ["REJECTED"],
    finalItemStatus: "CANCELLED",
    ticketStatus: "CANCELLED",
    submittedAgeMinutes: 73,
    updatedAgeMinutes: 70,
    note: "因过敏风险拒绝，测试客人状态原因。",
    reason: "厨房无法保证该过敏原隔离。"
  },
  {
    label: "G1已取消-客人离开",
    tableCode: "BAR01",
    locale: "en",
    itemIndexes: [7, 16],
    quantities: [1, 2],
    transitions: ["ACCEPTED", "CANCELLED"],
    finalItemStatus: "CANCELLED",
    ticketStatus: "CANCELLED",
    submittedAgeMinutes: 46,
    acceptedAgeMinutes: 40,
    updatedAgeMinutes: 35,
    note: "Cancelled after acceptance for manager history.",
    reason: "Guest left before kitchen started."
  },
  {
    label: "G2已取消-厨房制作中取消",
    tableCode: "VIP01",
    locale: "fr",
    itemIndexes: [11, 18],
    quantities: [2, 1],
    transitions: ["ACCEPTED", "PREPARING", "CANCELLED"],
    finalItemStatus: "CANCELLED",
    ticketStatus: "CANCELLED",
    submittedAgeMinutes: 64,
    acceptedAgeMinutes: 58,
    updatedAgeMinutes: 41,
    note: "Annulation pendant preparation, scenario responsable.",
    reason: "Table a reduit la commande apres accord du manager."
  }
];

export const REQUIRED_DEMO_ORDER_STATUSES: OrderStatus[] = ["SUBMITTED", "ACCEPTED", "PREPARING", "READY", "SERVED", "REJECTED", "CANCELLED"];
export const REQUIRED_DEMO_ITEM_STATUSES: OrderItemStatus[] = ["PENDING", "ACCEPTED", "PREPARING", "READY", "SERVED", "CANCELLED"];
export const REQUIRED_DEMO_TICKET_STATUSES: KitchenTicketStatus[] = ["OPEN", "IN_PROGRESS", "READY", "CLOSED", "CANCELLED"];
