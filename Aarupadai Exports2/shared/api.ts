export type ApiErrorResponse = {
  error: string;
};

export type ApiOkResponse = {
  ok: true;
};

export const API_PATHS = {
  health: "/api/health",
  articles: "/api/articles",
  cuttingSummary: "/api/cutting/summary",
  cuttingNextJobNo: "/api/cutting/next-job-no",
  cuttingJobs: "/api/cutting/jobs",
  cuttingJobFacets: "/api/cutting/jobs/facets",
  stitchingJobOrders: "/api/stitching/job-orders",
  stitchingVouchers: "/api/stitching/vouchers",
  stitchingReceived: "/api/stitching/received",
  stitchingOverview: "/api/stitching/overview",
  stitchingInventory: "/api/stitching/inventory",
  stitchingVendors: "/api/stitching/vendors",
  stitchingPiEnquiry: "/api/stitching/pi-enquiry",
  stitchingReport: "/api/stitching/report",
  stitchingCuttingHandoff: "/api/stitching/cutting-handoff",
  checkingShift: "/api/checking/shift",
  checkingShifts: "/api/checking/shifts",
  checkingSummary: "/api/checking/summary",
  checkingSuggestions: "/api/checking/suggestions",
  checkingArchive: "/api/checking/archive",
  packingDay: "/api/packing/day",
  packingDays: "/api/packing/days",
  packingSummary: "/api/packing/summary",
  packingSuggestions: "/api/packing/suggestions",
  packingArchive: "/api/packing/archive",
  departmentExports: "/api/department-exports",
  departmentExportSummaries: "/api/department-exports/summaries",
  departmentFlow: "/api/department-exports/flow",
} as const;
