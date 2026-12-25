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
  checkingShift: "/api/checking/shift",
  checkingShifts: "/api/checking/shifts",
  packingDay: "/api/packing/day",
  packingDays: "/api/packing/days",
  departmentExports: "/api/department-exports",
} as const;
