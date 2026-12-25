import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertCircle, ArrowLeft, CalendarDays, Check, CheckCircle2, ClipboardList, Clock3, PackageCheck, Package, Scissors, Search, Truck } from "lucide-react";
import type { ArticleData, ArticleRow } from "@shared/articles";
import type { StitchingJobOrder } from "@shared/stitching";
import { fetchArticleData } from "@frontend/api/articles.api";
import { readStitchingInventoryRecords, type StitchingVoucher, type StitchingReceivedRecord } from "@frontend/api/stitching.api";
import { Card, CardContent } from "@frontend/components/ui/card";

type InventoryData = {
  articleData: ArticleData;
  orders: StitchingJobOrder[];
  vouchers: StitchingVoucher[];
  received: StitchingReceivedRecord[];
};

function useInventoryData() {
  const [data, setData] = useState<InventoryData>({ articleData: { articles: [], requirements: [], stock: [] }, orders: [], vouchers: [], received: [] });
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState("Loading article catalog and stitching records...");
  useEffect(() => {
    let active = true;
    Promise.all([fetchArticleData(), readStitchingInventoryRecords()])
      .then(([articleData, records]) => {
        if (!active) return;
        setData({ articleData, ...records });
        setSource("Live article, issued, and delivered data from the database.");
      })
      .catch((error: unknown) => {
        if (!active) return;
        setSource(error instanceof Error ? `Could not load inventory data: ${error.message}` : "Could not load inventory data from the database.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return { ...data, loading, source };
}

function quantity(value: number | undefined): string {
  return (Number(value) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function displayDate(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function StitchingInventory() {
  const { articleData, orders, vouchers, received, loading, source } = useInventoryData();
  const [query, setQuery] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const articles = useMemo(() => {
    const articleNumbers = new Map<string, { articleNumber: string; articleName: string; category: string; fabricType: string }>();
    for (const row of articleData.articles) {
      const articleNumber = String(row["article_no"] ?? "").trim();
      if (!articleNumber) continue;
      articleNumbers.set(articleNumber.toLowerCase(), {
        articleNumber,
        articleName: String(row["article_name"] ?? ""),
        category: String(row["category"] ?? ""),
        fabricType: String(row["fabric_type"] ?? ""),
      });
    }
    for (const order of orders) {
      const articleNumber = order.articleNumber.trim();
      if (!articleNumber || articleNumbers.has(articleNumber.toLowerCase())) continue;
      articleNumbers.set(articleNumber.toLowerCase(), {
        articleNumber,
        articleName: order.articleName || "",
        category: "",
        fabricType: "",
      });
    }
    return [...articleNumbers.values()]
      .map((article) => {
        const articleOrders = orders.filter((order) => order.articleNumber.toLowerCase() === article.articleNumber.toLowerCase());
        const stockRows = articleData.stock.filter((row) => String(row["article_no"] ?? "").toLowerCase() === article.articleNumber.toLowerCase());
        const colors = [...new Set([
          ...articleOrders.map((order) => order.color),
          ...stockRows.map((row) => String(row["colour"] ?? "")),
        ].filter(Boolean))].join(", ") || "—";
        const sizes = [...new Set([
          ...articleOrders.map((order) => order.size),
          ...stockRows.map((row) => String(row["size"] ?? "")),
        ].filter(Boolean))].join(", ") || "—";
        const orderNumbers = new Set(articleOrders.map((order) => order.jobOrderNumber));
        const issuedPieces = vouchers.filter((voucher) => orderNumbers.has(voucher.jobOrderNumber)).reduce((total, voucher) => total + (Number(voucher.quantityTotal) || (voucher.quantityEntries ?? []).reduce((sum, entry) => sum + (Number(entry.quantity) || 0), 0)), 0);
        const deliveredPieces = received.filter((record) => orderNumbers.has(record.jobOrderNumber)).reduce((total, record) => total + (record.deliveries ?? []).reduce((sum, entry) => sum + (Number(entry.pieces) || 0), 0), 0);
        return {
          ...article,
          articleName: article.articleName || articleOrders.find((order) => order.articleName)?.articleName || "—",
          colors,
          sizes,
          jobOrderCount: articleOrders.length,
          pieces: articleOrders.reduce((total, order) => total + (Number(order.itemCount) || 0), 0),
          issuedPieces,
          deliveredPieces,
        };
      })
      .filter((article) => article.articleNumber.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => a.articleNumber.localeCompare(b.articleNumber, undefined, { numeric: true }));
  }, [articleData, orders, vouchers, received, query]);
  const suggestions = query.trim() ? articles.slice(0, 8) : [];

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6 p-5 sm:p-8">
      <Card className="border-[#DCE5FF] bg-white">
        <CardContent className="space-y-4">
          <label htmlFor="inventory_article_search" className="block text-sm font-medium text-[#173A8A]">
            Search by article number
          </label>
          <div className="relative max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B6B8A]" />
            <input
              id="inventory_article_search"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setSuggestionsOpen(true); }}
              onFocus={() => setSuggestionsOpen(Boolean(query.trim()))}
              onBlur={() => window.setTimeout(() => setSuggestionsOpen(false), 120)}
              autoComplete="off"
              role="combobox"
              aria-expanded={suggestionsOpen && suggestions.length > 0}
              aria-controls="inventory_article_suggestions"
              placeholder="Type an article number"
              className="w-full rounded-lg border border-[#DCE5FF] bg-white py-2.5 pl-10 pr-3 text-sm text-[#173A8A] outline-none focus:ring-2 focus:ring-[#AFC3FF]"
            />
            {suggestionsOpen && suggestions.length > 0 && (
              <div id="inventory_article_suggestions" role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-auto rounded-lg border border-[#DCE5FF] bg-white py-1 shadow-lg">
                {suggestions.map((article) => (
                  <button
                    key={article.articleNumber}
                    type="button"
                    role="option"
                    aria-selected={false}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => { setQuery(article.articleNumber); setSuggestionsOpen(false); }}
                    className="block w-full px-3 py-2 text-left text-sm text-[#173A8A] hover:bg-[#F1F5FF]"
                  >
                    <span className="font-semibold">{article.articleNumber}</span>
                    {article.articleName !== "—" && <span className="ml-2 text-[#5B6B8A]">{article.articleName}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="text-sm text-[#8A5700]">
              {source || "Loading article catalog and stitching records…"}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-[#DCE5FF] bg-white">
        <CardContent className="p-0">
          <div className="border-b border-[#DCE5FF] px-5 py-4">
            <h3 className="font-medium text-[#173A8A]">Article results</h3>
            <p className="mt-1 text-xs text-[#5B6B8A]">{articles.length} available article{articles.length === 1 ? "" : "s"}. Select one to view its details and job orders.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-[#173A8A] text-xs text-white">
                <tr>
                  <th className="px-5 py-3 font-medium">Article number</th>
                  <th className="px-4 py-3 font-medium">Article</th>
                  <th className="px-4 py-3 font-medium">Color</th>
                  <th className="px-4 py-3 font-medium">Size</th>
                  <th className="px-4 py-3 text-right font-medium">Job orders</th>
                  <th className="px-5 py-3 text-right font-medium">Pieces ordered</th>
                  <th className="px-4 py-3 text-right font-medium">Issued</th>
                  <th className="px-5 py-3 text-right font-medium">Delivered</th>
                </tr>
              </thead>
              <tbody>
                {articles.map((article) => {
                  const href = `/stitching/inventory/${encodeURIComponent(article.articleNumber)}`;
                  const linkClass = "block text-inherit no-underline hover:underline";
                  return (
                    <tr key={article.articleNumber} className="border-b border-[#E8EDFA] hover:bg-[#F5F7FF]">
                      <td className="px-5 py-3 font-semibold text-[#173A8A]"><a href={href} className={linkClass}>{article.articleNumber}</a></td>
                      <td className="px-4 py-3 text-[#405579]"><a href={href} className={linkClass}>{article.articleName}</a></td>
                      <td className="px-4 py-3 text-[#405579]"><a href={href} className={linkClass}>{article.colors}</a></td>
                      <td className="px-4 py-3 text-[#405579]"><a href={href} className={linkClass}>{article.sizes}</a></td>
                      <td className="px-4 py-3 text-right text-[#405579]"><a href={href} className={linkClass}>{article.jobOrderCount}</a></td>
                      <td className="px-5 py-3 text-right text-[#405579]"><a href={href} className={linkClass}>{quantity(article.pieces)}</a></td>
                      <td className="px-4 py-3 text-right text-[#405579]"><a href={href} className={linkClass}>{quantity(article.issuedPieces)}</a></td>
                      <td className="px-5 py-3 text-right text-[#405579]"><a href={href} className={linkClass}>{quantity(article.deliveredPieces)}</a></td>
                    </tr>
                  );
                })}
                {!loading && articles.length === 0 && (
                  <tr><td colSpan={8} className="px-5 py-8 text-center text-sm text-[#5B6B8A]">No matching articles found.</td></tr>
                )}
                {loading && (
                  <tr><td colSpan={8} className="px-5 py-8 text-center text-sm text-[#5B6B8A]">Loading inventory…</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function StitchingInventoryDetail({ articleNumber, jobOrder = "" }: { articleNumber: string; jobOrder?: string }) {
  const { articleData, orders, vouchers, received, loading } = useInventoryData();
  const articleRecord = articleData.articles.find((row) => String(row["article_no"] ?? "").toLowerCase() === articleNumber.toLowerCase());
  const stockRows = articleData.stock.filter((row) => String(row["article_no"] ?? "").toLowerCase() === articleNumber.toLowerCase());
  const articleOrders = useMemo(
    () => orders.filter((order) => order.articleNumber.toLowerCase() === articleNumber.toLowerCase()),
    [articleNumber, orders],
  );
  const [selectedNumber, setSelectedNumber] = useState(jobOrder || articleOrders[0]?.jobOrderNumber || "");
  const [orderQuery, setOrderQuery] = useState("");
  useEffect(() => {
    if (jobOrder && articleOrders.some((order) => order.jobOrderNumber === jobOrder)) {
      if (selectedNumber !== jobOrder) setSelectedNumber(jobOrder);
    } else if (articleOrders.length && !articleOrders.some((order) => order.jobOrderNumber === selectedNumber)) {
      setSelectedNumber(articleOrders[0].jobOrderNumber);
    }
  }, [articleOrders, jobOrder, selectedNumber]);

  const displayedOrders = jobOrder
    ? articleOrders.filter((order) => order.jobOrderNumber === jobOrder)
    : articleOrders;
  const selectedOrder = displayedOrders.find((order) => order.jobOrderNumber === selectedNumber);
  const voucher = vouchers.find((item) => item.jobOrderNumber === selectedNumber);
  const receivedRecord = received.find((item) => item.jobOrderNumber === selectedNumber);
  const issueEntries = voucher?.quantityEntries ?? [];
  const deliveries = receivedRecord?.deliveries ?? [];
  const issuedPieces = voucher?.quantityTotal ?? issueEntries.reduce((sum, entry) => sum + (Number(entry.quantity) || 0), 0);
  const receivedPieces = deliveries.reduce((sum, entry) => sum + (Number(entry.pieces) || 0), 0);
  const receivedWeight = deliveries.reduce((sum, entry) => sum + (Number(entry.weightKg) || 0), 0);
  const articleName = String(articleRecord?.["article_name"] ?? articleOrders.find((order) => order.articleName)?.articleName ?? "—");
  const colors = [...new Set([...articleOrders.map((order) => order.color), ...stockRows.map((row) => String(row["colour"] ?? ""))].filter(Boolean))].join(", ") || "—";
  const sizes = [...new Set([...articleOrders.map((order) => order.size), ...stockRows.map((row) => String(row["size"] ?? ""))].filter(Boolean))].join(", ") || "—";
  const orderedPieces = Number(selectedOrder?.itemCount) || 0;
  const pendingPieces = Math.max(0, issuedPieces - receivedPieces);
  const percentReceived = orderedPieces > 0 ? Math.min(100, Math.round((receivedPieces / orderedPieces) * 100)) : 0;
  const completion = completionTiming(selectedOrder?.completionDate);
  const status = jobOrderStatus({ ordered: orderedPieces, issued: issuedPieces, received: receivedPieces, overdue: completion?.overdue ?? false });
  const filteredOrders = displayedOrders.filter((order) => {
    const search = orderQuery.trim().toLowerCase();
    return !search || [order.jobOrderNumber, order.unitName, order.piNumber, order.color].some((value) => value.toLowerCase().includes(search));
  });
  const progressForJourney = orderedPieces > 0 ? Math.min(100, (receivedPieces / orderedPieces) * 100) : 0;
  const issueComplete = orderedPieces > 0 && issuedPieces >= orderedPieces;
  const receivedComplete = orderedPieces > 0 && receivedPieces >= orderedPieces;
  const journeyStages = [
    { label: "Job Order", icon: ClipboardList, state: selectedOrder ? "done" as const : "current" as const, date: selectedOrder ? displayDate(selectedOrder.createdAt) : "Not created", amount: selectedOrder ? `${quantity(orderedPieces)} pcs` : "—" },
    { label: "Material Issued", icon: Package, state: issueComplete ? "done" as const : "current" as const, date: voucher?.issuedAt ? displayDate(voucher.issuedAt) : "Awaiting issue", amount: `${quantity(issuedPieces)} pcs` },
    { label: "Stitching", icon: Scissors, state: receivedPieces > 0 ? "done" as const : issueComplete ? "current" as const : "upcoming" as const, date: receivedPieces > 0 ? "Production underway" : issueComplete ? "In progress" : "Waiting", amount: `${quantity(Math.max(0, issuedPieces - receivedPieces))} pcs in work` },
    { label: "Received", icon: Truck, state: receivedComplete ? "done" as const : receivedPieces > 0 ? "current" as const : "upcoming" as const, date: deliveries.length ? displayDate(deliveries[deliveries.length - 1].date) : "No delivery yet", amount: `${quantity(receivedPieces)} pcs` },
    { label: "Completed", icon: CheckCircle2, state: receivedComplete ? "done" as const : "upcoming" as const, date: receivedComplete ? "All pieces received" : "Pending receipt", amount: receivedComplete ? `${quantity(receivedPieces)} pcs` : `${quantity(Math.max(0, orderedPieces - receivedPieces))} pcs to go` },
  ];

  return (
    <main className="tracker-page">
      {loading ? <div className="tracker-empty">Loading article details…</div> : articleOrders.length === 0 && !articleRecord ? <div className="tracker-empty">No job orders were found for this article.</div> : <>
        <header className="tracker-hero">
          <div className="tracker-hero-copy">
            <Link to="/stitching/inventory" className="tracker-back"><ArrowLeft /> Back to Inventory</Link>
            <div className="tracker-title-line"><h1>{articleName}</h1><b>#{articleNumber}</b><span>{selectedOrder?.piNumber || "No PI"}</span></div>
            <div className="tracker-chips">
              {String(articleRecord?.["fabric_type"] ?? "") && <InfoChip dark>{String(articleRecord?.["fabric_type"])}</InfoChip>}
              {(selectedOrder?.size || sizes) !== "—" && <InfoChip dark>{selectedOrder?.size || sizes}</InfoChip>}
              {(selectedOrder?.color || colors) !== "—" && <InfoChip dark>{selectedOrder?.color || colors}</InfoChip>}
              {selectedOrder && <InfoChip dark>{selectedOrder.cutting === "with_cutting" ? "With cutting" : "Without cutting"}</InfoChip>}
            </div>
          </div>
          <div className="tracker-hero-progress"><StatusBadge status={status} />{completion && <span className="tracker-countdown"><CalendarDays />{completion.label}</span>}<ProgressRing percent={percentReceived} /><p>{quantity(receivedPieces)} of {quantity(orderedPieces)} received</p></div>
        </header>

        <div className="tracker-middle">
          <section aria-label="Production journey" className="tracker-journey tracker-panel">
            <div className="tracker-section-title"><div><span>At a glance</span><h2>Production journey</h2></div><b>{status}</b></div>
            <JourneyTracker stages={journeyStages} progress={progressForJourney} />
          </section>
          <section aria-label="Production quantities" className="tracker-tiles">
            <TrackerTile label="Ordered" value={orderedPieces} suffix="pcs" icon={ClipboardList} tone="indigo" />
            <TrackerTile label="Issued" value={issuedPieces} suffix="pcs" note={`${quantity(voucher?.weightKg)} kg`} icon={Package} tone="amber" />
            <TrackerTile label="Received" value={receivedPieces} suffix="pcs" icon={Truck} tone="teal" />
            <TrackerTile label="Pending" value={pendingPieces} suffix="pcs" note="Still to arrive" icon={Clock3} tone="coral" featured />
          </section>
        </div>

        <div className="tracker-work">
          <div className="tracker-work-left">
            <section className="tracker-jobs tracker-panel">
              <div className="tracker-work-title"><div><span>Production tickets</span><h2>Job orders</h2></div>{articleOrders.length > 0 && <label className="tracker-search"><Search /><input value={orderQuery} onChange={(event) => setOrderQuery(event.target.value)} placeholder="Search job orders" /></label>}</div>
              <JobOrderTable orders={filteredOrders} selectedNumber={selectedNumber} onSelect={setSelectedNumber} vouchers={vouchers} received={received} />
            </section>
          </div>
          <ComparisonCard title="Material issued" jobOrder={selectedNumber} tone="amber" metrics={[
            { label: "Pieces", value: `${quantity(issuedPieces)} pcs` }, { label: "Weight", value: `${quantity(voucher?.weightKg)} kg` }, { label: "Entries", value: String(issueEntries.length) },
          ]}>
            <div className="tracker-meta"><span>Voucher <b>{voucher?.voucherNumber || "—"}</b></span><span>Issued <b>{displayDate(voucher?.issuedAt)}</b></span></div>
            <EntryTimeline title="Issue timeline" empty="No material issued for this job order." entries={issueEntries.map((entry) => ({ date: entry.date, reference: voucher?.voucherNumber || "", pieces: Number(entry.quantity) || 0, weight: Number(entry.weightKg) || 0 }))} />
          </ComparisonCard>
          <ComparisonCard title="Delivered" jobOrder={selectedNumber} tone="teal" metrics={[
            { label: "Pieces", value: `${quantity(receivedPieces)} pcs` }, { label: "Weight", value: `${quantity(receivedWeight)} kg` }, { label: "Entries", value: String(deliveries.length) },
          ]}>
            <div className="tracker-returned">Returned pieces <b>{receivedRecord?.returnedItems ? `${quantity(receivedRecord.returnedPieces)} pcs` : "0 pcs"}</b></div>
            {deliveries.length ? <EntryTimeline title="Delivery timeline" entries={deliveries.map((entry) => ({ date: entry.date, reference: entry.dcNumber || "—", pieces: Number(entry.pieces) || 0, weight: Number(entry.weightKg) || 0 }))} /> : <DeliveryEmpty pending={pendingPieces} />}
            {receivedRecord?.returnedItems && receivedRecord.returnedReason && <p className="tracker-return-reason">{receivedRecord.returnedReason}</p>}
          </ComparisonCard>
        </div>
      </>}
    </main>
  );
}

function completionTiming(value?: string): { overdue: boolean; label: string } | null {
  if (!value) return null;
  const due = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  return days < 0
    ? { overdue: true, label: `${Math.abs(days)} ${Math.abs(days) === 1 ? "day" : "days"} overdue` }
    : { overdue: false, label: days === 0 ? "Due today" : `${days} ${days === 1 ? "day" : "days"} left` };
}

type OrderStatus = "Not Issued" | "Awaiting Delivery" | "Partially Delivered" | "Completed" | "Overdue";
function jobOrderStatus({ ordered, issued, received, overdue }: { ordered: number; issued: number; received: number; overdue: boolean }): OrderStatus {
  if (ordered > 0 && received >= ordered) return "Completed";
  if (overdue && ordered > received) return "Overdue";
  if (issued <= 0) return "Not Issued";
  if (received > 0) return "Partially Delivered";
  return "Awaiting Delivery";
}

function InfoChip({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return <span className={`rounded-full border px-3 py-1 text-sm font-medium ${dark ? "border-white/20 bg-white/10 text-white" : "border-[#DCE5FF] bg-[#F5F7FF] text-[#3459A6]"}`}>{children}</span>;
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const style: Record<OrderStatus, string> = {
    "Not Issued": "border-[#D7DCE5] bg-[#F3F4F6] text-[#475467]",
    "Awaiting Delivery": "border-[#F3D28B] bg-[#FFF6DB] text-[#8A5700]",
    "Partially Delivered": "border-[#B9D0FF] bg-[#EDF3FF] text-[#244D9A]",
    Completed: "border-[#A9D8B8] bg-[#ECF8F0] text-[#216E3A]",
    Overdue: "border-[#F2B8B5] bg-[#FFF0EF] text-[#B42318]",
  };
  const Icon = status === "Completed" ? CheckCircle2 : status === "Overdue" ? AlertCircle : status === "Not Issued" ? Clock3 : PackageCheck;
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold ${style[status]}`}><Icon className="h-4 w-4" />{status}</span>;
}

function useCountUp(value: number) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCount(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const initial = count;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 650);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(initial + (value - initial) * eased);
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value]);
  return count;
}

function AnimatedValue({ value }: { value: number }) {
  const count = useCountUp(value);
  return <>{Math.round(count).toLocaleString("en-IN")}</>;
}

function ProgressRing({ percent }: { percent: number }) {
  const shown = useCountUp(percent);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  return <div className="tracker-progress-ring relative mx-auto h-32 w-32 shrink-0 sm:h-36 sm:w-36">
    <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" role="img" aria-label={`${percent}% of ordered pieces received`}>
      <circle cx="64" cy="64" r={radius} fill="none" stroke="rgba(255,255,255,.16)" strokeWidth="9" />
      <circle cx="64" cy="64" r={radius} fill="none" stroke="#0FB5A6" strokeWidth="9" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - shown / 100)} className="transition-[stroke-dashoffset] duration-700" />
    </svg>
    <div className="absolute inset-0 grid place-content-center text-center"><span className="text-4xl font-black leading-none text-white"><AnimatedValue value={percent} />%</span></div>
  </div>;
}

type JourneyStageData = { label: string; icon: React.ElementType; state: "done" | "current" | "upcoming"; date: string; amount: string };
function JourneyTracker({ stages, progress }: { stages: JourneyStageData[]; progress: number }) {
  const completeCount = stages.filter((stage) => stage.state === "done").length;
  const linePercent = Math.min(100, ((completeCount + progress / 100) / stages.length) * 100);
  return <div className="tracker-journey-track">
    <div className="tracker-stages">
      <div className="tracker-circle-row">
        <div className="tracker-journey-line" aria-hidden="true"><div className="tracker-journey-line-progress" style={{ width: `${linePercent}%` }} /></div>
        {stages.map((stage, index) => {
          const Icon = stage.icon;
          const done = stage.state === "done";
          const current = stage.state === "current";
          return <div key={stage.label} className="tracker-circle-cell tracker-enter" style={{ animationDelay: `${index * 70}ms` }}>
            <div className={`relative z-10 grid h-16 w-16 shrink-0 place-items-center rounded-full border-4 shadow-md ${done ? "border-[#0FB5A6] bg-[#0FB5A6] text-white" : current ? "border-[#FFB020] bg-[#FFF4D9] text-[#8A5700] tracker-pulse" : "border-[#D9D7E2] bg-[#F3F2F6] text-[#8A8798]"}`}>
              {done ? <Check className="h-7 w-7" strokeWidth={3} /> : <Icon className="h-6 w-6" />}
            </div>
          </div>;
        })}
      </div>
      {stages.map((stage, index) => {
        const done = stage.state === "done";
        const current = stage.state === "current";
        return <div key={stage.label} className="tracker-stage tracker-enter" style={{ animationDelay: `${index * 70}ms` }}><p className={`text-sm font-bold ${done ? "text-[#087F73]" : current ? "text-[#1E1B4B]" : "text-[#77738C]"}`}>{stage.label}</p><p className="text-xs text-[#686579]">{stage.date}</p><p className="text-xs font-semibold text-[#39364D]">{stage.amount}</p></div>;
      })}
    </div>
  </div>;
}

function TrackerTile({ label, value, suffix, note, icon: Icon, tone, featured = false }: { label: string; value: number; suffix: string; note?: string; icon: React.ElementType; tone: "indigo" | "amber" | "teal" | "coral"; featured?: boolean }) {
  const tones = { indigo: "bg-[#302C68] text-white", amber: "bg-[#FFB020] text-[#3C2A00]", teal: "bg-[#0FB5A6] text-[#062D2A]", coral: "bg-[#FF6B57] text-[#35100B]" };
  return <div className={`tracker-enter relative overflow-hidden rounded-[20px] p-4 shadow-[0_16px_26px_-17px_rgba(30,27,75,0.55)] transition duration-200 hover:-translate-y-1 ${tones[tone]} ${featured ? "col-span-2 lg:p-6" : ""}`}>
    <Icon className={`absolute right-3 top-3 ${featured ? "h-8 w-8" : "h-6 w-6"} opacity-60`} />
    <p className="text-sm font-bold uppercase tracking-wider opacity-80">{label}</p>
    <p className={`mt-3 flex flex-wrap items-baseline gap-2 font-black tracking-tight ${featured ? "text-5xl sm:text-6xl" : "text-4xl sm:text-5xl"}`}><AnimatedValue value={value} /><span className="text-sm font-bold">{suffix}</span></p>
    {note && <p className="mt-1 text-sm font-medium opacity-75">{note}</p>}
  </div>;
}

function JobOrderTable({ orders, selectedNumber, onSelect, vouchers, received }: { orders: StitchingJobOrder[]; selectedNumber: string; onSelect: (jobOrderNumber: string) => void; vouchers: StitchingVoucher[]; received: StitchingReceivedRecord[] }) {
  const getSummary = (order: StitchingJobOrder) => {
    const voucher = vouchers.find((item) => item.jobOrderNumber === order.jobOrderNumber);
    const delivery = received.find((item) => item.jobOrderNumber === order.jobOrderNumber);
    const issued = voucher?.quantityTotal ?? (voucher?.quantityEntries ?? []).reduce((sum, entry) => sum + (Number(entry.quantity) || 0), 0);
    const receivedCount = (delivery?.deliveries ?? []).reduce((sum, entry) => sum + (Number(entry.pieces) || 0), 0);
    const due = completionTiming(order.completionDate);
    return { receivedCount, pending: Math.max(0, issued - receivedCount), status: jobOrderStatus({ ordered: Number(order.itemCount) || 0, issued, received: receivedCount, overdue: due?.overdue ?? false }) };
  };
  const ticket = (order: StitchingJobOrder) => {
    const summary = getSummary(order);
    const selected = order.jobOrderNumber === selectedNumber;
    const pct = Number(order.itemCount) > 0 ? Math.min(100, summary.receivedCount / Number(order.itemCount) * 100) : 0;
    return <button type="button" key={order.jobOrderNumber} onClick={() => onSelect(order.jobOrderNumber)} aria-pressed={selected} className={`tracker-enter w-[280px] shrink-0 snap-start rounded-[20px] border p-4 text-left shadow-[0_12px_24px_-18px_rgba(30,27,75,0.55)] transition duration-200 hover:-translate-y-1 ${selected ? "border-[#0FB5A6] bg-[#F0FCF8] ring-2 ring-[#0FB5A6]/35" : "border-[#DEDCE7] bg-[#FFFDF9] hover:border-[#A7A3B9]"}`}>
      <div className="flex items-start justify-between gap-2"><span className="text-sm font-extrabold text-[#1E1B4B]">{order.jobOrderNumber}</span><StatusBadge status={summary.status} /></div>
      <p className="mt-2 truncate text-sm font-semibold text-[#4A465D]">{order.unitName}</p>
      <div className="mt-1 flex justify-between gap-2 text-xs text-[#716D7C]"><span>{displayDate(order.createdAt)}</span><span>{quantity(order.itemCount)} pcs</span></div>
      <div className="mt-2"><div className="mb-1 flex justify-between gap-2 text-xs font-semibold text-[#4A465D]"><span>Received</span><span>{quantity(summary.receivedCount)} / {quantity(order.itemCount)} pcs</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[#E8E5ED]"><div className="h-full rounded-full bg-[#0FB5A6] transition-[width] duration-700" style={{ width: `${pct}%` }} /></div></div>
    </button>;
  };
  return <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-3 pt-3">{orders.map(ticket)}{!orders.length && <p className="w-full py-6 text-center text-sm text-[#5B5870]">No job orders match your search.</p>}</div>;
}

function ComparisonCard({ title, jobOrder, metrics, tone, children }: { title: string; jobOrder: string; metrics: { label: string; value: string }[]; tone: "amber" | "teal"; children: React.ReactNode }) {
  const theme = tone === "amber" ? { bar: "bg-[#FFB020] text-[#382700]", metric: "bg-[#FFF4D9]" } : { bar: "bg-[#0FB5A6] text-[#062D2A]", metric: "bg-[#E6F8F4]" };
  return <section className="tracker-comparison tracker-enter overflow-hidden rounded-[24px] border border-[#E3E0EA] bg-[#FBFAF8] shadow-[0_18px_35px_-24px_rgba(30,27,75,0.42)]" style={{ animationDelay: tone === "amber" ? "340ms" : "410ms" }}>
    <div className={`tracker-comparison-head flex items-center justify-between px-5 py-4 ${theme.bar}`}><div><p className="text-xs font-bold uppercase tracking-[0.18em] opacity-75">{title === "Material issued" ? "Outward" : "Inward"}</p><h2 className="text-xl font-extrabold">{title}</h2></div><span className="rounded-full bg-white/25 px-3 py-1 text-xs font-bold">{jobOrder || "No job order"}</span></div>
    <div className="tracker-comparison-body p-4 sm:p-5"><div className="tracker-comparison-metrics mb-4 grid grid-cols-3 gap-2">{metrics.map((metric) => <div key={metric.label} className={`rounded-xl p-3 ${theme.metric}`}><p className="text-xs font-bold uppercase tracking-wide text-[#5B5870]">{metric.label}</p><p className="mt-1 text-base font-extrabold text-[#1E1B4B]">{metric.value}</p></div>)}</div>{children}</div>
  </section>;
}

type EntryRow = { date?: string; reference: string; pieces: number; weight: number };
function EntryTimeline({ title, entries, empty }: { title: string; entries: EntryRow[]; empty?: string }) {
  return <section className="tracker-timeline"><h3 className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-[#5B5870]">{title}</h3>
    {entries.length ? <ol className="tracker-timeline-list relative ml-2 space-y-3 border-l-2 border-dashed border-[#D8D4E1] pl-5">{entries.map((entry, index) => <li key={`${entry.date}-${entry.reference}-${index}`} className="relative rounded-2xl border border-[#E5E1E9] bg-white p-3 shadow-[0_8px_18px_-16px_rgba(30,27,75,0.5)]"><span className="absolute -left-[27px] top-4 h-3 w-3 rounded-full border-2 border-white bg-[#1E1B4B] ring-2 ring-[#D8D4E1]" /><div className="flex flex-wrap items-start justify-between gap-2"><span className="text-sm font-bold text-[#1E1B4B]">{displayDate(entry.date)}</span><span className="rounded-full bg-[#F0EEF5] px-2.5 py-1 text-xs font-semibold text-[#514C67]">{entry.reference || "No reference"}</span></div><div className="mt-3 grid grid-cols-2 gap-2"><p className="text-sm text-[#5B5870]">Pieces <strong className="ml-1 text-[#1E1B4B]">{quantity(entry.pieces)} pcs</strong></p><p className="text-right text-sm text-[#5B5870]">Weight <strong className="ml-1 text-[#1E1B4B]">{quantity(entry.weight)} kg</strong></p></div></li>)}</ol> : <p className="rounded-xl bg-white/80 p-4 text-sm text-[#5B5870]">{empty || "No entries recorded."}</p>}
  </section>;
}

function DeliveryEmpty({ pending }: { pending: number }) {
  return <div className="rounded-[20px] border border-dashed border-[#A8DCD5] bg-[#F1FBF9] px-4 py-5 text-center">
    <svg viewBox="0 0 150 82" className="mx-auto mb-2 h-16 w-32" role="img" aria-label="Delivery van waiting"><path d="M11 20h77v42H11z" fill="#C7F0E8" stroke="#087F73" strokeWidth="3" /><path d="M88 34h29l20 18v10H88z" fill="#D9F6F1" stroke="#087F73" strokeWidth="3" /><path d="M103 38v13h24" fill="none" stroke="#087F73" strokeWidth="3" /><circle cx="38" cy="64" r="9" fill="#1E1B4B" /><circle cx="38" cy="64" r="4" fill="#fff" /><circle cx="112" cy="64" r="9" fill="#1E1B4B" /><circle cx="112" cy="64" r="4" fill="#fff" /><path d="M20 30h42M20 39h32" stroke="#0FB5A6" strokeWidth="3" strokeLinecap="round" /></svg>
    <p className="text-base font-bold text-[#1E1B4B]">Waiting for the first delivery</p><p className="mt-1 text-sm text-[#4B6670]">{quantity(pending)} pcs pending</p>
  </div>;
}
