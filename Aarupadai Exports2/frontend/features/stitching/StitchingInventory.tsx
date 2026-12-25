import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Search } from "lucide-react";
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
  if (!value) return "â€”";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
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
        ].filter(Boolean))].join(", ") || "â€”";
        const sizes = [...new Set([
          ...articleOrders.map((order) => order.size),
          ...stockRows.map((row) => String(row["size"] ?? "")),
        ].filter(Boolean))].join(", ") || "â€”";
        return {
          ...article,
          articleName: article.articleName || articleOrders.find((order) => order.articleName)?.articleName || "â€”",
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
                    {article.articleName !== "â€”" && <span className="ml-2 text-[#5B6B8A]">{article.articleName}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="text-sm text-[#8A5700]">
              {source || "Loading article catalog and stitching recordsâ€¦"}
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
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-sm text-[#5B6B8A]">Loading inventoryâ€¦</td></tr>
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
  const { articleData, orders, vouchers, received, loading, source } = useInventoryData();
  const articleRecord = articleData.articles.find((row) => String(row["article_no"] ?? "").toLowerCase() === articleNumber.toLowerCase());
  const stockRows = articleData.stock.filter((row) => String(row["article_no"] ?? "").toLowerCase() === articleNumber.toLowerCase());
  const articleOrders = useMemo(
    () => orders.filter((order) => order.articleNumber.toLowerCase() === articleNumber.toLowerCase()),
    [articleNumber, orders],
  );
  const [selectedNumber, setSelectedNumber] = useState("");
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
  const articleName = String(articleRecord?.["article_name"] ?? articleOrders.find((order) => order.articleName)?.articleName ?? "â€”");
  const colors = [...new Set([...articleOrders.map((order) => order.color), ...stockRows.map((row) => String(row["colour"] ?? ""))].filter(Boolean))].join(", ") || "â€”";
  const sizes = [...new Set([...articleOrders.map((order) => order.size), ...stockRows.map((row) => String(row["size"] ?? ""))].filter(Boolean))].join(", ") || "â€”";

  return (
    <main className="mx-auto min-h-screen w-full max-w-[1500px] space-y-6 bg-white p-5 sm:p-8">
      <Link to="/stitching/inventory" className="inline-flex items-center gap-2 text-sm font-medium text-[#3459A6] hover:text-[#173A8A]">
        <ArrowLeft className="h-4 w-4" /> Back to Inventory
      </Link>
      <header>
        <p className="text-sm font-medium text-[#5B6B8A]">Inventory Â· Article details</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#173A8A]">{articleNumber}</h1>
        <p className="mt-1 text-sm text-[#5B6B8A]">{articleName}</p>
      </header>

      {source && <p role="status" className="text-sm text-[#8A5700]">{source}</p>}
      {loading ? (
        <Card className="border-[#DCE5FF] bg-white"><CardContent className="text-sm text-[#5B6B8A]">Loading article detailsâ€¦</CardContent></Card>
      ) : articleOrders.length === 0 && !articleRecord ? (
        <Card className="border-[#DCE5FF] bg-white"><CardContent className="text-sm text-[#5B6B8A]">No job orders were found for this article.</CardContent></Card>
      ) : (
        <>
          <Card className="border-[#DCE5FF] bg-white">
            <CardContent>
              <h2 className="mb-4 text-base font-semibold text-[#173A8A]">Article details</h2>
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Detail label="Article number" value={articleNumber} />
                <Detail label="Article name" value={selectedOrder?.articleName || articleName} />
                <Detail label="Category" value={String(articleRecord?.["category"] ?? "â€”")} />
                <Detail label="Fabric type" value={String(articleRecord?.["fabric_type"] ?? "â€”")} />
                <Detail label="PI number" value={selectedOrder?.piNumber || "â€”"} />
                <Detail label="Stitching unit" value={selectedOrder?.unitName || "â€”"} />
                <Detail label="Color" value={selectedOrder?.color || colors} />
                <Detail label="Size" value={selectedOrder?.size || sizes} />
                <Detail label="Cutting" value={selectedOrder?.cutting === "with_cutting" ? "With cutting" : "Without cutting"} />
                <Detail label="Job order quantity" value={`${quantity(selectedOrder?.itemCount)} pieces`} />
                <Detail label="Completion date" value={displayDate(selectedOrder?.completionDate)} />
                <Detail label="Rate per piece" value={selectedOrder ? `â‚¹${Number(selectedOrder.ratePerPiece || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "â€”"} />
              </dl>
            </CardContent>
          </Card>

          <Card className="border-[#DCE5FF] bg-white">
            <CardContent className="space-y-3">
              <h2 className="text-base font-semibold text-[#173A8A]">Job orders for this article</h2>
              {articleOrders.length ? <>
                <label htmlFor="inventory_job_order" className="block text-sm font-medium text-[#405579]">Choose a job order</label>
                <select id="inventory_job_order" value={selectedNumber} onChange={(event) => setSelectedNumber(event.target.value)} className="w-full max-w-2xl rounded-lg border border-[#DCE5FF] bg-white px-3 py-2.5 text-sm text-[#173A8A] outline-none focus:ring-2 focus:ring-[#AFC3FF]">
                  {articleOrders.map((order) => (
                    <option key={order.jobOrderNumber} value={order.jobOrderNumber}>
                      {order.jobOrderNumber} Â· {order.unitName} Â· {displayDate(order.createdAt)}
                    </option>
                  ))}
                </select>
              </> : <p className="text-sm text-[#5B6B8A]">No job orders have been created for this article yet.</p>}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-[#5B6B8A]"><tr className="border-b border-[#E8EDFA]"><th className="py-2 pr-4">Job order</th><th className="py-2 pr-4">Vendor</th><th className="py-2 pr-4">Color</th><th className="py-2 pr-4">Size</th><th className="py-2 text-right">Quantity</th></tr></thead>
                  <tbody>{articleOrders.map((order) => <tr key={order.jobOrderNumber} className={`border-b border-[#E8EDFA] ${order.jobOrderNumber === selectedNumber ? "bg-[#F1F5FF]" : ""}`}><td className="py-2 pr-4 font-medium text-[#173A8A]"><button type="button" onClick={() => setSelectedNumber(order.jobOrderNumber)} className="hover:underline">{order.jobOrderNumber}</button></td><td className="py-2 pr-4 text-[#405579]">{order.unitName}</td><td className="py-2 pr-4 text-[#405579]">{order.color}</td><td className="py-2 pr-4 text-[#405579]">{order.size}</td><td className="py-2 text-right text-[#405579]">{quantity(order.itemCount)} pieces</td></tr>)}</tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="border-[#DCE5FF] bg-white">
              <CardContent>
                <h2 className="mb-1 text-base font-semibold text-[#173A8A]">Issued details</h2>
                <p className="mb-4 text-sm text-[#5B6B8A]">Job order {selectedNumber}</p>
                <div className="mb-4 grid grid-cols-2 gap-3">
                  <Summary label="Pieces issued" value={`${quantity(issuedPieces)} pieces`} />
                  <Summary label="Issued weight" value={`${quantity(voucher?.weightKg)} kg`} />
                  <Summary label="Voucher number" value={voucher?.voucherNumber || "â€”"} />
                  <Summary label="Issued date" value={displayDate(voucher?.issuedAt)} />
                </div>
                <h3 className="mb-2 text-sm font-semibold text-[#405579]">Issue entries</h3>
                <EntryTable empty="No issued entries for this job order." headers={["Date", "Pieces", "Weight (kg)"]} rows={issueEntries.map((entry) => [displayDate(entry.date), `${quantity(entry.quantity)} pcs`, quantity(entry.weightKg)])} />
              </CardContent>
            </Card>

            <Card className="border-[#DCE5FF] bg-white">
              <CardContent>
                <h2 className="mb-1 text-base font-semibold text-[#173A8A]">Delivered details</h2>
                <p className="mb-4 text-sm text-[#5B6B8A]">Job order {selectedNumber}</p>
                <div className="mb-4 grid grid-cols-2 gap-3">
                  <Summary label="Pieces received" value={`${quantity(receivedPieces)} pieces`} />
                  <Summary label="Received weight" value={`${quantity(receivedWeight)} kg`} />
                  <Summary label="Returned pieces" value={receivedRecord?.returnedItems ? `${quantity(receivedRecord.returnedPieces)} pieces` : "0 pieces"} />
                  <Summary label="Delivery entries" value={String(deliveries.length)} />
                </div>
                <h3 className="mb-2 text-sm font-semibold text-[#405579]">Delivery entries</h3>
                <EntryTable empty="No received entries for this job order." headers={["Date", "DC number", "Pieces", "Weight (kg)"]} rows={deliveries.map((entry) => [displayDate(entry.date), entry.dcNumber || "â€”", quantity(entry.pieces), quantity(entry.weightKg)])} />
                {receivedRecord?.returnedItems && receivedRecord.returnedReason && <p className="mt-3 text-xs text-[#5B6B8A]">Return reason: {receivedRecord.returnedReason}</p>}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-[#5B6B8A]">{label}</dt><dd className="mt-1 text-sm font-medium text-[#173A8A]">{value}</dd></div>;
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-[#F5F7FF] p-3"><p className="text-xs text-[#5B6B8A]">{label}</p><p className="mt-1 break-words text-sm font-semibold text-[#173A8A]">{value}</p></div>;
}

function EntryTable({ headers, rows, empty }: { headers: string[]; rows: string[][]; empty: string }) {
  return rows.length ? (
    <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="text-[#5B6B8A]"><tr>{headers.map((header) => <th key={header} className="border-b border-[#E8EDFA] px-2 py-2 font-medium">{header}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index} className="border-b border-[#E8EDFA] last:border-0">{row.map((cell, cellIndex) => <td key={cellIndex} className="px-2 py-2 text-[#405579]">{cell}</td>)}</tr>)}</tbody></table></div>
  ) : <p className="rounded-lg bg-[#F8FAFF] px-3 py-4 text-sm text-[#5B6B8A]">{empty}</p>;
}
