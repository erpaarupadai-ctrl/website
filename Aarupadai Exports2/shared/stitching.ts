import { z } from "zod";

export type StitchingQuantityUnit = "meters" | "pieces";
export type StitchingIssueStatus = "not_issued" | "issued";

export const stitchingJobOrderSchema = z.object({
  jobOrderNumber: z.string().trim().min(1, "Job order number is required.").max(120),
  createdAt: z.string().trim().optional(),
  unitName: z.string().trim().min(1, "Vendor name is required.").max(200),
  gst: z.string().trim().max(50).optional().default(""),
  pan: z.string().trim().max(50).optional().default(""),
  address: z.string().trim().max(500).optional().default(""),
  phone: z.string().trim().max(50).optional().default(""),
  referredPersonName: z.string().trim().max(150).optional().default(""),
  piNumber: z.string().trim().max(120).optional().default(""),
  piTotalPieces: z.coerce.number().finite().min(0).nullable().optional().default(null),
  consumptionValue: z.coerce.number().finite().min(0).nullable().optional().default(null),
  purchaseOrderNumber: z.string().trim().max(120).optional().default(""),
  articleNumber: z.string().trim().min(1, "Article number is required.").max(120),
  articleName: z.string().trim().max(200).optional().default(""),
  size: z.string().trim().max(100).optional().default(""),
  color: z.string().trim().max(100).optional().default(""),
  quantityUnit: z.enum(["meters", "pieces"]),
  itemCount: z.coerce.number().finite().positive("Quantity must be greater than zero."),
  weightKg: z.coerce.number().finite().min(0).optional().default(0),
  ratePerPiece: z.coerce.number().finite().min(0).optional().default(0),
  gstPercent: z.coerce.number().finite().min(0).max(100).optional().default(5),
  cutting: z.enum(["with_cutting", "without_cutting"]).optional().default("with_cutting"),
  thread: z.enum(["stitching_side", "company_side"]).optional().default("stitching_side"),
  bill: z.enum(["with_gst", "without_gst"]).optional().default("without_gst"),
  transportation: z
    .enum([
      "company_both_sides",
      "stitching_both_sides",
      "company_sends_stitching_receives",
      "stitching_sends_company_receives",
    ])
    .optional()
    .default("company_both_sides"),
  completionDate: z.string().trim().max(50).optional().default(""),
  paymentCondition: z.string().trim().max(300).optional().default(""),
  comments: z.string().trim().max(1000).optional().default(""),
  issueStatus: z.enum(["not_issued", "issued"]).optional().default("not_issued"),
  issuedAt: z.string().nullable().optional().default(null),
  voucherNumber: z.string().nullable().optional().default(null),
});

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

export type StitchingQuantityEntryDTO = {
  date?: string;
  quantity?: number;
  weightKg?: number;
};

export type StitchingDeliveryEntryDTO = {
  date?: string;
  dcNumber?: string;
  pieces?: number;
  weightKg?: number;
  billNumber?: string;
};

export type StitchingVoucherDTO = {
  jobOrderNumber: string;
  voucherNumber?: string;
  issuedAt?: string;
  quantity?: number;
  quantityTotal?: number;
  weightKg?: number;
  quantityEntries?: StitchingQuantityEntryDTO[];
  meterEntries?: Array<{ date?: string; meters?: number; weightKg?: number }>;
  meterTotal?: number;
  consumptionValue?: number | null;
  estimatedPieces?: number | null;
};

export type StitchingReceivedDTO = {
  jobOrderNumber: string;
  deliveries?: StitchingDeliveryEntryDTO[];
  returnedItems?: boolean;
  returnedPieces?: number;
  returnedReason?: string;
};

export type StitchingOverviewDTO = {
  totals: {
    totalOrders: number;
    waitingForIssue: number;
    issuedOrders: number;
    receivedOrders: number;
    totalOrderedPieces: number;
    totalIssuedPieces: number;
    totalDeliveredPieces: number;
  };
  waitingQueue: StitchingJobOrder[];
  recentDeliveries: Array<
    StitchingDeliveryEntryDTO & {
      jobOrderNumber: string;
      unitName: string;
      articleNumber: string;
      articleName: string;
    }
  >;
};

export type StitchingVendorSummaryDTO = {
  vendorId: string;
  name: string;
  gst: string;
  pan: string;
  address: string;
  phone: string;
  referredPersonName: string;
  orderCount: number;
  issuedCount: number;
  totalOrderedPieces: number;
  totalIssuedPieces: number;
  totalDeliveredPieces: number;
  orders: Array<{
    order: StitchingJobOrder;
    issued: number;
    delivered: number;
    status: "Delivered" | "Partially delivered" | "Issued, awaiting delivery" | "Not issued";
  }>;
};

export type StitchingPiEnquiryRowDTO = {
  jobOrderNumber: string;
  createdAt: string;
  piNumber: string;
  articleNumber: string;
  articleName: string;
  color: string;
  unitName: string;
  issueStatus: StitchingIssueStatus;
  orderedPieces: number;
  issuedPieces: number;
  deliveredPieces: number;
  piTotalPieces: number | null;
  remainingPieces: number | null;
};

export type StitchingReportRowDTO = {
  piNumber: string;
  articleNumber: string;
  color: string;
  date: string;
  quantity: number;
  targetQuantity: number;
  weight: number;
  vendorName: string;
  jobOrderNumber: string;
};

export type StitchingReportDTO = {
  issued: StitchingReportRowDTO[];
  delivered: StitchingReportRowDTO[];
  totals: {
    issuedPieces: number;
    deliveredPieces: number;
    issuedWeightKg: number;
    deliveredWeightKg: number;
  };
};
