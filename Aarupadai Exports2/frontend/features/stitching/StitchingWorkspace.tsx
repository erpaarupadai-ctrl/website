import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { readStitchingJobOrders } from "@frontend/api/stitching.api";
import { DEPARTMENT_LINKS } from "@shared/routes";
import type { StitchingJobOrder } from "@shared/stitching";
import {
  resolveStitchingSectionSrc,
  STITCHING_SECTIONS,
  stitchingSectionTitle,
  type StitchingSection,
} from "./config";
import { StitchingOverview } from "./StitchingOverview";
import { StitchingInventory } from "./StitchingInventory";
import { StitchingReport } from "./StitchingReport";
import { StitchingVendors } from "./StitchingVendors";

export function StitchingWorkspace({
  section,
  jobOrder,
  onNavigate,
  jobOrderPrefill,
  vendorId,
}: {
  section: StitchingSection;
  jobOrder: string;
  onNavigate: (next: StitchingSection) => void;
  jobOrderPrefill?: { piNumber: string; articleNumber: string; articleName: string; color: string; quantity: number; maxQuantity: number; demo: boolean };
  vendorId?: string;
}) {
  const [orders, setOrders] = useState<StitchingJobOrder[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const routerNavigate = useNavigate();

  useEffect(() => {
    if (section !== "overview") return;
    void readStitchingJobOrders()
      .then(setOrders)
      .catch((error: unknown) => console.error(error));
  }, [section]);

  const resolvedSrc = resolveStitchingSectionSrc(section, jobOrder);
  const iframeSrc = section === "job-order" && jobOrderPrefill
    ? `${resolvedSrc}?${new URLSearchParams({ piNumber: jobOrderPrefill.piNumber, articleNumber: jobOrderPrefill.articleNumber, articleName: jobOrderPrefill.articleName, color: jobOrderPrefill.color, quantity: String(jobOrderPrefill.quantity), maxQuantity: String(jobOrderPrefill.maxQuantity), ...(jobOrderPrefill.demo ? { demo: "1" } : {}) }).toString()}`
    : resolvedSrc;

  return (
    <div className="min-h-screen bg-white">
      <div
        className={`relative grid min-h-screen grid-cols-1 transition-[grid-template-columns] ${collapsed ? "lg:grid-cols-[68px_minmax(0,1fr)]" : "lg:grid-cols-[250px_minmax(0,1fr)]"}`}
      >
        <aside className="flex flex-col border-r border-[#DCE5FF] bg-white p-3">
          <div
            className={`mb-3 flex items-center gap-2 ${
              collapsed ? "h-[88px] flex-col justify-center" : "h-[68px] px-2"
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#173A8A] text-sm font-bold text-white">
              AE
            </div>
            {!collapsed && (
              <h1 className="min-w-0 flex-1 truncate text-[13px] font-semibold tracking-normal text-[#173A8A]">
                Aarupadai Exports
              </h1>
            )}
            <button
              type="button"
              aria-label={collapsed ? "Expand section menu" : "Shrink section menu"}
              title={collapsed ? "Expand menu" : "Shrink menu"}
              onClick={() => setCollapsed((value) => !value)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#405579] hover:bg-[#F1F5FF] hover:text-[#173A8A]"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>
          <nav
            aria-label="Stitching sections"
            className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible"
          >
            {STITCHING_SECTIONS.filter((item) => item.id !== "job-order").map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    item.id === "vendors"
                      ? void routerNavigate({ to: "/stitching/vendors" })
                      : onNavigate(item.id)
                  }
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={`flex min-w-[48px] items-center gap-3 rounded-lg px-3 py-3 text-left transition lg:min-w-0 ${
                    collapsed ? "justify-center" : ""
                  } ${
                    active
                      ? "bg-[#173A8A] text-white"
                      : "text-[#173A8A] hover:bg-[#F1F5FF] hover:text-[#102A70]"
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 shrink-0 ${active ? "text-[#B8C8FF]" : "text-[#5B6B8A]"}`}
                  />
                  {!collapsed && (
                    <span className="min-w-0">
                      <span className="block whitespace-nowrap text-sm font-medium">
                        {item.label}
                      </span>
                      <span
                        className={`mt-0.5 block whitespace-nowrap text-xs ${
                          active ? "text-[#DCE5FF]" : "text-[#5B6B8A]"
                        }`}
                      >
                        {item.description}
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {!collapsed && (
            <nav
              aria-label="Departments"
              className="mt-auto border-t border-[#DCE5FF] pt-3"
            >
              <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B6B8A]">
                Departments
              </p>
              <div className="flex flex-col gap-0.5">
                {DEPARTMENT_LINKS.filter((item) => item.to !== "/stitching").map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-[#405579] transition hover:bg-[#F1F5FF] hover:text-[#173A8A]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </nav>
          )}
        </aside>

        <section className="min-w-0 overflow-x-hidden">
          {section === "inventory" ? (
            <StitchingInventory />
          ) : section === "report" ? (
            <StitchingReport />
          ) : section === "overview" ? (
            <StitchingOverview orders={orders} onOpen={onNavigate} />
          ) : section === "vendors" ? (
            <StitchingVendors vendorId={vendorId} />
          ) : (
            <div className="bg-white">
              <iframe
                key={`${section}-${jobOrder}`}
                title={`Stitching ${stitchingSectionTitle(section)}`}
                src={iframeSrc}
                className="block h-screen min-h-screen w-full border-0 bg-white"
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

