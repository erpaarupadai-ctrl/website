export type StitchingQuantityUnit = "meters" | "pieces";
export type StitchingIssueStatus = "not_issued" | "issued";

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
  piTotalPieces?: number | null;
  consumptionValue?: number | null;
  purchaseOrderNumber: string;
  articleNumber: string;
  size: string;
  articleName: string;
  color: string;
  quantityUnit: StitchingQuantityUnit;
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
  issueStatus?: StitchingIssueStatus;
  issuedAt?: string | null;
  voucherNumber?: string | null;
};

export const STITCHING_ORDER_FIELDS: Record<keyof StitchingJobOrder, string> = {
  jobOrderNumber: "job_order_number",
  createdAt: "created_at",
  unitName: "unit_name",
  gst: "gst",
  pan: "pan",
  address: "address",
  phone: "phone",
  referredPersonName: "referred_person_name",
  piNumber: "pi_number",
  piTotalPieces: "pi_total_pieces",
  consumptionValue: "consumption_value",
  purchaseOrderNumber: "purchase_order_number",
  articleNumber: "article_number",
  articleName: "article_name",
  size: "size",
  color: "color",
  quantityUnit: "quantity_unit",
  itemCount: "item_count",
  weightKg: "weight_kg",
  ratePerPiece: "rate_per_piece",
  gstPercent: "gst_percent",
  cutting: "cutting",
  thread: "thread",
  bill: "bill",
  transportation: "transportation",
  completionDate: "completion_date",
  paymentCondition: "payment_condition",
  comments: "comments",
  issueStatus: "issue_status",
  issuedAt: "issued_at",
  voucherNumber: "voucher_number",
};

export function calculateJobOrderAmount(order: StitchingJobOrder): number {
  const subtotal = order.itemCount * order.ratePerPiece;
  return order.bill === "with_gst" ? subtotal * (1 + order.gstPercent / 100) : subtotal;
}
