import { useEffect, useMemo, useState } from "react";
import { readStitchingInventoryRecords, type StitchingDeliveryEntry, type StitchingQuantityEntry } from "@frontend/api/stitching.api";
import type { StitchingJobOrder } from "@shared/stitching";
import { Card, CardContent } from "@frontend/components/ui/card";

type WorkRecord = {
  piNumber: string;
  articleNumber: string;
  color: string;
  date: string;
  quantity: number;
  targetQuantity: number;
  weight: number;
  vendorName: string;
  jobOrderNumber: string;
};

export function StitchingReport() {
  const [piNumber, setPiNumber] = useState("");
  const [articleNumber, setArticleNumber] = useState("");
  const [color, setColor] = useState("");
  const [orders, setOrders] = useState<StitchingJobOrder[]>([]);
  const [issuedRecords, setIssuedRecords] = useState<WorkRecord[]>([]);
  const [deliveredRecords, setDeliveredRecords] = useState<WorkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void readStitchingInventoryRecords()
      .then(({ orders: jobOrders, vouchers, received }) => {
        if (!active) return;
        setOrders(jobOrders);
        const byNumber = new Map(jobOrders.map((order) => [order.jobOrderNumber, order]));
        const voucherByNumber = new Map(vouchers.map((voucher) => [voucher.jobOrderNumber, voucher]));
        const issuedPiecesFor = (order: StitchingJobOrder, voucher: (typeof vouchers)[number]) => {
          const quantityEntries = voucher.quantityEntries ?? [];
          if (quantityEntries.length) return quantityEntries.reduce((sum, entry) => sum + (Number(entry.quantity) || 0), 0);
          if (order.quantityUnit === "meters") {
            const consumption = Number(voucher.consumptionValue ?? order.consumptionValue) || 0;
            const meters = Number(voucher.meterTotal) || (voucher.meterEntries ?? []).reduce((sum, entry) => sum + (Number(entry.meters) || 0), 0);
            return Number(voucher.estimatedPieces) || meters * consumption;
          }
          return Number(voucher.quantityTotal) || Number(voucher.quantity) || 0;
        };
        const fromEntry = (order: StitchingJobOrder, entry: StitchingQuantityEntry, target: number): WorkRecord => ({
          piNumber: order.piNumber,
          articleNumber: order.articleNumber,
          color: order.color,
          date: String(entry.date || order.createdAt).slice(0, 10),
          quantity: Number(entry.quantity) || 0,
          targetQuantity: Math.max(0, target),
          weight: Number(entry.weightKg) || 0,
          vendorName: order.unitName,
          jobOrderNumber: order.jobOrderNumber,
        });
        const issued = vouchers.flatMap((voucher) => {
          const order = byNumber.get(voucher.jobOrderNumber);
          if (!order) return [];
          const consumption = Number(voucher.consumptionValue ?? order.consumptionValue) || 0;
          const target = order.quantityUnit === "meters"
            ? Number(order.itemCount) * consumption
            : Number(order.itemCount);
          if (voucher.quantityEntries?.length) return voucher.quantityEntries.map((entry) => fromEntry(order, entry, target));
          if (order.quantityUnit === "meters" && voucher.meterEntries?.length && consumption > 0) {
            return voucher.meterEntries.map((entry) => fromEntry(order, {
              date: entry.date || voucher.issuedAt || order.createdAt,
              quantity: (Number(entry.meters) || 0) * consumption,
              weightKg: entry.weightKg,
            }, target));
          }
          const total = issuedPiecesFor(order, voucher);
          return total > 0 ? [fromEntry(order, {
            date: voucher.issuedAt || order.createdAt,
            quantity: total,
            weightKg: voucher.weightKg,
          }, target || total)] : [];
        });
        const delivered = received.flatMap((record) => {
          const order = byNumber.get(record.jobOrderNumber);
          const voucher = voucherByNumber.get(record.jobOrderNumber);
          if (!order || order.issueStatus !== "issued" || !voucher) return [];
          const target = issuedPiecesFor(order, voucher);
          if (!(target > 0)) return [];
          return (record.deliveries ?? []).map((entry: StitchingDeliveryEntry) => ({
            piNumber: order.piNumber,
            articleNumber: order.articleNumber,
            color: order.color,
            date: String(entry.date || order.createdAt).slice(0, 10),
            quantity: Number(entry.pieces) || 0,
            targetQuantity: target,
            weight: Number(entry.weightKg) || 0,
            vendorName: order.unitName,
            jobOrderNumber: order.jobOrderNumber,
          }));
        });
        setIssuedRecords(issued);
        setDeliveredRecords(delivered);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load stitching records.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filterRecords = (records: WorkRecord[]) => records.filter((record) =>
    record.piNumber.toLowerCase().includes(piNumber.trim().toLowerCase()) &&
    record.articleNumber.toLowerCase().includes(articleNumber.trim().toLowerCase()) &&
    record.color.toLowerCase().includes(color.trim().toLowerCase()),
  );
  const issued = useMemo(() => filterRecords(issuedRecords), [piNumber, articleNumber, color]);
  const delivered = useMemo(() => filterRecords(deliveredRecords), [piNumber, articleNumber, color]);
  const allRecords = [...issuedRecords, ...deliveredRecords];
  const suggestions = {
    piNumber: [...new Set(allRecords.map((record) => record.piNumber).filter(Boolean))],
    articleNumber: [...new Set(allRecords.map((record) => record.articleNumber).filter(Boolean))],
    color: [...new Set(allRecords.map((record) => record.color).filter(Boolean))],
  };

  return (
    <main className="mx-auto w-[99%] max-w-none space-y-6 py-5">
      <header>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#173A8A]">Report</h2>
        <p className="mt-1 text-sm text-[#5B6B8A]">Search stitching work issued to vendors and delivered back. Select a job order to view its status.</p>
      </header>

      {error && <p role="alert" className="rounded-xl bg-[#FFF0F0] px-4 py-3 text-sm text-[#9B2525]">{error}</p>}
      {loading && <p className="text-sm text-[#5B6B8A]">Loading stitching records…</p>}

      <Card className="rounded-2xl border-[#DCE5FF] bg-white shadow-sm">
        <CardContent className="p-5">
          <div className="grid gap-4 md:grid-cols-3">
            <SearchField label="PI number" value={piNumber} onChange={setPiNumber} placeholder="e.g. PI-24018" suggestions={suggestions.piNumber} />
            <SearchField label="Article number" value={articleNumber} onChange={setArticleNumber} placeholder="e.g. AE-1042" suggestions={suggestions.articleNumber} />
            <SearchField label="Color" value={color} onChange={setColor} placeholder="e.g. Navy Blue" suggestions={suggestions.color} />
          </div>
        </CardContent>
      </Card>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <ReportTable title="Issued" records={issued} />
        <ReportTable title="Delivered" records={delivered} />
      </div>
    </main>
  );
}

function SearchField({ label, value, onChange, placeholder, suggestions }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; suggestions: string[] }) {
  const id = `stitching-report-${label.toLowerCase().replaceAll(" ", "-")}`;
  const listId = `${id}-suggestions`;
  return <label htmlFor={id} className="block text-sm font-medium text-[#405579]">{label}<input id={id} list={listId} autoComplete="off" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5FF] bg-white px-3 text-sm text-[#173A8A] outline-none transition placeholder:text-[#94A3BF] focus:border-[#6B88D6] focus:ring-2 focus:ring-[#E3EAFF]" /><datalist id={listId}>{suggestions.map((suggestion) => <option key={suggestion} value={suggestion} />)}</datalist></label>;
}

function ReportTable({ title, records }: { title: string; records: WorkRecord[] }) {
  const isIssued = title === "Issued";
  return (
    <Card className="rounded-2xl border-[#DCE5FF] bg-white shadow-sm">
      <CardContent className="p-0">
        <div className="border-b border-[#DCE5FF] px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-[#173A8A]">{title}</h3>
              <p className="mt-1 text-xs text-[#5B6B8A]">{records.length} {records.length === 1 ? "record" : "records"}</p>
            </div>
            <QuantitySummary title={title} records={records} />
          </div>
        </div>
        <table className="w-full table-fixed text-left text-xs sm:text-sm">
            <colgroup><col className="w-[13%]" /><col className="w-[22%]" /><col className="w-[24%]" /><col className="w-[12%]" /><col className="w-[12%]" />{!isIssued && <col className="w-[17%]" />}</colgroup>
            <thead className="bg-[#FAFBFF] text-[10px] uppercase tracking-wide text-[#5B6B8A] sm:text-xs"><tr className="border-b border-[#E8EDFA]"><th className="break-words px-2 py-3 font-medium sm:px-3">Date</th><th className="break-words px-2 py-3 font-medium sm:px-3">Job-order number</th><th className="break-words px-2 py-3 font-medium sm:px-3">Vendor name</th><th className="break-words px-1 py-3 text-right font-medium sm:px-2">Quantity</th><th className="break-words px-1 py-3 text-right font-medium sm:px-2">Weight (kg)</th>{!isIssued && <th className="break-words px-2 py-3 text-right font-medium sm:px-3">Pieces to receive</th>}</tr></thead>
            <tbody>{records.length ? records.map((record, index) => {
              const remaining = Math.max(0, record.targetQuantity - record.quantity);
              const statusUrl = `/stitching/inventory/${encodeURIComponent(record.articleNumber)}?jobOrder=${encodeURIComponent(record.jobOrderNumber)}`;
              return <tr key={`${record.jobOrderNumber}-${record.date}-${index}`} className="border-b border-[#E8EDFA] last:border-0"><td className="break-words px-2 py-3 text-[#405579] sm:px-3">{new Date(`${record.date}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</td><td className="break-words px-2 py-3 font-medium text-[#3459A6] sm:px-3"><button type="button" onClick={() => window.location.assign(statusUrl)} aria-label={`Open status for job order ${record.jobOrderNumber}`} className="cursor-pointer rounded-sm text-left text-[#3459A6] underline decoration-[#9AAEDB] underline-offset-2 hover:text-[#173A8A] hover:decoration-[#173A8A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173A8A]">{record.jobOrderNumber}</button></td><td className="break-words px-2 py-3 font-medium text-[#173A8A] sm:px-3"><a href={`/stitching/vendor/${encodeURIComponent(record.vendorName)}`} aria-label={`Open history for vendor ${record.vendorName}`} className="rounded-sm underline decoration-[#AABBE1] underline-offset-2 hover:text-[#102A70] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173A8A]">{record.vendorName}</a></td><td className="break-words px-1 py-3 text-right text-[#405579] sm:px-2">{record.quantity.toLocaleString("en-IN")}</td><td className="break-words px-1 py-3 text-right text-[#405579] sm:px-2">{record.weight.toFixed(1)}</td>{!isIssued && <td className="break-words px-2 py-3 text-right font-medium text-[#405579] sm:px-3">{remaining.toLocaleString("en-IN")} pcs</td>}</tr>;
            }) : <tr><td colSpan={isIssued ? 5 : 6} className="px-2 py-10 text-center text-sm text-[#71809D]">No {title.toLowerCase()} records match these filters.</td></tr>}</tbody>
          </table>
      </CardContent>
    </Card>
  );
}

function QuantitySummary({ title, records }: { title: string; records: WorkRecord[] }) {
  const actual = records.reduce((total, record) => total + record.quantity, 0);
  const target = records.reduce((total, record) => total + record.targetQuantity, 0);
  const action = title === "Issued" ? "issued" : "delivered";
  return <span className="shrink-0 rounded-full bg-[#F1F5FF] px-3 py-1.5 text-[11px] font-semibold text-[#3459A6] sm:text-xs" aria-label={`${actual} ${action} out of ${target} ${title === "Issued" ? "needed" : "issued"} pieces`}>{actual.toLocaleString("en-IN")} / {target.toLocaleString("en-IN")} pcs {action}</span>;
}
