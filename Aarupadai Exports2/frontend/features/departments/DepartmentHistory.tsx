import { useEffect, useState } from "react";
import { ArrowLeft, ClipboardCheck, PackageCheck } from "lucide-react";
import type { DepartmentExport, CheckingShift, PackingDay } from "@shared/department-sheets";
import { fetchDepartmentExport, fetchDepartmentExports } from "@frontend/api/department-exports.api";

type Department = DepartmentExport["department"];

export function DepartmentHistory({ department, reportId }: { department?: Department; reportId?: string } = {}) {
  const [records, setRecords] = useState<DepartmentExport[]>([]);
  const [selected, setSelected] = useState<DepartmentExport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const checking = department === "checking";
  const title = department ? (checking ? "Checking sheet history" : "Packing sheet history") : "History";
  const basePath = checking ? "/checking" : "/packing";
  const Icon = checking ? ClipboardCheck : PackageCheck;

  useEffect(() => {
    let active = true;
    setLoading(true);
    const load = async () => {
      const local = readLocalExports().filter((item) => !department || item.department === department);
      if (reportId) {
        try { return [await fetchDepartmentExport(reportId)]; }
        catch { return local.filter((item) => item.id === reportId); }
      }
      try {
        const remote = await fetchDepartmentExports(department);
        const byId = new Map([...local, ...remote].map((item) => [item.id, item]));
        return [...byId.values()].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
      } catch { return local; }
    };
    void load().then((items) => {
      if (!active) return;
      const filtered = items.filter((item) => !department || item.department === department);
      setRecords(filtered);
      setSelected(reportId ? filtered[0] ?? null : null);
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "Could not load export history.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [department, reportId]);

  return (
    <main className="min-h-screen bg-[#F7F9FF] px-4 py-5 text-[#173A8A] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            {department && <a href={basePath} className="mb-2 inline-flex items-center gap-2 text-sm font-medium text-[#5B6B8A] hover:text-[#173A8A]"><ArrowLeft className="h-4 w-4" /> Back to {checking ? "Checking" : "Packing"}</a>}
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8EFFF]"><Icon className="h-5 w-5" /></span><h1 className="text-2xl font-semibold">{reportId ? "Export details" : title}</h1></div>
            <p className="mt-1 text-sm text-[#5B6B8A]">Saved reports created when you export a sheet.</p>
          </div>
          {reportId && <a href={`${basePath}/history`} className="rounded-lg border border-[#DCE5FF] bg-white px-4 py-2 text-sm font-medium">View all history</a>}
        </header>

        {error && <p role="alert" className="rounded-xl bg-[#FFF0F0] px-4 py-3 text-sm text-red-700">{error}</p>}
        {loading ? <p className="rounded-2xl border border-[#DCE5FF] bg-white p-6 text-sm text-[#5B6B8A]">Loading export history…</p> : reportId ? (
          selected ? <ExportDetail record={selected} /> : <EmptyState message="This export could not be found." />
        ) : records.length ? (
          <div className="overflow-hidden rounded-2xl border border-[#DCE5FF] bg-white shadow-sm">
            <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm">
              {!department && <><thead className="bg-[#173A8A] text-white"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Contractor name</th><th className="px-4 py-3">Team lead name</th><th className="px-4 py-3">Pieces checking/packed</th></tr></thead><tbody>{records.map((record) => {
                const summary = summarize(record);
                const detailPath = `${record.department}/history/${encodeURIComponent(record.id)}`;
                return <tr key={record.id} role="link" tabIndex={0} onClick={() => window.location.assign(`/${detailPath}`)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") window.location.assign(`/${detailPath}`); }} className="cursor-pointer border-t border-[#E4EAF8] hover:bg-[#F7F9FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#173A8A]"><td className="px-4 py-3">{formatDate(record.createdAt)}</td><td className="px-4 py-3">{summary.contractor || "—"}</td><td className="px-4 py-3">{summary.lead || "—"}</td><td className="px-4 py-3">{summary.total} {record.department === "checking" ? "pieces" : "packets"}</td></tr>;
              })}</tbody></>}
              {department && <>
              <thead className="bg-[#173A8A] text-white"><tr><th className="px-4 py-3">Exported</th><th className="px-4 py-3">Report ID</th><th className="px-4 py-3">{checking ? "Contractor" : "Team lead"}</th><th className="px-4 py-3">People</th><th className="px-4 py-3">{checking ? "Pieces checked" : "Packets"}</th><th className="px-4 py-3">Open</th></tr></thead>
              <tbody>{records.map((record) => {
                const summary = summarize(record);
                const detailPath = `${basePath}/history/${encodeURIComponent(record.id)}`;
                return <tr key={record.id} role="link" tabIndex={0} onClick={() => window.location.assign(detailPath)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") window.location.assign(detailPath); }} className="cursor-pointer border-t border-[#E4EAF8] hover:bg-[#F7F9FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#173A8A]"><td className="px-4 py-3">{formatDate(record.createdAt)}</td><td className="px-4 py-3 font-semibold">{record.id}</td><td className="px-4 py-3">{summary.lead || "—"}</td><td className="px-4 py-3">{summary.people}</td><td className="px-4 py-3">{summary.total}</td><td className="px-4 py-3"><a className="font-semibold underline underline-offset-2" href={detailPath}>View report</a></td></tr>;
              })}</tbody>
              </>}
            </table></div>
          </div>
        ) : <EmptyState message="No exports saved yet. Export a sheet to add it here." />}
      </div>
    </main>
  );
}

function readLocalExports(): DepartmentExport[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem("ae-department-exports-v1") ?? "[]");
    return Array.isArray(value) ? value as DepartmentExport[] : [];
  } catch { return []; }
}

function summarize(record: DepartmentExport) {
  if (record.department === "checking") {
    const payload = record.payload as CheckingShift;
    return { contractor: payload.setup.con, lead: payload.setup.lead, people: payload.people.length, total: payload.people.reduce((sum, person) => sum + person.entries.reduce((entrySum, entry) => entrySum + entry.pcs, 0), 0) };
  }
  const payload = record.payload as PackingDay;
  return { contractor: payload.contractor ?? "", lead: payload.lead, people: payload.people.length, total: payload.people.reduce((sum, person) => sum + person.entries.reduce((entrySum, entry) => entrySum + entry.n, 0), 0) };
}

function ExportDetail({ record }: { record: DepartmentExport }) {
  const date = formatDate(record.createdAt);
  if (record.department === "checking") {
    const shift = record.payload as CheckingShift;
    const total = summarize(record).total;
    const entryRows = shift.people.flatMap((person, index) => person.entries.map((entry) => [formatDate(new Date(entry.ts).toISOString()), person.name || `Person ${index + 1}`, entry.po || "—", entry.art, String(entry.pcs)]));
    return <section className="space-y-5 rounded-2xl border border-[#DCE5FF] bg-white p-5 shadow-sm sm:p-6"><div><p className="text-sm text-[#5B6B8A]">{date}</p><h2 className="mt-1 text-xl font-semibold">Checking report · {record.id}</h2></div><dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Contractor", shift.setup.con], ["Team lead", shift.setup.lead || "—"], ["Shift", `${shift.setup.shift} hrs`], ["Amount per person", `₹${shift.setup.amt}`], ["People", String(shift.people.length)], ["Pieces checked", String(total)]].map(([label, value]) => <div key={label} className="rounded-xl bg-[#F7F9FF] p-3"><dt className="text-xs text-[#5B6B8A]">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}</dl><HistoryTable headers={["#", "Person", "Entries", "Pieces checked", "Status"]} rows={shift.people.map((person, index) => [String(index + 1), person.name || `Person ${index + 1}`, String(person.entries.length), String(person.entries.reduce((sum, entry) => sum + entry.pcs, 0)), person.quitAt ? "Quit" : "Active"])} /><h3 className="font-semibold">Checked piece entries</h3><HistoryTable headers={["Date", "Person", "PI number", "Article", "Pieces"]} rows={entryRows} /></section>;
  }
  const day = record.payload as PackingDay;
  const total = summarize(record).total;
  const entryRows = day.people.flatMap((person, index) => person.entries.map((entry) => [formatDate(new Date(entry.ts).toISOString()), person.name || `Person ${index + 1}`, entry.pi, entry.art, String(entry.n), `₹${entry.price.toLocaleString("en-IN")}`]));
  return <section className="space-y-5 rounded-2xl border border-[#DCE5FF] bg-white p-5 shadow-sm sm:p-6"><div><p className="text-sm text-[#5B6B8A]">{date}</p><h2 className="mt-1 text-xl font-semibold">Packing report · {record.id}</h2></div><dl className="grid gap-3 sm:grid-cols-3">{[["Team lead", day.lead || "—"], ["People", String(day.people.length)], ["Total packets", String(total)]].map(([label, value]) => <div key={label} className="rounded-xl bg-[#F7F9FF] p-3"><dt className="text-xs text-[#5B6B8A]">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}</dl><HistoryTable headers={["#", "Person", "Entries", "Packets", "Amount to pay"]} rows={day.people.map((person, index) => [String(index + 1), person.name || `Person ${index + 1}`, String(person.entries.length), String(person.entries.reduce((sum, entry) => sum + entry.n, 0)), `₹${person.entries.reduce((sum, entry) => sum + entry.n * entry.price, 0).toLocaleString("en-IN")}`])} /><h3 className="font-semibold">Packed item entries</h3><HistoryTable headers={["Date", "Person", "PI number", "Article", "Packets", "Price / packet"]} rows={entryRows} /></section>;
}

function HistoryTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return <div className="overflow-x-auto rounded-xl border border-[#DCE5FF]"><table className="w-full min-w-[560px] text-left text-sm"><thead className="bg-[#173A8A] text-white"><tr>{headers.map((header) => <th key={header} className="px-3 py-3">{header}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index} className="border-t border-[#E4EAF8]">{row.map((cell, cellIndex) => <td key={cellIndex} className="px-3 py-3">{cell}</td>)}</tr>)}</tbody></table></div>;
}

function EmptyState({ message }: { message: string }) {
  return <div className="rounded-2xl border border-dashed border-[#CBD7F5] bg-white px-5 py-12 text-center text-[#5B6B8A]">{message}</div>;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}
