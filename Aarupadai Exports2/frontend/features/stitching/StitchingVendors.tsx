import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { readStitchingInventoryRecords, type StitchingVoucher, type StitchingReceivedRecord } from "@frontend/api/stitching.api";
import type { StitchingJobOrder } from "@shared/stitching";

type Vendor = {
  name: string;
  gst: string;
  pan: string;
  address: string;
  phone: string;
  referredPersonName: string;
  orders: StitchingJobOrder[];
};

type HistoryRow = {
  order: StitchingJobOrder;
  issued: number;
  delivered: number;
};

const norm = (value: string) => value.trim().toLocaleLowerCase();
const qty = (value: number) => value.toLocaleString("en-IN", { maximumFractionDigits: 2 });

function orderQuantityPieces(order: StitchingJobOrder): number {
  const quantity = Number(order.itemCount) || 0;
  if (order.quantityUnit !== "meters") return quantity;
  const piPieces = Number(order.piTotalPieces) || 0;
  const consumption = Number(order.consumptionValue) || 0;
  return piPieces > 0 ? piPieces : consumption > 0 ? quantity * consumption : quantity;
}

const dash = (value: string | undefined) => value?.trim() || "—";

function issuedPieces(order: StitchingJobOrder, voucher?: StitchingVoucher): number {
  if (voucher) {
    const entries = voucher.quantityEntries ?? [];
    if (entries.length) return entries.reduce((sum, entry) => sum + (Number(entry.quantity) || 0), 0);
    if (order.quantityUnit === "meters") {
      const consumption = Number(voucher.consumptionValue ?? order.consumptionValue) || 0;
      const meters = Number(voucher.meterTotal) || (voucher.meterEntries ?? []).reduce((sum, entry) => sum + (Number(entry.meters) || 0), 0);
      return Number(voucher.estimatedPieces) || meters * consumption;
    }
    return Number(voucher.quantityTotal) || Number(voucher.quantity) || 0;
  }
  if (order.issueStatus !== "issued") return 0;
  if (order.quantityUnit === "meters") return (Number(order.itemCount) || 0) * (Number(order.consumptionValue) || 0);
  return Number(order.itemCount) || 0;
}

function deliveredPieces(record?: StitchingReceivedRecord): number {
  return (record?.deliveries ?? []).reduce((sum, entry) => sum + (Number(entry.pieces) || 0), 0);
}

function status(row: HistoryRow): string {
  if (row.delivered > 0 && row.delivered >= row.issued && row.issued > 0) return "Delivered";
  if (row.delivered > 0) return "Partially delivered";
  if (row.issued > 0) return "Issued, awaiting delivery";
  return "Not issued";
}

