import { useEffect, useState } from "react";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, ClipboardCheck, History, Menu, PackageCheck, X, type LucideIcon } from "lucide-react";

export function StandaloneDepartmentPanel({
  sectionLabel,
  iframeTitle,
  src,
}: {
  title: string;
  sectionLabel: string;
  iframeTitle: string;
  src: string;
  icon: LucideIcon;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const department = src.includes("mode=packing") ? "packing" : "checking";
  const sheetPath = department === "packing" ? "/packing" : "/checking";
  const jobOrdersPath = department === "packing" ? "/packing-job-orders" : "/checking-job-orders";
  const historyPath = department === "packing" ? "/packing/history" : "/checking/history";
  const activePath = pathname.startsWith(historyPath) ? historyPath : pathname === jobOrdersPath ? jobOrdersPath : sheetPath;
  const sections = [
    { label: department === "packing" ? "Packing sheet" : "Checking sheet", to: sheetPath, icon: department === "packing" ? PackageCheck : ClipboardCheck },
    { label: department === "packing" ? "Packing history" : "Checking history", to: historyPath, icon: History },
    { label: "Job orders", to: jobOrdersPath, icon: ClipboardCheck },
  ] as const;
  const isHistory = pathname.startsWith(historyPath);
  const iframeSrc = pathname === jobOrdersPath ? `${src}&section=job-orders` : src;

  useEffect(() => {
    if (!drawerOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (window.location.hash === "#mobile-menu") window.history.back();
        else setDrawerOpen(false);
      }
    };
    const closeOnBack = () => setDrawerOpen(false);
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("popstate", closeOnBack);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("popstate", closeOnBack);
    };
  }, [drawerOpen]);

  const openDrawer = () => {
    window.history.pushState({ mobileMenu: true }, "", `${window.location.pathname}${window.location.search}#mobile-menu`);
    setDrawerOpen(true);
  };
  const closeDrawer = () => {
    if (window.location.hash === "#mobile-menu") window.history.back();
    else setDrawerOpen(false);
  };

  return (
    <main className="min-h-screen w-full bg-white text-[#173A8A]">
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-2 border-b border-[#DCE5FF] bg-white px-1.5 md:hidden">
        <button type="button" aria-label="Open menu" onClick={openDrawer} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#173A8A] hover:bg-[#F1F5FF]">
          <Menu className="h-6 w-6" />
        </button>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#173A8A] text-xs font-bold text-white">AE</div>
        <span className="truncate text-sm font-semibold text-[#173A8A]">Aarupadai Exports</span>
      </header>

      <div className={`fixed inset-0 z-40 md:hidden ${drawerOpen ? "pointer-events-auto" : "pointer-events-none"}`} aria-hidden={!drawerOpen}>
        <button type="button" tabIndex={drawerOpen ? 0 : -1} aria-label="Close menu" onClick={closeDrawer} className={`absolute inset-0 bg-[#17243B]/40 transition-opacity ${drawerOpen ? "opacity-100" : "opacity-0"}`} />
        <aside className={`absolute inset-y-0 left-0 flex w-[75%] max-w-[300px] flex-col overflow-y-auto border-r border-[#DCE5FF] bg-white p-3 shadow-xl transition-transform duration-200 ${drawerOpen ? "translate-x-0" : "-translate-x-full"}`} aria-label="Sections">
          <div className="mb-4 flex h-11 items-center justify-between px-1">
            <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#173A8A] text-xs font-bold text-white">AE</span><span className="text-sm font-semibold">Aarupadai Exports</span></div>
            <button type="button" aria-label="Close menu" onClick={closeDrawer} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[#F1F5FF]"><X className="h-5 w-5" /></button>
          </div>
          <nav className="flex flex-col gap-2" aria-label="Sections">
            {sections.map(({ label, to, icon: SectionIcon }) => {
              const active = activePath === to;
              return <Link key={to} to={to} onClick={() => setDrawerOpen(false)} aria-current={active ? "page" : undefined} className={`flex min-h-12 items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${active ? "bg-[#173A8A] text-white" : "text-[#173A8A] hover:bg-[#F1F5FF]"}`}><SectionIcon className={`h-5 w-5 shrink-0 ${active ? "text-[#B8C8FF]" : "text-[#5B6B8A]"}`} />{label}</Link>;
            })}
          </nav>
        </aside>
      </div>

      <div className={`relative grid min-h-screen grid-cols-1 transition-[grid-template-columns] ${collapsed ? "md:grid-cols-[68px_minmax(0,1fr)]" : "md:grid-cols-[250px_minmax(0,1fr)]"}`}>
        <aside className="hidden flex-col border-r border-[#DCE5FF] bg-white p-3 md:flex">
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

          <nav aria-label={`${sectionLabel} sections`} className="flex gap-2 overflow-x-auto md:flex-col md:overflow-visible">
            {sections.map(({ label, to, icon: SectionIcon }) => {
              const active = to === activePath;
              return <Link key={to} to={to} title={collapsed ? label : undefined} aria-current={active ? "page" : undefined} className={`flex min-w-[48px] items-center gap-3 rounded-lg px-3 py-3 ${collapsed ? "justify-center" : ""} ${active ? "bg-[#173A8A] text-white" : "text-[#173A8A] hover:bg-[#F1F5FF]"}`}><SectionIcon className={`h-5 w-5 shrink-0 ${active ? "text-[#B8C8FF]" : "text-[#5B6B8A]"}`} />{!collapsed && <span className="min-w-0 whitespace-nowrap text-sm font-medium">{label}</span>}</Link>;
            })}
          </nav>

        </aside>

        <section className="min-w-0 overflow-x-hidden pt-14 md:pt-0">
          {isHistory ? <Outlet /> : <iframe
            title={iframeTitle}
            src={iframeSrc}
            className="block h-[calc(100dvh_-_56px)] min-h-[calc(100dvh_-_56px)] w-full border-0 bg-white md:h-screen md:min-h-screen"
          />}
        </section>
      </div>
    </main>
  );
}
