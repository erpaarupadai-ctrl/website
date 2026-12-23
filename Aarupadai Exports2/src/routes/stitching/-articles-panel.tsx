import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type ArticleRow = Record<string, string | number>;
type ArticleData = { articles: ArticleRow[]; requirements: ArticleRow[]; stock: ArticleRow[] };
type TableKey = keyof ArticleData;
type Field = { key: string; label: string; type?: "text" | "number" | "date" | "article"; min?: number; step?: string };
type TableConfig = { title: string; note: string; key: string; fields: Field[] };

const TABLES: Record<TableKey, TableConfig> = {
  articles: {
    title: "Articles",
    note: "One row for each fabric or product.",
    key: "article_no",
    fields: [
      { key: "article_no", label: "Article number" },
      { key: "article_name", label: "Article name" },
      { key: "category", label: "Category" },
      { key: "fabric_type", label: "Fabric type" },
    ],
  },
  requirements: {
    title: "Requirements",
    note: "Materials and requirements for each article.",
    key: "req_id",
    fields: [
      { key: "req_id", label: "Requirement ID" },
      { key: "article_no", label: "Article number", type: "article" },
      { key: "product", label: "Product" },
      { key: "quality", label: "Quality" },
      { key: "qty_per_piece", label: "Quantity per piece" },
      { key: "rate", label: "Rate (₹)", type: "number", min: 0, step: "0.01" },
      { key: "note", label: "Note" },
    ],
  },
  stock: {
    title: "Stock",
    note: "Existing stock by article, colour, size, and godown.",
    key: "stock_id",
    fields: [
      { key: "stock_id", label: "Stock ID" },
      { key: "article_no", label: "Article number", type: "article" },
      { key: "colour", label: "Colour" },
      { key: "size", label: "Size" },
      { key: "qty_in_stock", label: "Quantity in stock", type: "number", min: 0, step: "0.01" },
      { key: "godown", label: "Godown" },
      { key: "last_updated", label: "Last updated", type: "date" },
    ],
  },
};

const EMPTY_DATA: ArticleData = { articles: [], requirements: [], stock: [] };
const SINGULAR: Record<TableKey, string> = { articles: "article", requirements: "requirement", stock: "stock item" };

