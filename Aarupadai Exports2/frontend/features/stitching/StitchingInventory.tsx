import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertCircle, ArrowLeft, CalendarDays, CheckCircle2, Clock3, PackageCheck, Search } from "lucide-react";
import type { ArticleData, ArticleRow } from "@shared/articles";
import type { StitchingJobOrder } from "@shared/stitching";
import { Card, CardContent } from "@frontend/components/ui/card";

type QuantityEntry = { date?: string; quantity?: number; weightKg?: number };
type StitchingVoucher = {
  jobOrderNumber: string;
  voucherNumber?: string;
  issuedAt?: string;
  quantityTotal?: number;
  weightKg?: number;
  quantityEntries?: QuantityEntry[];
};
type DeliveryEntry = {
  date?: string;
  dcNumber?: string;
  pieces?: number;
  weightKg?: number;
  billNumber?: string;
};
type ReceivedRecord = {
  jobOrderNumber: string;
  deliveries?: DeliveryEntry[];
  returnedItems?: boolean;
  returnedPieces?: number;
  returnedReason?: string;
};
type InventoryData = {
  articleData: ArticleData;
  orders: StitchingJobOrder[];
  vouchers: StitchingVoucher[];
  received: ReceivedRecord[];
};

const demoOrder = (overrides: Partial<StitchingJobOrder>): StitchingJobOrder => ({
  jobOrderNumber: "JO-DEMO-0001", piNumber: "PI-1212", articleNumber: "123456",
  articleName: "Classic Cotton Shirt", color: "Navy", size: "12", itemCount: 234,
  unitName: "Demo Stitching Unit", gst: "", pan: "", address: "Demo address", phone: "", referredPersonName: "",
  purchaseOrderNumber: "PO-DEMO-001", quantityUnit: "pieces", weightKg: 54, gstPercent: 0,
  cutting: "with_cutting", thread: "company_side", bill: "without_gst", transportation: "company_both_sides",
  completionDate: "2026-01-15", paymentCondition: "", comments: "", ratePerPiece: 42,
  createdAt: "2026-12-10T10:00:00.000Z", issueStatus: "issued",
  ...overrides,
});

const MOCK_INVENTORY_DATA: InventoryData = {
  articleData: {
    articles: [
      { article_no: "123456", article_name: "Classic Cotton Shirt", category: "Shirts", fabric_type: "Cotton" },
      { article_no: "42262", article_name: "Tote Bag", category: "Bags", fabric_type: "Canvas" },
      { article_no: "ART-501", article_name: "Demo Cotton Shirt", category: "Shirts", fabric_type: "Cotton" },
      { article_no: "ART-502", article_name: "Demo Black Trousers", category: "Trousers", fabric_type: "Twill" },
    ] as ArticleRow[],
    requirements: [],
    stock: [
      { article_no: "123456", colour: "Navy", size: "12" },
      { article_no: "42262", colour: "Pink", size: "40x30 cm" },
      { article_no: "ART-501", colour: "Navy Blue", size: "M, Free Size" },
      { article_no: "ART-502", colour: "Black", size: "M" },
    ] as ArticleRow[],
  },
  orders: [
    demoOrder({ jobOrderNumber: "JO-DEMO-123456-01", itemCount: 234, unitName: "Demo Unit A", createdAt: "2026-12-10T10:00:00.000Z" }),
    demoOrder({ jobOrderNumber: "JO-DEMO-123456-02", piNumber: "PI-1313", itemCount: 120, unitName: "Demo Unit B", cutting: "without_cutting", createdAt: "2026-12-18T10:00:00.000Z" }),
    demoOrder({ jobOrderNumber: "JO-DEMO-42262-01", piNumber: "PI-78", articleNumber: "42262", articleName: "Tote Bag", color: "Pink", size: "40x30 cm", itemCount: 100, unitName: "Demo Bag Unit", cutting: "without_cutting" }),
    demoOrder({ jobOrderNumber: "JO-DEMO-501-01", articleNumber: "ART-501", articleName: "Demo Cotton Shirt", color: "Navy Blue", size: "M, Free Size", itemCount: 300, unitName: "Demo Shirt Unit" }),
    demoOrder({ jobOrderNumber: "JO-DEMO-502-01", articleNumber: "ART-502", articleName: "Demo Black Trousers", color: "Black", size: "M", itemCount: 290, unitName: "Demo Trouser Unit", cutting: "without_cutting" }),
  ],
  vouchers: [
    { jobOrderNumber: "JO-DEMO-123456-01", voucherNumber: "ISS-DEMO-001", issuedAt: "2026-12-12", quantityTotal: 180, weightKg: 54, quantityEntries: [{ date: "2026-12-12", quantity: 100, weightKg: 30 }, { date: "2026-12-14", quantity: 80, weightKg: 24 }] },
    { jobOrderNumber: "JO-DEMO-123456-02", voucherNumber: "ISS-DEMO-002", issuedAt: "2026-12-19", quantityTotal: 120, weightKg: 36, quantityEntries: [{ date: "2026-12-19", quantity: 120, weightKg: 36 }] },
    { jobOrderNumber: "JO-DEMO-42262-01", voucherNumber: "ISS-DEMO-003", issuedAt: "2026-12-20", quantityTotal: 100, weightKg: 20, quantityEntries: [{ date: "2026-12-20", quantity: 100, weightKg: 20 }] },
  ],
  received: [
    { jobOrderNumber: "JO-DEMO-123456-01", deliveries: [{ date: "2026-12-20", dcNumber: "DC-DEMO-001", pieces: 75, weightKg: 22.5, billNumber: "BILL-DEMO-001" }] },
    { jobOrderNumber: "JO-DEMO-123456-02", deliveries: [{ date: "2026-12-24", dcNumber: "DC-DEMO-002", pieces: 60, weightKg: 18 }] },
  ],
};

