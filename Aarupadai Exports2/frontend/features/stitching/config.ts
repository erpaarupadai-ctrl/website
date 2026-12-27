import { ClipboardList, FilePlus2, LayoutDashboard, PackageCheck, Warehouse, FileBarChart2, Search, Users } from "lucide-react";

export type StitchingSection = "overview" | "job-order" | "delivery" | "received" | "voucher" | "inventory" | "vendors" | "report" | "pi-enquiry";

export type StitchingSectionConfig = {
  id: StitchingSection;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
};

export const STITCHING_SECTIONS: StitchingSectionConfig[] = [
  { id: "overview", label: "Overview", description: "Orders and activity", icon: LayoutDashboard },
  { id: "pi-enquiry", label: "PI Enquiry", description: "Check PI stitching quantities", icon: Search },
  { id: "job-order", label: "Create job order", description: "Send work to a unit", icon: FilePlus2 },
  { id: "delivery", label: "Stitching Issued", description: "Record work issued", icon: ClipboardList },
  { id: "received", label: "Stitching Received", description: "Record work delivered", icon: PackageCheck },
  { id: "inventory", label: "Inventory", description: "Article and work status", icon: Warehouse },
  { id: "vendors", label: "Vendors", description: "Vendor details and order history", icon: Users },
  { id: "report", label: "Report", description: "Issued and delivered work", icon: FileBarChart2 },
];

export function stitchingSectionTitle(section: StitchingSection): string {
  if (section === "voucher") return "Piece Issued Voucher";
  return STITCHING_SECTIONS.find((item) => item.id === section)?.label ?? "Overview";
}

export function resolveStitchingSectionSrc(section: StitchingSection, jobOrder: string): string {
  if (section === "job-order") return "/aarupadai/stitching-job-order.html";
  if (section === "delivery") return "/aarupadai/stitching-job-order-issue-status.html?mode=issued";
  if (section === "pi-enquiry") return "/aarupadai/stitching-pi-enquiry.html";
  if (section === "received") {
    return jobOrder
      ? `/aarupadai/stitching-job-order-received.html?jobOrder=${encodeURIComponent(jobOrder)}`
      : "/aarupadai/stitching-job-order-issue-status.html?mode=received";
  }
  if (section === "voucher") {
    return `/aarupadai/stitching-piece-issued-voucher.html${jobOrder ? `?jobOrder=${encodeURIComponent(jobOrder)}` : ""}`;
  }
  return "about:blank";
}
