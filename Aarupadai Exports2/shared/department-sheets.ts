import { z } from "zod";

export const checkingEntrySchema = z
  .object({
    pcs: z.coerce
      .number()
      .int("Pieces must be a whole number.")
      .min(1, "Pieces must be at least 1.")
      .max(10_000_000),
    po: z.string().trim().max(120).optional(),
    pi: z.string().trim().max(120).optional(),
    art: z.string().trim().min(1, "Article number is required.").max(120),
    color: z.string().trim().max(120).optional().default(""),
    ts: z.coerce.number().finite().optional(),
  })
  .transform((entry) => {
    const piValue = (entry.pi || entry.po || "").trim();
    const out: CheckingEntry = {
      pcs: entry.pcs,
      art: entry.art,
      color: entry.color,
      ts: entry.ts && entry.ts > 0 ? entry.ts : Date.now(),
    };
    if (piValue) {
      out.po = piValue;
      out.pi = piValue;
    }
    return out;
  });

export const checkingPersonSchema = z
  .object({
    name: z.string().trim().max(150).optional().default(""),
    entries: z.array(checkingEntrySchema).optional().default([]),
    quitAt: z.coerce.number().finite().positive().nullable().optional(),
    overtimeHours: z.coerce.number().finite().min(0).max(240).optional(),
    overtimePay: z.coerce.number().finite().min(0).max(1_000_000).optional(),
  })
  .transform((person) => {
    const out: CheckingPerson = {
      name: person.name,
      entries: person.entries,
    };
    if (person.quitAt) out.quitAt = person.quitAt;
    if (person.overtimeHours !== undefined) out.overtimeHours = person.overtimeHours;
    if (person.overtimePay !== undefined) out.overtimePay = person.overtimePay;
    return out;
  });

export const checkingShiftSetupSchema = z.object({
  con: z.string().trim().min(1, "Contractor name is required.").max(150),
  lead: z.string().trim().max(150).optional().default(""),
  shift: z.string().trim().max(20).optional().default("8"),
  amt: z.coerce
    .number()
    .finite("Amount per person must be a valid number.")
    .min(0, "Amount per person must be a non-negative number.")
    .max(1_000_000),
  count: z.coerce
    .number()
    .int("Number of persons must be a whole number.")
    .min(1, "Number of persons must be between 1 and 100.")
    .max(100, "Number of persons must be between 1 and 100."),
  rate: z.coerce.number().finite().min(0).max(100_000).optional().default(1),
});

export const checkingShiftSchema = z.object({
  setup: checkingShiftSetupSchema,
  people: z.array(checkingPersonSchema).max(100),
  jobOrders: z.array(z.object({
    id: z.string().trim().min(1).max(100),
    pi: z.string().trim().min(1, "PI number is required.").max(120),
    article: z.string().trim().min(1, "Article number is required.").max(120),
    color: z.string().trim().min(1, "Color is required.").max(120),
    quantity: z.coerce.number().int().min(1).max(10_000_000),
    contractor: z.string().trim().min(1).max(150),
    createdAt: z.coerce.number().finite(),
  })).max(500).optional().default([]),
});

export const packingEntrySchema = z.object({
  pi: z.string().trim().min(1, "PI number is required.").max(120),
  art: z.string().trim().min(1, "Article number is required.").max(120),
  color: z.string().trim().max(120).optional().default(""),
  n: z.coerce
    .number()
    .int("Packs must be a whole number.")
    .min(1, "Packs must be at least 1.")
    .max(10_000_000),
  price: z.coerce
    .number()
    .finite("Price per pack must be a valid number.")
    .min(0, "Price per pack cannot be negative.")
    .max(1_000_000),
  ts: z.coerce.number().finite().optional().default(() => Date.now()),
});

export const packingPersonSchema = z
  .object({
    name: z.string().trim().max(150).optional().default(""),
    entries: z.array(packingEntrySchema).optional().default([]),
    quitAt: z.coerce.number().finite().positive().nullable().optional(),
  })
  .transform((person) => {
    const out: PackingPerson = {
      name: person.name,
      entries: person.entries,
    };
    if (person.quitAt) out.quitAt = person.quitAt;
    return out;
  });

