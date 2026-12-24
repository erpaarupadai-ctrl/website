import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { PanelLeftClose, PanelLeftOpen, type LucideIcon } from "lucide-react";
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
    <main className="app-backdrop min-h-screen w-full text-[#173A8A]">
      <header className="flex h-[68px] items-center justify-between gap-4 border-b border-[#DCE5FF] bg-white px-4 sm:px-7">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#173A8A] text-sm font-bold text-white">AE</div>
          <div>
            <p className="text-sm font-semibold tracking-wide text-[#173A8A]">Aarupadai Exports</p>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#5B6B8A]">{title} department</p>
          </div>
        </div>
        <nav aria-label="Departments" className="hidden items-center gap-1 sm:flex">
          {DEPARTMENT_LINKS.map((item) => {
            const active = item.label.toLowerCase() === title.toLowerCase();
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-[#173A8A] text-white"
                    : "text-[#5B6B8A] hover:bg-[#F1F5FF] hover:text-[#173A8A]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="grid min-h-[calc(100vh-68px)] transition-[grid-template-columns]" style={{ gridTemplateColumns: `${collapsed ? 68 : 230}px minmax(0, 1fr)` }}>
        <aside className="border-r border-[#DCE5FF] bg-white p-3">
          <button type="button" aria-label={collapsed ? "Expand section menu" : "Shrink section menu"} title={collapsed ? "Expand menu" : "Shrink menu"} onClick={() => setCollapsed((value) => !value)} className="mb-3 flex h-10 w-full items-center justify-center rounded-lg text-[#173A8A] hover:bg-[#F1F5FF]">
            {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>
          <nav aria-label={`${title} sections`}>
            <div title={collapsed ? sectionLabel : undefined} className={`flex items-center gap-3 rounded-lg px-3 py-3 text-[#173A8A] ${collapsed ? "justify-center" : ""}`}>
              <Icon className="h-5 w-5 shrink-0 text-[#173A8A]" />
              {!collapsed && <span className="text-sm font-medium">{sectionLabel}</span>}
            </div>
          </nav>
        </aside>

        <section className="min-w-0 p-0">
          <iframe
            title={iframeTitle}
            src={src}
            className="block h-[calc(100dvh-68px)] min-h-[620px] w-full border-0 bg-white"
          />
        </section>
      </div>
    </main>
  );
}
