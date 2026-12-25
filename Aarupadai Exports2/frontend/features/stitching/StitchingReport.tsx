import { useMemo, useState } from "react";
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

const issuedRecords: WorkRecord[] = [
  { piNumber: "PI-24018", articleNumber: "AE-1042", color: "Navy Blue", date: "2025-02-12", quantity: 240, targetQuantity: 300, weight: 18.6, vendorName: "Sri Murugan Stitching", jobOrderNumber: "JO-25041" },
  { piNumber: "PI-24018", articleNumber: "AE-1042", color: "Navy Blue", date: "2025-02-14", quantity: 160, targetQuantity: 200, weight: 12.4, vendorName: "Lakshmi Garments", jobOrderNumber: "JO-25048" },
  { piNumber: "PI-24022", articleNumber: "AE-1088", color: "Maroon", date: "2025-02-16", quantity: 320, targetQuantity: 400, weight: 24.8, vendorName: "Sri Murugan Stitching", jobOrderNumber: "JO-25055" },
  { piNumber: "PI-24031", articleNumber: "AE-1105", color: "Black", date: "2025-02-18", quantity: 200, targetQuantity: 250, weight: 15.2, vendorName: "Kannan Fashions", jobOrderNumber: "JO-25062" },
];

const deliveredRecords: WorkRecord[] = [
  { piNumber: "PI-24018", articleNumber: "AE-1042", color: "Navy Blue", date: "2025-02-19", quantity: 220, targetQuantity: 240, weight: 17.1, vendorName: "Sri Murugan Stitching", jobOrderNumber: "JO-25041" },
  { piNumber: "PI-24018", articleNumber: "AE-1042", color: "Navy Blue", date: "2025-02-20", quantity: 140, targetQuantity: 160, weight: 10.9, vendorName: "Lakshmi Garments", jobOrderNumber: "JO-25048" },
  { piNumber: "PI-24022", articleNumber: "AE-1088", color: "Maroon", date: "2025-02-22", quantity: 300, targetQuantity: 320, weight: 23.2, vendorName: "Sri Murugan Stitching", jobOrderNumber: "JO-25055" },
  { piNumber: "PI-24031", articleNumber: "AE-1105", color: "Black", date: "2025-02-24", quantity: 180, targetQuantity: 200, weight: 13.7, vendorName: "Kannan Fashions", jobOrderNumber: "JO-25062" },
];

export function StitchingReport() {
  const [piNumber, setPiNumber] = useState("");
  const [articleNumber, setArticleNumber] = useState("");
  const [color, setColor] = useState("");

  const filterRecords = (records: WorkRecord[]) => records.filter((record) =>
    record.piNumber.toLowerCase().includes(piNumber.trim().toLowerCase()) &&
    record.articleNumber.toLowerCase().includes(articleNumber.trim().toLowerCase()) &&
    record.color.toLowerCase().includes(color.trim().toLowerCase()),
  );
  const issued = useMemo(() => filterRecords(issuedRecords), [piNumber, articleNumber, color]);
  const delivered = useMemo(() => filterRecords(deliveredRecords), [piNumber, articleNumber, color]);
  const suggestions = {
    piNumber: [...new Set([...issuedRecords, ...deliveredRecords].map((record) => record.piNumber))],
    articleNumber: [...new Set([...issuedRecords, ...deliveredRecords].map((record) => record.articleNumber))],
    color: [...new Set([...issuedRecords, ...deliveredRecords].map((record) => record.color))],
  };

  return (
    <main className="mx-auto w-[99%] max-w-none space-y-6 py-5">
      <header>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#173A8A]">Report</h2>
        <p className="mt-1 text-sm text-[#5B6B8A]">Search stitching work issued to vendors and delivered back.</p>
      </header>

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
            <colgroup><col className="w-[13%]" /><col className="w-[22%]" /><col className="w-[24%]" /><col className="w-[12%]" /><col className="w-[12%]" /><col className="w-[17%]" /></colgroup>
            <thead className="bg-[#FAFBFF] text-[10px] uppercase tracking-wide text-[#5B6B8A] sm:text-xs"><tr className="border-b border-[#E8EDFA]"><th className="break-words px-2 py-3 font-medium sm:px-3">Date</th><th className="break-words px-2 py-3 font-medium sm:px-3">Job-order number</th><th className="break-words px-2 py-3 font-medium sm:px-3">Vendor name</th><th className="break-words px-1 py-3 text-right font-medium sm:px-2">Quantity</th><th className="break-words px-1 py-3 text-right font-medium sm:px-2">Weight (kg)</th><th className="break-words px-2 py-3 text-right font-medium sm:px-3">{isIssued ? "Pieces to issue" : "Pieces to receive"}</th></tr></thead>
            <tbody>{records.length ? records.map((record, index) => {
              const remaining = Math.max(0, record.targetQuantity - record.quantity);
              return <tr key={`${record.jobOrderNumber}-${record.date}-${index}`} className="border-b border-[#E8EDFA] last:border-0"><td className="break-words px-2 py-3 text-[#405579] sm:px-3">{new Date(`${record.date}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</td><td className="break-words px-2 py-3 font-medium text-[#3459A6] sm:px-3">{record.jobOrderNumber}</td><td className="break-words px-2 py-3 font-medium text-[#173A8A] sm:px-3">{record.vendorName}</td><td className="break-words px-1 py-3 text-right text-[#405579] sm:px-2">{record.quantity.toLocaleString("en-IN")}</td><td className="break-words px-1 py-3 text-right text-[#405579] sm:px-2">{record.weight.toFixed(1)}</td><td className="break-words px-2 py-3 text-right font-medium text-[#405579] sm:px-3">{remaining.toLocaleString("en-IN")} pcs</td></tr>;
            }) : <tr><td colSpan={6} className="px-2 py-10 text-center text-sm text-[#71809D]">No {title.toLowerCase()} records match these filters.</td></tr>}</tbody>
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
