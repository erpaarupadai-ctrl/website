import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { DEPARTMENT_LINKS } from "@shared/routes";

export function StandaloneDepartmentPanel({
  title,
  sectionLabel,
  iframeTitle,
  src,
  icon: Icon,
}: {
  title: string;
  sectionLabel: string;
  iframeTitle: string;
  src: string;
  icon: LucideIcon;
}) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <main className="min-h-screen w-full bg-white text-[#173A8A]">
      <div className={`relative grid min-h-screen grid-cols-1 transition-[grid-template-columns] ${collapsed ? "lg:grid-cols-[68px_minmax(0,1fr)]" : "lg:grid-cols-[250px_minmax(0,1fr)]"}`}>
        <aside className="flex flex-col border-r border-[#DCE5FF] bg-white p-3">
          <div className={`mb-3 flex items-center gap-2 ${collapsed ? "h-[88px] flex-col justify-center" : "h-[68px] px-2"}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#173A8A] text-sm font-bold text-white">AE</div>
            {!collapsed && <h1 className="min-w-0 flex-1 truncate text-[13px] font-semibold tracking-normal text-[#173A8A]">Aarupadai Exports</h1>}
            <button
              type="button"
              aria-label={collapsed ? "Expand section menu" : "Shrink section menu"}
              title={collapsed ? "Expand menu" : "Shrink menu"}
              onClick={() => setCollapsed((value) => !value)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#405579] hover:bg-[#F1F5FF] hover:text-[#173A8A]"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          <nav aria-label={`${title} sections`} className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
            <div title={collapsed ? sectionLabel : undefined} aria-current="page" className={`flex min-w-[48px] items-center gap-3 rounded-lg px-3 py-3 ${collapsed ? "justify-center" : ""} bg-[#173A8A] text-white`}>
              <Icon className="h-5 w-5 shrink-0 text-[#B8C8FF]" />
              {!collapsed && <span className="min-w-0 whitespace-nowrap text-sm font-medium">{sectionLabel}</span>}
            </div>
          </nav>

          {!collapsed && <nav aria-label="Departments" className="mt-auto border-t border-[#DCE5FF] pt-3">
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B6B8A]">Departments</p>
            <div className="flex flex-col gap-0.5">
              {DEPARTMENT_LINKS.filter((item) => item.label.toLowerCase() !== title.toLowerCase()).map((item) => (
                <Link key={item.to} to={item.to} className="rounded-lg px-3 py-2 text-sm font-medium text-[#405579] transition hover:bg-[#F1F5FF] hover:text-[#173A8A]">{item.label}</Link>
              ))}
            </div>
          </nav>}
        </aside>

        <section className="min-w-0 overflow-x-hidden">
          <iframe
            title={iframeTitle}
            src={src}
            className="block h-screen min-h-screen w-full border-0 bg-white"
          />
        </section>
      </div>
    </main>
  );
}
