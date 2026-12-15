import { z } from "zod";

export type AppRole = "owner" | "admin" | "store" | "qc" | "accounts";

export const APP_ROLES: readonly AppRole[] = ["owner", "admin", "store", "qc", "accounts"];

export type VendorType =
  | "yarn_supplier"
  | "weaver"
  | "processor"
  | "printer"
  | "stitcher"
  | "trim_supplier"
  | "packaging_supplier"
  | "other";

export type LocationType = "supplier_premises" | "processor" | "godown" | "unit";
export type ItemCategory = "yarn" | "fabric" | "polybag" | "carton" | "trim" | "other";
export type UnitType = "m" | "kg" | "pcs";
export type ToleranceScope = "global" | "vendor" | "item";

export type PoType = "fabric_yarn" | "processing" | "other";
export type PoStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "cancelled"
  | "closed";

export type BillStatus =
  | "uploaded"
  | "extracted"
  | "verified_pass"
  | "verified_fail"
  | "accepted"
  | "denied"
  | "override_requested"
  | "override_approved";

export type CheckType = "po_authorization" | "math_tally" | "tolerance" | "location_transit";
export type CheckResult = "pass" | "fail" | "warn";

export type FabricStage = "yarn" | "weaving" | "processing" | "printing" | "stitching" | "godown";
export type MovementType = "dispatch" | "receive" | "return" | "rejection" | "shortage_adjustment";
export type MovementStatus = "in_transit" | "received" | "disputed";
export type ShortageStatus = "open" | "claimed" | "settled" | "written_off";

export type QcStatus = "pending" | "in_progress" | "approved" | "rejected" | "partial";
export type PaymentStatus = "draft" | "locked" | "ready" | "released" | "cancelled";

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  phone: string | null;
  is_active: boolean;
  roles: AppRole[];
  last_login_at: string | null;
  last_activity_at: string | null;
  created_at: string;
}

export interface RoleChangeHistory {
  id: string;
  user_id: string;
  changed_by: string;
  previous_roles: AppRole[];
  new_roles: AppRole[];
  reason: string;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  user_id: string;
  user_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: {
    summary?: string;
    before?: unknown;
    after?: unknown;
    reason?: string;
    override?: boolean;
    [key: string]: unknown;
  };
  created_at: string;
}

export interface Vendor {
  id: string;
  name: string;
  type: VendorType;
  gstin: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  is_active: boolean;
}

export interface Location {
  id: string;
  name: string;
  type: LocationType;
  vendor_id: string | null;
  notes: string;
  is_active: boolean;
}

export interface FabricGrade {
  id: string;
  code: string;
  name: string;
  description: string;
  is_active: boolean;
}

export interface Item {
  id: string;
  name: string;
  category: ItemCategory;
  unit: UnitType;
  default_rate: number;
  is_active: boolean;
}

export interface ProformaInvoice {
  id: string;
  pi_number: string;
  buyer_name: string;
  order_date: string;
  delivery_date: string;
  notes: string;
  is_active: boolean;
}

export interface Article {
  id: string;
  article_number: string;
  pi_id: string;
  description: string;
  color: string;
  quantity_pcs: number;
  is_active: boolean;
}

export interface ToleranceSetting {
  id: string;
  scope: ToleranceScope;
  vendor_id: string | null;
  item_id: string | null;
  percent_tolerance: number;
  meter_tolerance: number;
  rule_mode: "either" | "both";
  active: boolean;
}

export interface PoItem {
  id: string;
  po_id: string;
  item_id: string;
  description: string;
  quality_grade_id: string | null;
  ordered_qty: number;
  unit: UnitType;
  rate: number;
  amount: number;
  tolerance_override: number | null;
}

export interface PurchaseOrder {
  id: string;
  po_number: string;
  po_type: PoType;
  vendor_id: string;
  pi_id: string;
  article_id: string | null;
  status: PoStatus;
  gst_percent: 5 | 12;
  subtotal: number;
  gst_amount: number;
  total_amount: number;
  issued_at: string | null;
  submitted_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  expected_delivery: string;
  notes: string;
  created_by: string;
  created_at: string;
  items: PoItem[];
}

export interface BillLine {
  id: string;
  bill_id: string;
  line_no: number;
  roll_number: string;
  meters: number;
  pieces: number;
  quality: string;
}

export interface BillImage {
  id: string;
  bill_id: string;
  storage_path: string;
  data_url: string;
  hash: string;
  page_no: number;
}

export interface BillCheck {
  id: string;
  bill_id: string;
  run_no: number;
  check_type: CheckType;
  result: CheckResult;
  expected: string;
  actual: string;
  message_en: string;
  message_ta: string;
  created_at: string;
}

export interface BillCorrection {
  id: string;
  bill_id: string;
  corrected_by: string;
  reason: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  created_at: string;
}

export interface ExtractedBillPayload {
  document_type: "invoice" | "delivery_challan" | "job_work_challan" | "other";
  supplier_name: string | null;
  supplier_gstin: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  po_number: string | null;
  pi_number: string | null;
  article_number: string | null;
  quality_grade: string | null;
  total_pieces_stated: number | null;
  total_meters_stated: number | null;
  rate: number | null;
  gst_percent: number | null;
  total_amount: number | null;
  handwritten_total_if_any: number | null;
  line_items: Array<{
    roll_or_piece_no: string;
    meters: number;
    pieces: number;
    quality: string;
  }>;
  confidence: Record<string, number>;
  processing_ms: number;
  blur_detected?: boolean;
}

