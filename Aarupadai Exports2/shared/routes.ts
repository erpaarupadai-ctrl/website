export const ROUTES = {
  home: "/",
  cutting: {
    overview: "/cutting",
    create: "/cutting/create",
    jobs: "/cutting/jobs",
    voucher: "/cutting/voucher",
  },
  checking: "/checking",
  packing: "/packing",
  articles: "/articles",
  stitching: {
    overview: "/stitching",
    jobOrder: "/stitching/job-order",
    issued: "/stitching/issued",
    received: "/stitching/received",
    voucher: "/stitching/voucher",
  },
} as const;

export const DEPARTMENT_LINKS = [
  { label: "Cutting", to: ROUTES.cutting.overview },
  { label: "Stitching", to: ROUTES.stitching.overview },
  { label: "Checking", to: ROUTES.checking },
  { label: "Packing", to: ROUTES.packing },
  { label: "Articles", to: ROUTES.articles },
] as const;
