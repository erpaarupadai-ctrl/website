import type { LucideIcon } from "lucide-react";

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
  return (
    <main className="app-backdrop min-h-screen w-full text-[#173A8A]">
      <header className="flex h-[68px] items-center border-b border-[#355CA8] bg-[#173A8A] px-4 sm:px-7">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#173A8A] text-sm font-bold">AE</div>
          <div>
            <p className="text-sm font-semibold tracking-wide text-white">Aarupadai Exports</p>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#A9BFFF]">{title} department</p>
          </div>
        </div>
      </header>

      <div className="grid min-h-[calc(100vh-68px)] lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="border-b border-[#3155A0] bg-[#102A70] p-3 lg:border-b-0 lg:border-r lg:p-4">
          <nav aria-label={`${title} sections`}>
            <div className="flex items-center gap-3 rounded-xl bg-[#173A8A] px-3 py-3 text-white shadow-lg shadow-blue-950/25">
              <Icon className="h-5 w-5 shrink-0 text-[#B8C8FF]" />
              <span className="text-sm font-medium">{sectionLabel}</span>
            </div>
          </nav>
        </aside>

        <section className="min-w-0 p-2 sm:p-4">
          <iframe
            title={iframeTitle}
            src={src}
            className="block h-[calc(100dvh-104px)] min-h-[620px] w-full rounded-xl border-0 bg-white"
          />
        </section>
      </div>
    </main>
  );
}