export const packingDaySchema = z.object({
  contractor: z.string().trim().max(150).optional().default(""),
  lead: z.string().trim().max(150).optional().default(""),
  people: z.array(packingPersonSchema).max(200),
  jobOrders: z.array(z.object({
    id: z.string().trim().min(1).max(100),
    pi: z.string().trim().min(1, "PI number is required.").max(120),
    article: z.string().trim().min(1, "Article number is required.").max(120),
    color: z.string().trim().min(1, "Color is required.").max(120),
    quantity: z.coerce.number().int().min(1).max(10_000_000),
    contractor: z.string().trim().min(1).max(150),
    createdAt: z.coerce.number().finite(),
  })).max(500).optional().default([]),
});

export type CheckingEntry = {
  pcs: number;
  po?: string;
  pi?: string;
  art: string;
  color: string;
  ts: number;
};

export type CheckingPerson = {
  name: string;
  entries: CheckingEntry[];
  quitAt?: number;
  overtimeHours?: number;
  overtimePay?: number;
};

export type CheckingShiftSetup = {
  con: string;
  lead: string;
  shift: string;
  amt: number;
  count: number;
  rate?: number;
};

export type CheckingShift = {
  setup: CheckingShiftSetup;
  people: CheckingPerson[];
  jobOrders?: JobOrder[];
};

export type PackingEntry = {
  pi: string;
  art: string;
  color: string;
  n: number;
  price: number;
  ts: number;
};

export type PackingPerson = {
  name: string;
  entries: PackingEntry[];
  quitAt?: number;
};

export type PackingDay = {
  contractor?: string;
  lead: string;
  people: PackingPerson[];
  jobOrders?: JobOrder[];
};

export type JobOrder = {
  id: string;
  pi: string;
  article: string;
  color: string;
  quantity: number;
  contractor: string;
  createdAt: number;
};

export type DepartmentExport = {
  id: string;
  department: "checking" | "packing";
  createdAt: string;
  payload: CheckingShift | PackingDay;
};

export type BreakdownRow = {
  key: string;
  qty: number;
  amount?: number;
};

export type CheckingSummaryDTO = {
  id: string;
  hasActiveShift: boolean;
  contractor: string;
  lead: string;
  shiftHours: string;
  payPerPerson: number;
  personCount: number;
  activePeopleCount: number;
  quitPeopleCount: number;
  entryCount: number;
  totalPieces: number;
  totalOvertimeHours: number;
  totalOvertimePay: number;
  basePayout: number;
  totalPayout: number;
  netAmount: number;
  byArticle: BreakdownRow[];
  byPi: BreakdownRow[];
};

export type PackingSummaryDTO = {
  id: string;
  hasActiveDay: boolean;
  contractor: string;
  lead: string;
  personCount: number;
  entryCount: number;
  totalPackets: number;
  totalPayout: number;
  byArticle: BreakdownRow[];
  byPi: BreakdownRow[];
};

export type DepartmentExportSummaryDTO = {
  id: string;
  department: "checking" | "packing";
  createdAt: string;
  contractor: string;
  lead: string;
  shiftHours: string;
  payPerPerson: number;
  personCount: number;
  entryCount: number;
  totalQty: number;
  totalOvertimeHours: number;
  totalOvertimePay: number;
  totalPayout: number;
};

export type DepartmentSuggestionsDTO = {
  piNos: string[];
  articleNos: string[];
  contractors: string[];
  teamLeads: string[];
};

