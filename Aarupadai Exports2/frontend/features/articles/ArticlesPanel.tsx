import { useCallback, useEffect, useState } from "react";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { Button } from "@frontend/components/ui/button";
import { createArticleRow, deleteArticleRow, fetchArticleData, updateArticleRow } from "@frontend/api/articles.api";
import { articleColors, type ArticleData, type ArticleRow, type ArticleTableKey } from "@shared/articles";
import { ARTICLE_TABLE_CONFIGS } from "./config";
import { DataTableCard } from "./DataTableCard";

const EMPTY_DATA: ArticleData = { articles: [], requirements: [], stock: [] };
const SECTIONS: { key: ArticleTableKey; label: string; path: string }[] = [
  { key: "articles", label: "Articles", path: "/articles" },
  { key: "requirements", label: "Requirements", path: "/articles/requirements" },
  { key: "stock", label: "Stocks", path: "/articles/stock" },
];
const CONTRACTORS_SECTION = { label: "Contractors", path: "/contractors" };

export function ArticlesPanel({ table = "articles" }: { table?: ArticleTableKey }) {
  const [data, setData] = useState<ArticleData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<ArticleRow | null>(null);
  const config = ARTICLE_TABLE_CONFIGS[table];
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const ownPath = table === "articles" ? "/articles" : table === "requirements" ? "/articles/requirements" : "/articles/stock";

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await fetchArticleData()); }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Could not load article tables."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (pathname !== ownPath) return <Outlet />;

  async function save(row: ArticleRow) {
    setBusy(true); setError(""); setNotice("");
    const values = Object.fromEntries(config.fields.map((field) => [field.key, field.type === "number" ? Number(row[field.key]) : String(row[field.key] ?? "").trim()]));
    if (table === "articles") values["colors"] = JSON.stringify(articleColors(editor?.["colors"]));
    try {
      await updateArticleRow(table, String(editor?.[config.key]), values);
      setEditor(null); setNotice(`${config.singular} updated.`); await load();
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Could not save this row."); }
    finally { setBusy(false); }
  }

  async function remove(row: ArticleRow) {
    if (!window.confirm(`Delete ${String(row[config.key])}? Related requirement and stock rows may also be removed.`)) return;
    setBusy(true); setError(""); setNotice("");
    try { await deleteArticleRow(table, String(row[config.key])); setNotice(`${config.singular} deleted.`); await load(); }
    catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : "Could not delete this row."); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-[#F7F9FF] text-[#173A8A] md:grid md:grid-cols-[250px_minmax(0,1fr)]">
    <aside className="border-r border-[#DCE5FF] bg-white p-3 md:min-h-screen">
      <div className="mb-6 flex h-14 items-center gap-3 px-2"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#173A8A] text-sm font-bold text-white">AE</span><span className="text-sm font-semibold">Aarupadai Exports</span></div>
      <nav className="flex gap-2 overflow-x-auto md:flex-col" aria-label="Article sections">
        {SECTIONS.map((item) => <Link key={item.key} to={item.path} aria-current={item.key === table ? "page" : undefined} className={`rounded-lg px-4 py-3 text-sm font-medium ${item.key === table ? "bg-[#173A8A] text-white" : "text-[#405579] hover:bg-[#F1F5FF]"}`}>{item.label}</Link>)}
        <Link to={CONTRACTORS_SECTION.path} aria-current={pathname === CONTRACTORS_SECTION.path ? "page" : undefined} className={`rounded-lg px-4 py-3 text-sm font-medium ${pathname === CONTRACTORS_SECTION.path ? "bg-[#173A8A] text-white" : "text-[#405579] hover:bg-[#F1F5FF]"}`}>{CONTRACTORS_SECTION.label}</Link>
      </nav>
    </aside>
    <section className="min-w-0 p-4 sm:p-6 lg:p-8">
      <header className="mb-6 flex justify-end"><Button variant="outline" className="border-[#DCE5FF] text-[#173A8A]" onClick={() => void load()} disabled={loading || busy}><RefreshCw className="h-4 w-4" /> Refresh</Button></header>
      {error && <p role="alert" className="mb-4 rounded-lg bg-[#FFF0F0] px-4 py-3 text-sm text-[#9B2525]">{error}</p>}{notice && <p role="status" className="mb-4 rounded-lg bg-[#EDF7EF] px-4 py-3 text-sm text-[#287344]">{notice}</p>}
      {loading ? <p className="py-10 text-center text-sm text-[#5B6B8A]">Loading table…</p> : <DataTableCard table={table} rows={data[table]} articleOptions={data.articles} busy={busy} onAdd={() => window.location.assign(`/articles/create/${table}`)} onEdit={setEditor} onDelete={(row) => void remove(row)} editor={editor ? { table, row: editor } : null} onCancel={() => setEditor(null)} onSave={(row) => void save(row)} />}
    </section>
  </main>;
}