export function StitchingVendors({ vendorId }: { vendorId?: string }) {
  const [orders, setOrders] = useState<StitchingJobOrder[]>([]);
  const [vouchers, setVouchers] = useState<StitchingVoucher[]>([]);
  const [received, setReceived] = useState<StitchingReceivedRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "job" | "article">("all");
  const [query, setQuery] = useState("");
  const [vendorFilter, setVendorFilter] = useState<"all" | "article" | "pi">("all");
  const [vendorQuery, setVendorQuery] = useState("");

  useEffect(() => {
    let active = true;
    void readStitchingInventoryRecords()
      .then((data) => {
        if (!active) return;
        setOrders(data.orders);
        setVouchers(data.vouchers);
        setReceived(data.received);
      })
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Could not load vendor history."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const vendors = useMemo(() => {
    const byName = new Map<string, Vendor>();
    const newestFirst = [...orders].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    for (const order of newestFirst) {
      const name = order.unitName.trim();
      if (!name) continue;
      const key = norm(name);
      const current = byName.get(key);
      if (current) {
        current.orders.push(order);
        current.gst ||= order.gst;
        current.pan ||= order.pan;
        current.address ||= order.address;
        current.phone ||= order.phone;
        current.referredPersonName ||= order.referredPersonName;
      } else {
        byName.set(key, {
          name,
          gst: order.gst || "",
          pan: order.pan || "",
          address: order.address || "",
          phone: order.phone || "",
          referredPersonName: order.referredPersonName || "",
          orders: [order],
        });
      }
    }
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [orders]);

  const selectedVendor = useMemo(() => {
    if (!vendorId) return null;
    let decoded = vendorId;
    try { decoded = decodeURIComponent(vendorId); } catch { /* Keep the route value as-is. */ }
    return vendors.find((vendor) => norm(vendor.name) === norm(decoded)) ?? null;
  }, [vendorId, vendors]);

  const history = useMemo<HistoryRow[]>(() => {
    if (!selectedVendor) return [];
    const voucherByJob = new Map(vouchers.map((voucher) => [voucher.jobOrderNumber, voucher]));
    const receivedByJob = new Map(received.map((record) => [record.jobOrderNumber, record]));
    return selectedVendor.orders
      .map((order) => ({ order, issued: issuedPieces(order, voucherByJob.get(order.jobOrderNumber)), delivered: deliveredPieces(receivedByJob.get(order.jobOrderNumber)) }))
      .sort((a, b) => String(b.order.createdAt).localeCompare(String(a.order.createdAt)));
  }, [received, selectedVendor, vouchers]);

  const filteredHistory = useMemo(() => {
    const term = norm(query);
    if (filterMode === "all" || !term) return history;
    return history.filter(({ order }) => filterMode === "job"
      ? norm(order.jobOrderNumber).includes(term)
      : `${order.articleNumber} ${order.articleName}`.toLocaleLowerCase().includes(term));
  }, [filterMode, history, query]);

  if (loading) return <div className="min-h-screen bg-[#F7F9FF] p-6 text-center text-sm text-[#5B6B8A]">Loading vendor records…</div>;
  if (error) return <div role="alert" className="m-6 rounded-xl border border-[#F0C9C9] bg-white p-5 text-sm text-[#9B2525]">{error}</div>;

  if (vendorId) {
    if (!selectedVendor) return <section className="min-h-screen bg-[#F7F9FF] p-4 sm:p-7"><button type="button" onClick={() => window.location.assign("/stitching/vendors")} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-[#173A8A]"><ArrowLeft className="h-4 w-4" /> Vendors</button><div className="rounded-2xl border border-[#DCE5FF] bg-white p-6 text-sm text-[#5B6B8A]">Vendor not found in the job order records.</div></section>;

    const issuedTotal = history.reduce((sum, row) => sum + row.issued, 0);
    const deliveredTotal = history.reduce((sum, row) => sum + row.delivered, 0);
    const issuedArticles = new Set(history.filter((row) => row.issued > 0).map((row) => norm(row.order.articleNumber || row.order.articleName))).size;
    const detail = (label: string, value: string) => <div className="rounded-xl bg-[#F7F9FF] p-3"><p className="text-xs text-[#66748F]">{label}</p><p className="mt-1 whitespace-pre-wrap text-sm font-semibold text-[#173A8A]">{dash(value)}</p></div>;

    return <main className="min-h-screen bg-[#F7F9FF] p-4 text-[#173A8A] sm:p-6 lg:p-8">
      <button type="button" onClick={() => window.location.assign("/stitching/vendors")} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-[#173A8A] hover:text-[#102A70]"><ArrowLeft className="h-4 w-4" /> All vendors</button>
      <header className="mb-5"><p className="text-sm text-[#5B6B8A]">Aarupadai Exports · Stitching vendor</p><h1 className="mt-1 text-2xl font-bold">{selectedVendor.name}</h1></header>
      <section className="mb-5 grid gap-3 rounded-2xl border border-[#DCE5FF] border-t-[3px] border-t-[#173A8A] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        {detail("GST number", selectedVendor.gst)}{detail("PAN", selectedVendor.pan)}{detail("Phone number", selectedVendor.phone)}{detail("Address", selectedVendor.address)}{detail("Referred person", selectedVendor.referredPersonName)}
      </section>
      <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[ ["Job orders", history.length], ["Articles issued", issuedArticles], ["Pieces issued", `${qty(issuedTotal)} pcs`], ["Pieces delivered", `${qty(deliveredTotal)} pcs`] ].map(([label, value]) => <div key={String(label)} className="rounded-2xl border border-[#DCE5FF] bg-white p-4 shadow-sm"><p className="text-xs text-[#66748F]">{label}</p><p className="mt-2 text-xl font-bold text-[#173A8A]">{value}</p></div>)}
      </section>
      <section className="overflow-hidden rounded-2xl border border-[#DCE5FF] border-t-[3px] border-t-[#173A8A] bg-white shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3 p-4 sm:p-5"><div><h2 className="text-lg font-bold">Order history</h2><p className="mt-1 text-sm text-[#5B6B8A]">All job orders are listed by default.</p></div><div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"><label className="text-xs font-semibold text-[#5B6B8A]">Filter by<select value={filterMode} onChange={(event) => { setFilterMode(event.target.value as typeof filterMode); setQuery(""); }} className="mt-1 h-10 w-full rounded-lg border border-[#DCE5FF] bg-white px-3 text-sm text-[#173A8A] sm:w-44"><option value="all">All history</option><option value="job">Job order</option><option value="article">Article</option></select></label>{filterMode !== "all" && <label className="text-xs font-semibold text-[#5B6B8A]">Search<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={filterMode === "job" ? "Job order number" : "Article number or name"} className="mt-1 h-10 w-full rounded-lg border border-[#DCE5FF] bg-white px-3 text-sm text-[#173A8A] sm:w-64" /></label>}</div></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[950px] border-collapse text-left text-sm"><thead className="bg-[#173A8A] text-white"><tr>{["Date", "Job order", "PI number", "Article", "Color", "Quantity (pieces)", "Pieces issued", "Pieces delivered", "Status"].map((heading) => <th key={heading} className="whitespace-nowrap px-3 py-3 text-xs font-semibold">{heading}</th>)}</tr></thead><tbody>{filteredHistory.map(({ order, issued, delivered }) => <tr key={order.jobOrderNumber} className="border-b border-[#E5EAF5] last:border-0 even:bg-[#F8FAFD]"><td className="whitespace-nowrap px-3 py-3 text-[#5B6B8A]">{order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</td><td className="px-3 py-3 font-semibold"><a href={`/stitching/inventory/${encodeURIComponent(order.articleNumber)}?jobOrder=${encodeURIComponent(order.jobOrderNumber)}`} className="text-[#173A8A] underline decoration-[#AABBE1] underline-offset-2">{order.jobOrderNumber}</a></td><td className="px-3 py-3">{dash(order.piNumber)}</td><td className="px-3 py-3"><span className="font-medium">{dash(order.articleName)}</span><span className="mt-0.5 block text-xs text-[#66748F]">{dash(order.articleNumber)}</span></td><td className="px-3 py-3">{dash(order.color)}</td><td className="whitespace-nowrap px-3 py-3">{qty(orderQuantityPieces(order))} pcs</td><td className="whitespace-nowrap px-3 py-3">{qty(issued)} pcs</td><td className="whitespace-nowrap px-3 py-3">{qty(delivered)} pcs</td><td className="px-3 py-3"><span className="whitespace-nowrap rounded-full bg-[#EDF1FF] px-2.5 py-1 text-xs font-semibold text-[#173A8A]">{status({ order, issued, delivered })}</span></td></tr>)}{filteredHistory.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-[#66748F]">No job orders match this filter.</td></tr>}</tbody></table></div>
      </section>
    </main>;
  }

  const voucherByJob = new Map(vouchers.map((voucher) => [voucher.jobOrderNumber, voucher]));
  const receivedByJob = new Map(received.map((record) => [record.jobOrderNumber, record]));
  function openVendor(name: string) { window.location.assign(`/stitching/vendor/${encodeURIComponent(name)}`); }
  const listedVendors = vendors.map((vendor) => {
    const term = norm(vendorQuery);
    const matchingOrders = vendorFilter === "all" || !term
      ? vendor.orders
      : vendor.orders.filter((order) => vendorFilter === "article"
        ? norm(`${order.articleNumber} ${order.articleName}`).includes(term)
        : norm(order.piNumber).includes(term));
    return { ...vendor, orders: matchingOrders };
  }).filter((vendor) => vendor.orders.length > 0);

  return <main className="min-h-screen bg-[#F7F9FF] p-4 text-[#173A8A] sm:p-6 lg:p-8">
    <section className="overflow-hidden rounded-2xl border border-[#DCE5FF] border-t-[3px] border-t-[#173A8A] bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <label className="text-xs font-semibold text-[#5B6B8A]">Filter by<select aria-label="Filter vendors by" value={vendorFilter} onChange={(event) => { setVendorFilter(event.target.value as typeof vendorFilter); setVendorQuery(""); }} className="mt-1 h-11 w-full rounded-lg border border-[#DCE5FF] bg-white px-3 text-sm text-[#173A8A] sm:w-48"><option value="all">All vendors</option><option value="article">Article</option><option value="pi">PI number</option></select></label>
        <label className="min-w-0 flex-1 text-xs font-semibold text-[#5B6B8A]">Search<div className="relative mt-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71809D]"/><input aria-label={vendorFilter === "article" ? "Search article number or name" : vendorFilter === "pi" ? "Search PI number" : "Search vendors"} disabled={vendorFilter === "all"} value={vendorQuery} onChange={(event) => setVendorQuery(event.target.value)} placeholder={vendorFilter === "article" ? "Enter article number or name" : vendorFilter === "pi" ? "Enter PI number" : "Select Article or PI number to filter"} className="h-11 w-full rounded-lg border border-[#DCE5FF] bg-white pl-9 pr-3 text-sm text-[#173A8A] placeholder:text-[#8A96AC] disabled:bg-[#F5F7FB] disabled:text-[#8A96AC]" /></div></label>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[1100px] border-collapse text-left text-sm"><thead className="bg-[#173A8A] text-white"><tr>{["Unit name", "GST number", "PAN", "Address", "Phone number", "Referred person", "Job orders", "Articles issued", "Pieces delivered"].map((heading) => <th key={heading} className="whitespace-nowrap px-3 py-3 text-xs font-semibold">{heading}</th>)}</tr></thead><tbody>{listedVendors.map((vendor) => {
        const rows = vendor.orders.map((order) => ({ order, issued: issuedPieces(order, voucherByJob.get(order.jobOrderNumber)), delivered: deliveredPieces(receivedByJob.get(order.jobOrderNumber)) }));
        const articleCount = new Set(rows.filter((row) => row.issued > 0).map((row) => norm(row.order.articleNumber || row.order.articleName))).size;
        const totalDelivered = rows.reduce((sum, row) => sum + row.delivered, 0);
        return <tr key={norm(vendor.name)} role="link" tabIndex={0} aria-label={`Open order history for ${vendor.name}`} onClick={() => openVendor(vendor.name)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openVendor(vendor.name); } }} className="cursor-pointer border-b border-[#E5EAF5] last:border-0 even:bg-[#F8FAFD] hover:bg-[#EDF3FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#173A8A]"><td className="px-3 py-3 font-semibold text-[#173A8A]"><a href={`/stitching/vendor/${encodeURIComponent(vendor.name)}`} onClick={(event) => event.stopPropagation()} className="rounded-sm underline decoration-[#AABBE1] underline-offset-2 hover:text-[#102A70] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173A8A]">{vendor.name}</a></td><td className="px-3 py-3">{dash(vendor.gst)}</td><td className="px-3 py-3">{dash(vendor.pan)}</td><td className="max-w-64 px-3 py-3">{dash(vendor.address)}</td><td className="px-3 py-3">{dash(vendor.phone)}</td><td className="px-3 py-3">{dash(vendor.referredPersonName)}</td><td className="px-3 py-3">{vendor.orders.length}</td><td className="px-3 py-3">{articleCount}</td><td className="whitespace-nowrap px-3 py-3">{qty(totalDelivered)} pcs</td></tr>;
      })}{listedVendors.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-[#66748F]">{vendors.length === 0 ? "Vendor records will appear when a job order is created." : "No vendors match this filter."}</td></tr>}</tbody></table></div>
    </section>
  </main>;
}