export type ProductionFlowItemDTO = {
  piNo: string;
  articleNo: string;
  cuttingPcs: number;
  stitchingOrdered: number;
  stitchingReceived: number;
  checkedPcs: number;
  packedPackets: number;
  remainingToCheck: number;
  remainingToPack: number;
};

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeCheckingSummary(shift: CheckingShift | null, id = "current"): CheckingSummaryDTO {
  if (!shift) {
    return {
      id,
      hasActiveShift: false,
      contractor: "",
      lead: "",
      shiftHours: "8",
      payPerPerson: 0,
      personCount: 0,
      activePeopleCount: 0,
      quitPeopleCount: 0,
      entryCount: 0,
      totalPieces: 0,
      totalOvertimeHours: 0,
      totalOvertimePay: 0,
      basePayout: 0,
      totalPayout: 0,
      netAmount: 0,
      byArticle: [],
      byPi: [],
    };
  }

  let entryCount = 0;
  let totalPieces = 0;
  let totalOvertimeHours = 0;
  let totalOvertimePay = 0;
  let quitPeopleCount = 0;
  const artMap = new Map<string, number>();
  const piMap = new Map<string, number>();

  for (const person of shift.people) {
    if (person.quitAt) quitPeopleCount += 1;
    totalOvertimeHours += Number(person.overtimeHours) || 0;
    totalOvertimePay += Number(person.overtimePay) || 0;
    for (const entry of person.entries) {
      entryCount += 1;
      totalPieces += entry.pcs;
      const art = entry.art.trim();
      const pi = (entry.pi || entry.po || "").trim();
      if (art) artMap.set(art, (artMap.get(art) ?? 0) + entry.pcs);
      if (pi) piMap.set(pi, (piMap.get(pi) ?? 0) + entry.pcs);
    }
  }

  const basePayout = roundMoney(shift.setup.amt * shift.setup.count);
  const otPay = roundMoney(totalOvertimePay);
  const totalPayout = roundMoney(basePayout + otPay);
  const netAmount = roundMoney(totalPieces - totalPayout);

  return {
    id,
    hasActiveShift: true,
    contractor: shift.setup.con,
    lead: shift.setup.lead,
    shiftHours: shift.setup.shift,
    payPerPerson: roundMoney(shift.setup.amt),
    personCount: shift.setup.count,
    activePeopleCount: Math.max(0, shift.people.length - quitPeopleCount),
    quitPeopleCount,
    entryCount,
    totalPieces,
    totalOvertimeHours: roundMoney(totalOvertimeHours),
    totalOvertimePay: otPay,
    basePayout,
    totalPayout,
    netAmount,
    byArticle: [...artMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, qty]) => ({ key, qty })),
    byPi: [...piMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, qty]) => ({ key, qty })),
  };
}

export function computePackingSummary(day: PackingDay | null, id = "current"): PackingSummaryDTO {
  if (!day) {
    return {
      id,
      hasActiveDay: false,
      contractor: "",
      lead: "",
      personCount: 0,
      entryCount: 0,
      totalPackets: 0,
      totalPayout: 0,
      byArticle: [],
      byPi: [],
    };
  }

  let entryCount = 0;
  let totalPackets = 0;
  let totalPayout = 0;
  const artMap = new Map<string, { qty: number; amount: number }>();
  const piMap = new Map<string, { qty: number; amount: number }>();

  for (const person of day.people) {
    for (const entry of person.entries) {
      entryCount += 1;
      const amt = roundMoney(entry.n * (entry.price || 0));
      totalPackets += entry.n;
      totalPayout += amt;
      const art = entry.art.trim();
      const pi = entry.pi.trim();
      if (art) {
        const cur = artMap.get(art) ?? { qty: 0, amount: 0 };
        artMap.set(art, { qty: cur.qty + entry.n, amount: roundMoney(cur.amount + amt) });
      }
      if (pi) {
        const cur = piMap.get(pi) ?? { qty: 0, amount: 0 };
        piMap.set(pi, { qty: cur.qty + entry.n, amount: roundMoney(cur.amount + amt) });
      }
    }
  }

  return {
    id,
    hasActiveDay: Boolean(day.contractor?.trim() || day.lead.trim() || day.people.length > 0),
    contractor: day.contractor?.trim() ?? "",
    lead: day.lead.trim(),
    personCount: day.people.length,
    entryCount,
    totalPackets,
    totalPayout: roundMoney(totalPayout),
    byArticle: [...artMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, v]) => ({ key, qty: v.qty, amount: v.amount })),
    byPi: [...piMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, v]) => ({ key, qty: v.qty, amount: v.amount })),
  };
}
