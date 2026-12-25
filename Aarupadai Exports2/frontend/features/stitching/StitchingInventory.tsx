import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Search } from "lucide-react";
import { API_PATHS } from "@shared/api";
import type { ArticleData, ArticleRow } from "@shared/articles";
import type { StitchingJobOrder } from "@shared/stitching";
import { Card, CardContent } from "@frontend/components/ui/card";
import { apiFetch } from "@frontend/api/client";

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

const INVENTORY_CACHE_KEY = "ae_stitching_inventory_cache_v1";

function localRows<T>(...keys: string[]): T[] {
  for (const key of keys) {
    try {
      const value = JSON.parse(window.localStorage.getItem(key) ?? "null") as unknown;
      if (Array.isArray(value)) return value as T[];
    } catch {
      // Try the next known browser storage key.
    }
  }
  return [];
}

function cachedInventory(): InventoryData | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(INVENTORY_CACHE_KEY) ?? "null") as InventoryData | null;
    return value && Array.isArray(value.orders) ? value : null;
  } catch {
    return null;
  }
}

async function loadInventoryData(): Promise<{ data: InventoryData; source: string }> {
  const [articleResult, orderResult, voucherResult, receivedResult] = await Promise.allSettled([
    apiFetch<ArticleData>(API_PATHS.articles),
    apiFetch<StitchingJobOrder[]>(API_PATHS.stitchingJobOrders),
    apiFetch<StitchingVoucher[]>(API_PATHS.stitchingVouchers),
    apiFetch<ReceivedRecord[]>(API_PATHS.stitchingReceived),
  ]);
  const cached = cachedInventory();
  const articleData = articleResult.status === "fulfilled"
    ? articleResult.value
    : cached?.articleData ?? { articles: [], requirements: [], stock: [] };
  const orders = orderResult.status === "fulfilled"
    ? orderResult.value
    : localRows<StitchingJobOrder>("ae_stitching_local_job_orders_v1", "ae_stitching_job_orders_v1").length
      ? localRows<StitchingJobOrder>("ae_stitching_local_job_orders_v1", "ae_stitching_job_orders_v1")
      : cached?.orders ?? [];
  const vouchers = voucherResult.status === "fulfilled"
    ? voucherResult.value
    : localRows<StitchingVoucher>("ae_stitching_local_vouchers_v1", "ae_stitching_piece_issued_vouchers_v1").length
      ? localRows<StitchingVoucher>("ae_stitching_local_vouchers_v1", "ae_stitching_piece_issued_vouchers_v1")
      : cached?.vouchers ?? [];
  const received = receivedResult.status === "fulfilled"
    ? receivedResult.value
    : localRows<ReceivedRecord>("ae_stitching_local_received_v1", "ae_stitching_job_order_deliveries_v1").length
      ? localRows<ReceivedRecord>("ae_stitching_local_received_v1", "ae_stitching_job_order_deliveries_v1")
      : cached?.received ?? [];
  const data = { articleData, orders, vouchers, received };
  const complete = [articleResult, orderResult, voucherResult, receivedResult].every((result) => result.status === "fulfilled");
  if (complete) {
    try { window.localStorage.setItem(INVENTORY_CACHE_KEY, JSON.stringify(data)); } catch { /* Cache is optional. */ }
  }
  return {
    data,
    source: complete
      ? "Inventory refreshed from the database."
      : "Database is unavailable. Showing saved browser data where available; reload this page to retry.",
  };
}

function useInventoryData() {
  const [data, setData] = useState<InventoryData>({ articleData: { articles: [], requirements: [], stock: [] }, orders: [], vouchers: [], received: [] });
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await loadInventoryData();
      setData(result.data);
      setSource(result.source);
    } catch (reason) {
      setSource(reason instanceof Error ? reason.message : "Could not load inventory data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return { ...data, loading, source };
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
  const navigate = useNavigate();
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
            <p role="status" className={`text-sm ${source.startsWith("Inventory refreshed") ? "text-[#287344]" : "text-[#8A5700]"}`}>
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
                {articles.map((article) => (
                  <tr
                    key={article.articleNumber}
                    tabIndex={0}
                    role="link"
                    aria-label={`Open inventory details for article ${article.articleNumber}`}
                    onClick={() => void navigate({ to: "/stitching/inventory/$articleNumber", params: { articleNumber: article.articleNumber } })}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        void navigate({ to: "/stitching/inventory/$articleNumber", params: { articleNumber: article.articleNumber } });
                      }
                    }}
                    className="cursor-pointer border-b border-[#E8EDFA] hover:bg-[#F5F7FF] focus:bg-[#F1F5FF] focus:outline-none"
                  >
                    <td className="px-5 py-3 font-semibold text-[#173A8A]"><span className="hover:underline">{article.articleNumber}</span>
                    </td>
                    <td className="px-4 py-3 text-[#405579]">{article.articleName}</td>
                    <td className="px-4 py-3 text-[#405579]">{article.colors}</td>
                    <td className="px-4 py-3 text-[#405579]">{article.sizes}</td>
                    <td className="px-4 py-3 text-right text-[#405579]">{article.jobOrderCount}</td>
                    <td className="px-5 py-3 text-right text-[#405579]">{quantity(article.pieces)}</td>
                  </tr>
                ))}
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
