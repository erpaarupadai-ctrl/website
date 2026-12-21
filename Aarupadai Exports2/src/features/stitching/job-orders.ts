export const STITCHING_JOB_ORDERS_KEY = "ae_stitching_job_orders_v1";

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

export function readStitchingJobOrders(): StitchingJobOrder[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(STITCHING_JOB_ORDERS_KEY) ?? "[]");
    type StoredJobOrder = Omit<StitchingJobOrder, "thread" | "piNumber" | "bill" | "gstPercent" | "quantityUnit" | "completionDate" | "weightKg"> & {
      referenceNumber?: string;
      piNumber?: string;
      thread: StitchingJobOrder["thread"] | "stitcher_sign" | "company";
      bill?: StitchingJobOrder["bill"];
      gstPercent?: number;
      quantityUnit?: "meters" | "pieces";
      completionDate?: string;
      weightKg?: number;
    };
    return Array.isArray(value)
      ? (value as StoredJobOrder[]).map((order) => ({
          ...order,
          referredPersonName: order.referredPersonName ?? order.referenceNumber ?? "",
          piNumber: !order.piNumber || order.piNumber === "PI" ? "PI-" : order.piNumber,
          thread: order.thread === "stitcher_sign" ? "stitching_side" : order.thread === "company" ? "company_side" : order.thread,
          bill: order.bill ?? "without_gst",
          gstPercent: order.gstPercent ?? 5,
          quantityUnit: order.quantityUnit ?? "pieces",
          completionDate: order.completionDate ?? "",
          weightKg: order.weightKg ?? 0,
        }))
      : [];
  } catch {
    return [];
  }
}

export function writeStitchingJobOrder(order: StitchingJobOrder): void {
  const orders = readStitchingJobOrders().filter((saved) => saved.jobOrderNumber !== order.jobOrderNumber);
  window.localStorage.setItem(STITCHING_JOB_ORDERS_KEY, JSON.stringify([order, ...orders]));
}

export function formatJobOrderAmount(order: StitchingJobOrder): number {
  const subtotal = order.itemCount * order.ratePerPiece;
  return order.bill === "with_gst" ? subtotal * (1 + order.gstPercent / 100) : subtotal;
}