export function ArticlesPanel() {
  const [data, setData] = useState<ArticleData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<{ table: TableKey; row: ArticleRow | null } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/articles", { cache: "no-store" });
      const result = (await response.json()) as ArticleData & { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not load article tables.");
      setData(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load article tables.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => void load(), [load]);

  async function save(table: TableKey, row: ArticleRow, editing: boolean) {
    setBusy(true);
    setError("");
    setNotice("");
    const config = TABLES[table];
    const originalKey = editor?.row?.[config.key];
    const values = Object.fromEntries(config.fields.map((field) => [
      field.key,
      field.type === "number" ? Number(row[field.key]) : String(row[field.key] ?? "").trim(),
    ]));
    try {
      const endpoint = `/api/articles/${table}${editing ? `/${encodeURIComponent(String(originalKey))}` : ""}`;
      const response = await fetch(endpoint, {
        method: editing ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not save this row.");
      setEditor(null);
      setNotice(`${SINGULAR[table]} ${editing ? "updated" : "added"}.`);
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this row.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(table: TableKey, row: ArticleRow) {
    const config = TABLES[table];
    if (!window.confirm(`Delete ${String(row[config.key])}? Related requirement and stock rows may also be removed.`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/articles/${table}/${encodeURIComponent(String(row[config.key]))}`, { method: "DELETE" });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not delete this row.");
      setNotice(`${SINGULAR[table]} deleted.`);
      await load();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete this row.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-[1600px] space-y-5 p-5 sm:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#5B6B8A]">Aarupadai Exports</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#173A8A]">Articles</h1>
          <p className="mt-1 text-sm text-[#5B6B8A]">Manage articles, requirements, and stock stored in the database.</p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/stitching" className="rounded-md border border-[#DCE5FF] px-4 py-2 text-sm font-medium text-[#173A8A] hover:bg-[#F4F7FF]">Back to Stitching</a>
          <Button variant="outline" className="border-[#DCE5FF] text-[#173A8A]" onClick={() => void load()} disabled={loading || busy}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        </div>
      </header>
      {error && <p role="alert" className="rounded-lg bg-[#FFF0F0] px-4 py-3 text-sm text-[#9B2525]">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-[#EDF7EF] px-4 py-3 text-sm text-[#287344]">{notice}</p>}
      {loading ? <p className="py-10 text-center text-sm text-[#5B6B8A]">Loading tables…</p> : (
        (Object.keys(TABLES) as TableKey[]).map((table) => (
          <DataTableCard
            key={table}
            table={table}
            rows={data[table]}
            articleOptions={data.articles}
            busy={busy}
            onAdd={() => setEditor({ table, row: null })}
            onEdit={(row) => setEditor({ table, row })}
            onDelete={(row) => void remove(table, row)}
            editor={editor?.table === table ? editor : null}
            onCancel={() => setEditor(null)}
            onSave={(row, editing) => void save(table, row, editing)}
          />
        ))
      )}
    </main>
  );
}

function DataTableCard({
  table, rows, articleOptions, busy, onAdd, onEdit, onDelete, editor, onCancel, onSave,
}: {
  table: TableKey;
  rows: ArticleRow[];
  articleOptions: ArticleRow[];
  busy: boolean;
  onAdd: () => void;
  onEdit: (row: ArticleRow) => void;
  onDelete: (row: ArticleRow) => void;
  editor: { table: TableKey; row: ArticleRow | null } | null;
  onCancel: () => void;
  onSave: (row: ArticleRow, editing: boolean) => void;
}) {
  const config = TABLES[table];
  return (
    <Card className="border-[#DCE5FF] shadow-sm">
      <CardContent className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5FF] px-5 py-4">
          <div><h2 className="font-semibold text-[#173A8A]">{config.title}</h2><p className="mt-1 text-xs text-[#5B6B8A]">{config.note}</p></div>
          <Button className="bg-[#173A8A] hover:bg-[#102A70]" onClick={onAdd} disabled={busy}><Plus className="h-4 w-4" /> Add {SINGULAR[table]}</Button>
        </div>
        {editor && <EditorForm table={table} row={editor.row} articleOptions={articleOptions} busy={busy} onCancel={onCancel} onSave={onSave} />}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-[#1C7C72] text-white"><tr>{config.fields.map((field) => <th key={field.key} className="px-3 py-3 font-semibold">{field.label}{field.key === config.key && <span className="block text-[10px] font-normal opacity-80">unique ID</span>}</th>)}<th className="px-3 py-3">Actions</th></tr></thead>
            <tbody>
              {rows.map((row) => <tr key={String(row[config.key])} className="border-b border-[#DCE5FF] odd:bg-white even:bg-[#F6F8FC]">
                {config.fields.map((field) => <td key={field.key} className="px-3 py-2.5 text-[#24364F]">{String(row[field.key] ?? "")}</td>)}
                <td className="whitespace-nowrap px-3 py-2.5">
                  <Button size="sm" variant="ghost" className="text-[#173A8A]" onClick={() => onEdit(row)} disabled={busy} aria-label={`Edit ${String(row[config.key])}`}><Pencil className="h-4 w-4" /></Button>
                  <Button size="sm" variant="ghost" className="text-[#9B2525]" onClick={() => onDelete(row)} disabled={busy} aria-label={`Delete ${String(row[config.key])}`}><Trash2 className="h-4 w-4" /></Button>
                </td>
              </tr>)}
              {rows.length === 0 && <tr><td colSpan={config.fields.length + 1} className="px-4 py-8 text-center text-[#5B6B8A]">No rows yet. Add the first one above.</td></tr>}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function EditorForm({ table, row, articleOptions, busy, onCancel, onSave }: {
  table: TableKey;
  row: ArticleRow | null;
  articleOptions: ArticleRow[];
  busy: boolean;
  onCancel: () => void;
  onSave: (row: ArticleRow, editing: boolean) => void;
}) {
  const config = TABLES[table];
  const [values, setValues] = useState<ArticleRow>(() =>
    Object.fromEntries(config.fields.map((field) => [field.key, row?.[field.key] ?? (field.type === "number" ? 0 : "")])),
  );
  return (
    <form className="border-b border-[#DCE5FF] bg-[#F8FAFF] p-5" onSubmit={(event) => { event.preventDefault(); onSave(values, Boolean(row)); }}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {config.fields.map((field) => (
          <label key={field.key} className="text-xs font-medium text-[#405579]">
            {field.label}
            {field.type === "article" ? (
              <select required className="mt-1 block h-10 w-full rounded-md border border-[#DCE5FF] bg-white px-3 text-sm text-[#173A8A]" value={String(values[field.key] ?? "")} onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}>
                <option value="">Choose article</option>{articleOptions.map((article) => <option key={String(article["article_no"])} value={String(article["article_no"])}>{article["article_no"]} · {article["article_name"]}</option>)}
              </select>
            ) : <input required type={field.type || "text"} min={field.min} step={field.step} readOnly={Boolean(row) && field.key === config.key} className="mt-1 block h-10 w-full rounded-md border border-[#DCE5FF] bg-white px-3 text-sm text-[#173A8A] read-only:bg-[#EDF1FF]" value={String(values[field.key] ?? "")} onChange={(event) => setValues({ ...values, [field.key]: event.target.value })} />}
          </label>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}><X className="h-4 w-4" /> Cancel</Button>
        <Button type="submit" className="bg-[#173A8A] hover:bg-[#102A70]" disabled={busy}>{busy ? "Saving…" : row ? "Save changes" : "Create row"}</Button>
      </div>
    </form>
  );
}
