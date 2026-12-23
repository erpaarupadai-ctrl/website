export type StitchingJobOrder = {
  jobOrderNumber: string;
  createdAt: string;
  unitName: string;
  gst: string;
  pan: string;
  address: string;
  phone: string;
  referredPersonName: string;
  piNumber: string;
  purchaseOrderNumber: string;
  articleNumber: string;
  size: string;
  articleName: string;
  color: string;
  quantityUnit: "meters" | "pieces";
  itemCount: number;
  weightKg: number;
  ratePerPiece: number;
  gstPercent: number;
  cutting: "with_cutting" | "without_cutting";
  thread: "stitching_side" | "company_side";
  bill: "with_gst" | "without_gst";
  transportation:
    | "company_both_sides"
    | "stitching_both_sides"
    | "company_sends_stitching_receives"
    | "stitching_sends_company_receives";
  completionDate: string;
  paymentCondition: string;
  comments: string;
  issueStatus?: "not_issued" | "issued";
  issuedAt?: string | null;
};

async function migrateLegacyStitchingData(): Promise<void> {
  const legacyStorage = window.localStorage;
  const readLegacy = (key: string): unknown => {
    try {
      return JSON.parse(legacyStorage.getItem(key) ?? "[]") as unknown;
    } catch {
      return [];
    }
  };
  const legacyOrders = readLegacy("ae_stitching_job_orders_v1");
  const legacyVouchers = readLegacy("ae_stitching_piece_issued_vouchers_v1");
  const legacyReceived = readLegacy("ae_stitching_job_order_deliveries_v1");
  const groups = [
    ["/api/stitching/job-orders", Array.isArray(legacyOrders) ? legacyOrders : []],
    ["/api/stitching/vouchers", Array.isArray(legacyVouchers) ? legacyVouchers : []],
    ["/api/stitching/received", Array.isArray(legacyReceived) ? legacyReceived : []],
  ] as const;
  if (groups.every(([, records]) => records.length === 0)) return;
  for (const [url, records] of groups) {
    for (const record of records) {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(record),
      });
      if (!response.ok) throw new Error("Could not migrate existing stitching records to the database.");
    }
  }
  legacyStorage.removeItem("ae_stitching_job_orders_v1");
  legacyStorage.removeItem("ae_stitching_piece_issued_vouchers_v1");
  legacyStorage.removeItem("ae_stitching_job_order_deliveries_v1");
}

export async function readStitchingJobOrders(): Promise<StitchingJobOrder[]> {
  await migrateLegacyStitchingData();
  const response = await fetch("/api/stitching/job-orders", { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load stitching job orders from the database.");
  return (await response.json()) as StitchingJobOrder[];
}

export async function writeStitchingJobOrder(order: StitchingJobOrder): Promise<void> {
  const response = await fetch("/api/stitching/job-orders", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(order),
  });
  if (!response.ok) throw new Error("Could not save stitching job order to the database.");
}

export function formatJobOrderAmount(order: StitchingJobOrder): number {
  const subtotal = order.itemCount * order.ratePerPiece;
  return order.bill === "with_gst" ? subtotal * (1 + order.gstPercent / 100) : subtotal;
}