function useInventoryData() {
  return { ...MOCK_INVENTORY_DATA, loading: false, source: "Showing sample inventory data." };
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
  const { articleData, orders, loading, source } = useInventoryData();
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
        return {
          ...article,
          articleName: article.articleName || articleOrders.find((order) => order.articleName)?.articleName || "—",
          colors,
          sizes,
          jobOrderCount: articleOrders.length,
          pieces: articleOrders.reduce((total, order) => total + (Number(order.itemCount) || 0), 0),
        };
      })
      .filter((article) => article.articleNumber.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => a.articleNumber.localeCompare(b.articleNumber, undefined, { numeric: true }));
  }, [articleData, orders, query]);
  const suggestions = query.trim() ? articles.slice(0, 8) : [];

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6 p-5 sm:p-8">
      <header>
        <p className="text-sm font-medium text-[#5B6B8A]">Stitching</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#173A8A]">Inventory</h2>
        <p className="mt-1 text-sm text-[#5B6B8A]">Search article numbers and review their job order activity.</p>
      </header>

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
                    </tr>
                  );
                })}
                {!loading && articles.length === 0 && (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-sm text-[#5B6B8A]">No matching articles found.</td></tr>
                )}
                {loading && (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-sm text-[#5B6B8A]">Loading inventory…</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function StitchingInventoryDetail({ articleNumber }: { articleNumber: string }) {
  const { articleData, orders, vouchers, received, loading } = useInventoryData();
  const articleRecord = articleData.articles.find((row) => String(row["article_no"] ?? "").toLowerCase() === articleNumber.toLowerCase());
  const stockRows = articleData.stock.filter((row) => String(row["article_no"] ?? "").toLowerCase() === articleNumber.toLowerCase());
  const articleOrders = useMemo(
    () => orders.filter((order) => order.articleNumber.toLowerCase() === articleNumber.toLowerCase()),
    [articleNumber, orders],
  );
  const [selectedNumber, setSelectedNumber] = useState(articleOrders[0]?.jobOrderNumber ?? "");
  const [orderQuery, setOrderQuery] = useState("");
  useEffect(() => {
    if (articleOrders.length && !articleOrders.some((order) => order.jobOrderNumber === selectedNumber)) {
      setSelectedNumber(articleOrders[0].jobOrderNumber);
    }
  }, [articleOrders, selectedNumber]);

  const selectedOrder = articleOrders.find((order) => order.jobOrderNumber === selectedNumber);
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
  const filteredOrders = articleOrders.filter((order) => {
    const search = orderQuery.trim().toLowerCase();
    return !search || [order.jobOrderNumber, order.unitName, order.piNumber, order.color].some((value) => value.toLowerCase().includes(search));
  });
  const productDetails = [
    { label: "Category", value: String(articleRecord?.["category"] ?? "—") },
    { label: "Fabric type", value: String(articleRecord?.["fabric_type"] ?? "—") },
    { label: "Color", value: selectedOrder?.color || colors },
    { label: "Size", value: selectedOrder?.size || sizes },
  ];
  const productionDetails = [
    { label: "Stitching unit", value: selectedOrder?.unitName || "—" },
    { label: "Cutting", value: selectedOrder?.cutting === "with_cutting" ? "With cutting" : "Without cutting" },
    { label: "Job order quantity", value: `${quantity(orderedPieces)} pcs` },
  ];
  const commercialDetails = [
    { label: "PI number", value: selectedOrder?.piNumber || "—" },
    { label: "Rate per piece", value: selectedOrder ? formatCurrency(selectedOrder.ratePerPiece) : "—" },
    { label: "Total value", value: selectedOrder ? formatCurrency((Number(selectedOrder.ratePerPiece) || 0) * orderedPieces) : "—" },
    { label: "Completion date", value: displayDate(selectedOrder?.completionDate) },
  ];

  return (
    <main className="mx-auto min-h-screen w-full max-w-[1500px] space-y-4 bg-white px-3 pb-8 sm:px-6">
      <div className="pt-3">
        <Link to="/stitching/inventory" className="inline-flex items-center gap-2 text-sm font-medium text-[#3459A6] hover:text-[#173A8A]">
          <ArrowLeft className="h-4 w-4" /> Back to Inventory
        </Link>
      </div>
      {loading ? (
        <Card className="border-[#DCE5FF] bg-white"><CardContent className="text-sm text-[#5B6B8A]">Loading article details…</CardContent></Card>
      ) : articleOrders.length === 0 && !articleRecord ? (
        <Card className="border-[#DCE5FF] bg-white"><CardContent className="text-sm text-[#5B6B8A]">No job orders were found for this article.</CardContent></Card>
      ) : (
        <>
          <header className="sticky top-0 z-30 -mx-3 border-y border-[#DCE5FF] bg-white/95 px-3 py-3 shadow-sm backdrop-blur sm:-mx-6 sm:px-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h1 className="text-xl font-bold tracking-tight text-[#173A8A] sm:text-2xl">{articleName}</h1>
                  <span className="text-xl font-semibold text-[#7890BF]" aria-hidden="true">·</span>
                  <span className="text-xl font-semibold text-[#173A8A] sm:text-2xl">#{articleNumber}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {selectedOrder?.piNumber && <InfoChip>{selectedOrder.piNumber}</InfoChip>}
                  {(selectedOrder?.color || colors) !== "—" && <InfoChip>{selectedOrder?.color || colors}</InfoChip>}
                  {(selectedOrder?.size || sizes) !== "—" && <InfoChip>{selectedOrder?.size || sizes}</InfoChip>}
                  {String(articleRecord?.["fabric_type"] ?? "") && <InfoChip>{String(articleRecord?.["fabric_type"])}</InfoChip>}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge status={status} />
                {selectedOrder?.completionDate && (
                  <div className="flex items-center gap-2 text-sm text-[#405579]">
                    <CalendarDays className="h-4 w-4 text-[#5B6B8A]" />
                    <span>{displayDate(selectedOrder.completionDate)}</span>
                    {completion && <span className={`font-semibold ${completion.overdue ? "text-[#B42318]" : "text-[#405579]"}`}>{completion.label}</span>}
                  </div>
                )}
              </div>
            </div>
          </header>

          <section aria-label="Job order progress" className="space-y-3">
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <MetricCard label="Ordered" value={`${quantity(orderedPieces)} pcs`} />
              <MetricCard label="Issued" value={`${quantity(issuedPieces)} pcs`} />
              <MetricCard label="Received" value={`${quantity(receivedPieces)} pcs`} />
              <MetricCard label="Pending" value={`${quantity(pendingPieces)} pcs`} tone={pendingPieces > 0 ? (completion?.overdue ? "danger" : "warning") : "success"} />
            </div>
            <Card className="border-[#DCE5FF] bg-white">
              <CardContent className="px-4 py-3 sm:px-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-[#173A8A]">
                  <span>{quantity(receivedPieces)} of {quantity(orderedPieces)} pieces received</span>
                  <span>{percentReceived}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#E8EDFA]" role="progressbar" aria-label="Pieces received" aria-valuemin={0} aria-valuemax={orderedPieces} aria-valuenow={Math.min(receivedPieces, orderedPieces)}>
                  <div className="h-full rounded-full bg-[#2A5AA8] transition-[width]" style={{ width: `${percentReceived}%` }} />
                </div>
              </CardContent>
            </Card>
          </section>

          <Card className="border-[#DCE5FF] bg-white">
            <CardContent className="space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#173A8A]">Job orders</h2>
                  <p className="mt-1 text-sm text-[#5B6B8A]">Select a job order to update its status and production details.</p>
                </div>
                {articleOrders.length > 0 && (
                  <label className="relative block w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B6B8A]" />
                    <input value={orderQuery} onChange={(event) => setOrderQuery(event.target.value)} placeholder="Search job orders" className="w-full rounded-lg border border-[#DCE5FF] py-2 pl-9 pr-3 text-sm text-[#173A8A] outline-none focus:ring-2 focus:ring-[#AFC3FF]" />
                  </label>
                )}
              </div>
              {articleOrders.length ? <JobOrderTable orders={filteredOrders} selectedNumber={selectedNumber} onSelect={setSelectedNumber} vouchers={vouchers} received={received} /> : <p className="text-sm text-[#5B6B8A]">No job orders have been created for this article yet.</p>}
            </CardContent>
          </Card>

          <Card className="border-[#DCE5FF] bg-white">
            <CardContent className="p-4 sm:p-5">
              <h2 className="mb-4 text-base font-semibold text-[#173A8A]">Article details</h2>
              <div className="grid gap-4 lg:grid-cols-3">
                <DetailGroup title="Product" items={productDetails} />
                <DetailGroup title="Production" items={productionDetails} />
                <DetailGroup title="Commercial" items={commercialDetails} />
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-3 lg:grid-cols-2">
            <ComparisonCard title="Issued" jobOrder={selectedNumber} metrics={[
              { label: "Pieces", value: `${quantity(issuedPieces)} pcs` },
              { label: "Weight", value: `${quantity(voucher?.weightKg)} kg` },
              { label: "Entries", value: String(issueEntries.length) },
            ]}>
              <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-[#405579]">
                <span>Voucher: <strong className="text-[#173A8A]">{voucher?.voucherNumber || "—"}</strong></span>
                <span>Issued: <strong className="text-[#173A8A]">{displayDate(voucher?.issuedAt)}</strong></span>
              </div>
              <EntryTable title="Issue entries" empty="No issued entries for this job order." entries={issueEntries.map((entry) => ({ date: entry.date, reference: "", pieces: Number(entry.quantity) || 0, weight: Number(entry.weightKg) || 0 }))} />
            </ComparisonCard>

            <ComparisonCard title="Delivered" jobOrder={selectedNumber} metrics={[
              { label: "Pieces", value: `${quantity(receivedPieces)} pcs` },
              { label: "Weight", value: `${quantity(receivedWeight)} kg` },
              { label: "Entries", value: String(deliveries.length) },
            ]}>
              <div className="mb-3 text-sm text-[#405579]">Returned pieces: <strong className="text-[#173A8A]">{receivedRecord?.returnedItems ? `${quantity(receivedRecord.returnedPieces)} pcs` : "0 pcs"}</strong></div>
              {deliveries.length ? (
                <EntryTable title="Delivery entries" entries={deliveries.map((entry) => ({ date: entry.date, reference: entry.dcNumber || "—", pieces: Number(entry.pieces) || 0, weight: Number(entry.weightKg) || 0 }))} />
              ) : (
                <div className="flex items-start gap-3 rounded-xl border border-[#DCE5FF] bg-[#F8FAFF] p-4 text-sm text-[#405579]">
                  <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#3459A6]" />
                  <p><span className="font-semibold text-[#173A8A]">Nothing received yet.</span> {quantity(pendingPieces)} pieces pending.</p>
                </div>
              )}
              {receivedRecord?.returnedItems && receivedRecord.returnedReason && <p className="mt-3 text-sm text-[#5B6B8A]">Return reason: {receivedRecord.returnedReason}</p>}
            </ComparisonCard>
          </div>
        </>
      )}
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-[#5B6B8A]">{label}</dt><dd className="mt-1 text-sm font-medium text-[#173A8A]">{value}</dd></div>;
}

function formatCurrency(value: number): string {
  return `₹${(Number(value) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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

function InfoChip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full border border-[#DCE5FF] bg-[#F5F7FF] px-3 py-1 text-sm font-medium text-[#3459A6]">{children}</span>;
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

function MetricCard({ label, value, tone = "neutral" }: { label: string; value: string; tone?: "neutral" | "warning" | "danger" | "success" }) {
  const tones = {
    neutral: "border-[#DCE5FF] bg-white text-[#173A8A]",
    warning: "border-[#F3D28B] bg-[#FFF9E8] text-[#8A5700]",
    danger: "border-[#F2B8B5] bg-[#FFF3F2] text-[#B42318]",
    success: "border-[#A9D8B8] bg-[#F1FAF4] text-[#216E3A]",
  };
  return <div className={`rounded-xl border p-4 shadow-sm ${tones[tone]}`}><p className="text-sm font-medium opacity-80">{label}</p><p className="mt-1 text-2xl font-bold tracking-tight">{value}</p></div>;
}

function DetailGroup({ title, items }: { title: string; items: { label: string; value: string }[] }) {
  return <section className="rounded-xl border border-[#E5EBFA] bg-[#FAFBFF] p-4"><h3 className="mb-3 text-sm font-semibold text-[#173A8A]">{title}</h3><dl className="grid grid-cols-2 gap-x-3 gap-y-3">{items.map((item) => <Detail key={item.label} {...item} />)}</dl></section>;
}

function JobOrderTable({ orders, selectedNumber, onSelect, vouchers, received }: { orders: StitchingJobOrder[]; selectedNumber: string; onSelect: (jobOrderNumber: string) => void; vouchers: StitchingVoucher[]; received: ReceivedRecord[] }) {
  const getSummary = (order: StitchingJobOrder) => {
    const voucher = vouchers.find((item) => item.jobOrderNumber === order.jobOrderNumber);
    const delivery = received.find((item) => item.jobOrderNumber === order.jobOrderNumber);
    const issued = voucher?.quantityTotal ?? (voucher?.quantityEntries ?? []).reduce((sum, entry) => sum + (Number(entry.quantity) || 0), 0);
    const receivedCount = (delivery?.deliveries ?? []).reduce((sum, entry) => sum + (Number(entry.pieces) || 0), 0);
    const due = completionTiming(order.completionDate);
    return { receivedCount, pending: Math.max(0, issued - receivedCount), status: jobOrderStatus({ ordered: Number(order.itemCount) || 0, issued, received: receivedCount, overdue: due?.overdue ?? false }) };
  };
  const row = (order: StitchingJobOrder, mobile = false) => {
    const summary = getSummary(order);
    return <button type="button" key={order.jobOrderNumber} onClick={() => onSelect(order.jobOrderNumber)} className={`w-full rounded-lg border p-3 text-left transition ${order.jobOrderNumber === selectedNumber ? "border-[#8BA9F5] bg-[#F1F5FF] ring-1 ring-[#AFC3FF]" : "border-[#E8EDFA] bg-white hover:bg-[#F8FAFF]"}`} aria-pressed={order.jobOrderNumber === selectedNumber}>
      {mobile ? <span className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm"><span className="col-span-2 font-semibold text-[#173A8A]">{order.jobOrderNumber}</span><span><span className="block text-xs text-[#5B6B8A]">Vendor</span>{order.unitName}</span><span><span className="block text-xs text-[#5B6B8A]">Date</span>{displayDate(order.createdAt)}</span><span><span className="block text-xs text-[#5B6B8A]">Quantity</span>{quantity(order.itemCount)} pcs</span><span><span className="block text-xs text-[#5B6B8A]">Received / Pending</span>{quantity(summary.receivedCount)} / {quantity(summary.pending)} pcs</span><span className="col-span-2"><StatusBadge status={summary.status} /></span></span> : <span className="grid grid-cols-[1.4fr_1fr_0.85fr_0.8fr_0.8fr_0.8fr_1.2fr] items-center gap-3 text-sm"><span className="font-semibold text-[#173A8A]">{order.jobOrderNumber}</span><span className="text-[#344563]">{order.unitName}</span><span className="text-[#344563]">{displayDate(order.createdAt)}</span><span className="text-[#344563]">{quantity(order.itemCount)} pcs</span><span className="text-[#344563]">{quantity(summary.receivedCount)} pcs</span><span className="text-[#344563]">{quantity(summary.pending)} pcs</span><span><StatusBadge status={summary.status} /></span></span>}
    </button>;
  };
  return <div>
    <div className="hidden grid-cols-[1.4fr_1fr_0.85fr_0.8fr_0.8fr_0.8fr_1.2fr] gap-3 border-b border-[#DCE5FF] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[#5B6B8A] lg:grid"><span>Job order</span><span>Vendor</span><span>Date</span><span>Quantity</span><span>Received</span><span>Pending</span><span>Status</span></div>
    <div className="hidden space-y-1 py-1 lg:block">{orders.map((order) => row(order))}</div>
    <div className="space-y-2 lg:hidden">{orders.map((order) => row(order, true))}</div>
    {!orders.length && <p className="py-6 text-center text-sm text-[#5B6B8A]">No job orders match your search.</p>}
  </div>;
}

function ComparisonCard({ title, jobOrder, metrics, children }: { title: string; jobOrder: string; metrics: { label: string; value: string }[]; children: React.ReactNode }) {
  return <Card className="border-[#DCE5FF] bg-white"><CardContent className="p-4 sm:p-5"><h2 className="text-base font-semibold text-[#173A8A]">{title}</h2><p className="mb-3 mt-1 text-sm text-[#5B6B8A]">Job order {jobOrder || "—"}</p><div className="mb-4 grid grid-cols-3 gap-2">{metrics.map((metric) => <div key={metric.label} className="rounded-lg bg-[#F5F7FF] p-3"><p className="text-xs font-medium text-[#5B6B8A]">{metric.label}</p><p className="mt-1 text-sm font-bold text-[#173A8A]">{metric.value}</p></div>)}</div>{children}</CardContent></Card>;
}

type EntryRow = { date?: string; reference: string; pieces: number; weight: number };
function EntryTable({ title, entries, empty }: { title: string; entries: EntryRow[]; empty?: string }) {
  const totalPieces = entries.reduce((sum, entry) => sum + entry.pieces, 0);
  const totalWeight = entries.reduce((sum, entry) => sum + entry.weight, 0);
  return <section>
    <h3 className="mb-2 text-sm font-semibold text-[#405579]">{title}</h3>
    {entries.length ? <>
      <div className="hidden overflow-x-auto md:block"><table className="w-full text-left text-sm"><thead className="border-b border-[#DCE5FF] text-xs font-semibold uppercase tracking-wide text-[#5B6B8A]"><tr><th className="px-2 py-2">Date</th><th className="px-2 py-2">Reference</th><th className="px-2 py-2 text-right">Pieces</th><th className="px-2 py-2 text-right">Weight</th></tr></thead><tbody>{entries.map((entry, index) => <tr key={`${entry.date}-${entry.reference}-${index}`} className="border-b border-[#EEF1FA]"><td className="px-2 py-2 text-[#344563]">{displayDate(entry.date)}</td><td className="px-2 py-2 text-[#344563]">{entry.reference || "—"}</td><td className="px-2 py-2 text-right tabular-nums text-[#173A8A]">{quantity(entry.pieces)} pcs</td><td className="px-2 py-2 text-right tabular-nums text-[#173A8A]">{quantity(entry.weight)} kg</td></tr>)}<tr className="bg-[#F5F7FF] font-semibold"><td className="px-2 py-2 text-[#173A8A]" colSpan={2}>Total</td><td className="px-2 py-2 text-right tabular-nums text-[#173A8A]">{quantity(totalPieces)} pcs</td><td className="px-2 py-2 text-right tabular-nums text-[#173A8A]">{quantity(totalWeight)} kg</td></tr></tbody></table></div>
      <div className="space-y-2 md:hidden">{entries.map((entry, index) => <div key={`${entry.date}-${entry.reference}-${index}`} className="rounded-lg border border-[#E8EDFA] bg-white p-3"><div className="flex justify-between gap-3 text-sm"><span className="font-medium text-[#173A8A]">{displayDate(entry.date)}</span><span className="text-[#5B6B8A]">{entry.reference || "—"}</span></div><div className="mt-2 flex justify-between gap-3 text-sm"><span>{quantity(entry.pieces)} pcs</span><span>{quantity(entry.weight)} kg</span></div></div>)}<div className="flex justify-between rounded-lg bg-[#F5F7FF] p-3 text-sm font-semibold text-[#173A8A]"><span>Total</span><span>{quantity(totalPieces)} pcs · {quantity(totalWeight)} kg</span></div></div>
    </> : empty ? <p className="rounded-lg bg-[#F8FAFF] px-3 py-4 text-sm text-[#5B6B8A]">{empty}</p> : <p className="rounded-lg bg-[#F8FAFF] px-3 py-4 text-sm text-[#5B6B8A]">No delivery entries.</p>}
  </section>;
}