export interface Bill {
  id: string;
  verification_code: string | null;
  status: BillStatus;
  document_type: ExtractedBillPayload["document_type"];
  vendor_id: string | null;
  supplier_name_raw: string;
  supplier_gstin_raw: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  po_id: string | null;
  po_number_raw: string | null;
  pi_number: string | null;
  article_number: string | null;
  quality_grade_id: string | null;
  lot_id: string | null;
  stated_total_meters: number | null;
  stated_total_pieces: number | null;
  handwritten_total_meters: number | null;
  rate: number | null;
  gst_percent: number;
  amount: number | null;
  ai_raw: ExtractedBillPayload;
  confidence: Record<string, number>;
  received_by: string;
  received_at: string;
  location_id: string;
  lines: BillLine[];
  images: BillImage[];
  checks: BillCheck[];
  corrections: BillCorrection[];
  override_requested_by: string | null;
  override_request_reason: string | null;
  override_approved_by: string | null;
  override_comment: string | null;
  accepted_at: string | null;
  transit_status: "pending" | "cleared";
  acceptance_status: "pending" | "accepted" | "denied" | "override_approved";
  qc_status: QcStatus;
  paid_at: string | null;
  payment_id: string | null;
}

export interface FabricLot {
  id: string;
  lot_number: string;
  pi_id: string;
  article_id: string;
  item_id: string;
  quality_grade_id: string;
  current_location_id: string;
  current_stage: FabricStage;
  status: "active" | "in_transit" | "completed" | "disputed";
  initial_meters: number;
  current_meters: number;
  updated_at: string;
}

export interface FabricMovement {
  id: string;
  lot_id: string;
  movement_type: MovementType;
  from_location_id: string;
  to_location_id: string;
  meters: number;
  pieces: number;
  grade: string;
  reference_bill_id: string | null;
  po_id: string | null;
  challan_code: string | null;
  dispatched_at: string;
  received_at: string | null;
  status: MovementStatus;
  created_by: string;
}

export interface VendorBalanceRow {
  vendor_id: string;
  vendor_name: string;
  lot_id: string;
  lot_number: string;
  grade: string;
  meters_sent: number;
  meters_received: number;
  meters_rejected: number;
  meters_pending: number;
  oldest_pending_date: string | null;
  age_days: number;
  estimated_value: number;
}

export interface ShortageRecord {
  id: string;
  vendor_id: string;
  lot_id: string;
  bill_id: string | null;
  qc_id: string | null;
  short_meters: number;
  short_percent: number;
  amount: number;
  source: "bill_tolerance" | "qc_rejection" | "transit_loss";
  status: ShortageStatus;
  debit_note_no: string | null;
  notes: string;
  created_at: string;
}

export interface QcInspection {
  id: string;
  bill_id: string;
  lot_id: string | null;
  vendor_id: string | null;
  received_meters: number;
  inspector_id: string | null;
  status: QcStatus;
  graded_meters_a: number;
  graded_meters_b: number;
  graded_meters_reject: number;
  defects: string[];
  remarks: string;
  photos: string[];
  inspected_at: string | null;
  created_at: string;
}

export interface PaymentRequest {
  id: string;
  vendor_id: string;
  status: PaymentStatus;
  total_amount: number;
  held_back_amount: number;
  net_paid_amount: number;
  pending_fabric_reviewed: boolean;
  created_by: string;
  released_by: string | null;
  released_at: string | null;
  reference_no: string;
  notes: string;
  bill_ids: string[];
}

export interface NotificationItem {
  id: string;
  user_id: string | "all_owners" | "all_admins" | "all_accounts" | "all_qc";
  type:
    | "po_approval"
    | "bill_denied"
    | "override_request"
    | "override_decision"
    | "qc_result"
    | "payment_ready"
    | "aging_alert";
  title: string;
  body: string;
  link: string;
  read_at: string | null;
  created_at: string;
}

export interface VerificationSettings {
  check_po_authorization: boolean;
  check_math_tally: boolean;
  check_tolerance: boolean;
  check_location_transit: boolean;
  confidence_threshold: number;
  min_photos_required: number;
}

export interface NumberingSettings {
  po_prefix: string;
  fy_start_month: number;
}

export interface CompanyProfile {
  legal_name: string;
  gstin: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  email: string;
  logo_data_url: string | null;
}

export interface SystemHealthMetrics {
  extraction_attempts_7d: number;
  extraction_success_7d: number;
  avg_processing_ms: number;
  failed_extractions_7d: number;
}

export const poLineItemSchema = z.object({
  item_id: z.string().min(1, "Select an item"),
  description: z.string().min(1, "Description required"),
  quality_grade_id: z.string().nullable(),
  ordered_qty: z.number().positive("Quantity must be greater than 0"),
  unit: z.enum(["m", "kg", "pcs"]),
  rate: z.number().positive("Rate must be greater than 0"),
  tolerance_override: z.number().min(0).max(50).nullable(),
});
