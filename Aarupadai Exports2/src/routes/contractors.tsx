import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@frontend/components/ui/button";

type Contractor = { id: number; name: string; pricePerPiece: number; category: "checking" | "packing"; createdAt: string; updatedAt: string };

export const Route = createFileRoute("/contractors")({
  head: () => ({ meta: [{ title: "Contractors | Aarupadai Exports" }] }),
  component: ContractorsPage,
});

function ContractorsPage() {
  const [rows, setRows] = useState<Contractor[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<Contractor["category"]>("checking");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true); setError("");
    try { const response = await fetch("/api/contractors", { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not load contractors."); setRows(data as Contractor[]); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load contractors."); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    try { const response = await fetch("/api/contractors", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, pricePerPiece: Number(price), category }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not save contractor."); setName(""); setPrice(""); setNotice("Contractor added."); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save contractor."); }
    finally { setBusy(false); }
  }
  async function remove(row: Contractor) {
    if (!window.confirm(`Delete ${row.name}?`)) return;
    setBusy(true); setError("");
    try { const response = await fetch(`/api/contractors/${row.id}`, { method: "DELETE" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not delete contractor."); setNotice("Contractor deleted."); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete contractor."); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-[#F7F9FF] text-[#173A8A] md:grid md:grid-cols-[250px_minmax(0,1fr)]">
    <aside className="border-r border-[#DCE5FF] bg-white p-3 md:min-h-screen">
      <div className="mb-6 flex h-14 items-center gap-3 px-2"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#173A8A] text-sm font-bold text-white">AE</span><span className="text-sm font-semibold">Aarupadai Exports</span></div>
      <nav className="flex gap-2 overflow-x-auto md:flex-col" aria-label="Sections">
        <Link to="/articles" className="rounded-lg px-4 py-3 text-sm font-medium text-[#405579] hover:bg-[#F1F5FF]">Articles</Link>
        <Link to="/articles/requirements" className="rounded-lg px-4 py-3 text-sm font-medium text-[#405579] hover:bg-[#F1F5FF]">Requirements</Link>
        <Link to="/articles/stock" className="rounded-lg px-4 py-3 text-sm font-medium text-[#405579] hover:bg-[#F1F5FF]">Stocks</Link>
        <Link to="/contractors" aria-current="page" className="rounded-lg bg-[#173A8A] px-4 py-3 text-sm font-medium text-white">Contractors</Link>
      </nav>
    </aside>
    <section className="min-w-0 p-4 sm:p-6 lg:p-8"><div className="mx-auto max-w-6xl space-y-5">
    <header className="flex items-center justify-between"><div><h1 className="text-2xl font-semibold">Contractors</h1><p className="mt-1 text-sm text-[#5B6B8A]">Manage contractor rates for checking and packing.</p></div><Button variant="outline" className="border-[#DCE5FF]" onClick={() => void load()} disabled={busy}><RefreshCw className="h-4 w-4"/>Refresh</Button></header>
    {error && <p role="alert" className="rounded-lg bg-[#FFF0F0] px-4 py-3 text-sm text-[#9B2525]">{error}</p>}{notice && <p role="status" className="rounded-lg bg-[#EDF7EF] px-4 py-3 text-sm text-[#287344]">{notice}</p>}
    <form onSubmit={(event) => void add(event)} className="grid gap-4 rounded-2xl border border-[#DCE5FF] bg-white p-5 shadow-sm sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"><label className="text-sm font-medium">Contractor name<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" className="mt-1 h-11 w-full rounded-lg border border-[#DCE5FF] px-3 font-normal"/></label><label className="text-sm font-medium">Price per piece (₹)<input required type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0.00" className="mt-1 h-11 w-full rounded-lg border border-[#DCE5FF] px-3 font-normal"/></label><label className="text-sm font-medium">Category<select value={category} onChange={(event) => setCategory(event.target.value as Contractor["category"])} className="mt-1 h-11 w-full rounded-lg border border-[#DCE5FF] bg-white px-3 font-normal"><option value="checking">Checking</option><option value="packing">Packing</option></select></label><Button type="submit" disabled={busy} className="h-11 bg-[#173A8A] text-white">Add contractor</Button></form>
    <div className="overflow-hidden rounded-2xl border border-[#DCE5FF] bg-white shadow-sm"><div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="bg-[#173A8A] text-white"><tr><th className="px-4 py-3">Contractor name</th><th className="px-4 py-3">Price per piece</th><th className="px-4 py-3">Category</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="border-t border-[#E4EAF8]"><td className="px-4 py-3 font-medium">{row.name}</td><td className="px-4 py-3">₹{Number(row.pricePerPiece).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td><td className="px-4 py-3 capitalize">{row.category}</td><td className="px-4 py-3 text-right"><button type="button" aria-label={`Delete ${row.name}`} disabled={busy} onClick={() => void remove(row)} className="rounded-md p-2 text-[#5B6B8A] hover:bg-[#FFF0F0] hover:text-[#9B2525]"><Trash2 className="h-4 w-4"/></button></td></tr>)}{!rows.length && <tr><td colSpan={4} className="px-4 py-10 text-center text-[#5B6B8A]">{busy ? "Loading contractors…" : "No contractors yet. Add the first one above."}</td></tr>}</tbody></table></div></div>
    </div></section>
  </main>;
}
