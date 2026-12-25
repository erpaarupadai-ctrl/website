export interface CuttingDetailRow {
  id: string;
  cuttingSize: string;
  sizeTolerance: string;
  pieces: string;
}

export interface CuttingJobOrderFormData {
  jobOrderNo: string;
  piNo: string;
  orderDate: string;
  articleNo: string;
  completionDate: string;
  teamName: string;
  contactNo: string;
  address: string;
  fabricQuality: string;
  colour: string;
  fabricWidth: string;
  endCondition: string;
  rows: CuttingDetailRow[];
  pcsRate: string;
}

export interface CuttingJobOrder {
  jobOrderNo: string;
  piNo?: string | undefined;
  orderDate: string;
  articleNo: string;
  completionDate: string;
  teamName: string;
  contactNo: string;
  address: string;
  fabricQuality: string;
  colour: string;
  fabricWidth: number | null;
  endCondition: string;
  rows: Array<{
    id: string;
    cuttingSize: string;
    sizeTolerance: string;
    pieces: number;
  }>;
  pcsRate?: number | undefined;
  totalPcs: number;
  totalAmount?: number | undefined;
  voucherIssuedAt?: string | null | undefined;
  createdAt: string;
  updatedAt: string;
}

export interface RowValidationError {
  cuttingSize?: string | undefined;
  pieces?: string | undefined;
}

export interface CuttingJobOrderValidationErrors {
  piNo?: string | undefined;
  orderDate?: string | undefined;
  articleNo?: string | undefined;
  completionDate?: string | undefined;
  teamName?: string | undefined;
  contactNo?: string | undefined;
  fabricQuality?: string | undefined;
  colour?: string | undefined;
  fabricWidth?: string | undefined;
  rows?: string | undefined;
  rowErrors: Record<string, RowValidationError>;
  pcsRate?: string | undefined;
}
