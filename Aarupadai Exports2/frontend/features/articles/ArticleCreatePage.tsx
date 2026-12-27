import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Plus } from "lucide-react";
import { createArticleRow, fetchArticleData } from "@frontend/api/articles.api";
import { articleColors, type ArticleRow, type ArticleTableKey } from "@shared/articles";
import { Button } from "@frontend/components/ui/button";
import { ARTICLE_TABLE_CONFIGS } from "./config";
import { ArticleSearchInput } from "./ArticleSearchInput";

const SECTIONS: { key: ArticleTableKey; label: string; path: string }[] = [
  { key: "articles", label: "Articles", path: "/articles" },
  { key: "requirements", label: "Requirements", path: "/articles/requirements" },
  { key: "stock", label: "Stocks", path: "/articles/stock" },
];
const blank = (table: ArticleTableKey): ArticleRow => Object.fromEntries(ARTICLE_TABLE_CONFIGS[table].fields.map((field) => [field.key, field.type === "number" ? "0" : ""]));

export function ArticleCreatePage({ table }: { table: ArticleTableKey }) {
  const config = ARTICLE_TABLE_CONFIGS[table];
  const [rows, setRows] = useState<ArticleRow[]>([blank(table)]);
  const [articleOptions, setArticleOptions] = useState<ArticleRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { void fetchArticleData().then((data) => setArticleOptions(data.articles)).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Could not load articles.")); }, []);

  function update(index: number, key: string, value: string) { setRows((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row)); }
  function appendRow() { setRows((current) => [...current, blank(table)]); }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const nonempty = rows.filter((row) => config.fields.some((field) => String(row[field.key] ?? "").trim() && !(field.type === "number" && Number(row[field.key]) === 0)));
    try {
      for (const row of nonempty) {
        const values = Object.fromEntries(config.fields.map((field) => [field.key, field.type === "number" ? Number(row[field.key]) : String(row[field.key] ?? "").trim()]));
        if (table === "articles") values["colors"] = JSON.stringify(articleColors(row["colors"]));
        await createArticleRow(table, values);
      }
      window.location.assign(table === "articles" ? "/articles" : `/articles/${table}`);
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Could not save these rows."); }
    finally { setSaving(false); }
  }

  return <main className="min-h-screen bg-[#F7F9FF] text-[#173A8A] md:grid md:grid-cols-[250px_minmax(0,1fr)]">
    <aside className="border-r border-[#DCE5FF] bg-white p-3 md:min-h-screen"><div className="mb-6 flex h-14 items-center gap-3 px-2"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#173A8A] text-sm font-bold text-white">AE</span><span className="text-sm font-semibold">Aarupadai Exports</span></div><nav className="flex gap-2 overflow-x-auto md:flex-col" aria-label="Article sections">{SECTIONS.map((item) => <Link key={item.key} to={item.path} className="rounded-lg px-4 py-3 text-sm font-medium text-[#405579] hover:bg-[#F1F5FF]">{item.label}</Link>)}</nav></aside>
    <section className="min-w-0 p-4 sm:p-6 lg:p-8"><Link to={table === "articles" ? "/articles" : `/articles/${table}`} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-[#5B6B8A]"><ArrowLeft className="h-4 w-4" /> Back to {config.title}</Link><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold">Add {config.singular}</h1><p className="mt-1 text-sm text-[#5B6B8A]">Fill several rows, then save them together.</p></div><Button type="button" variant="outline" onClick={appendRow} className="border-[#DCE5FF] text-[#173A8A]"><Plus className="h-4 w-4" /> Add row</Button></div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-[#FFF0F0] px-4 py-3 text-sm text-[#9B2525]">{error}</p>}
      <form onSubmit={(event) => void submit(event)}><div className="overflow-x-auto rounded-2xl border border-[#DCE5FF] bg-white shadow-sm"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-[#1C7C72] text-white"><tr><th className="px-3 py-3">#</th>{config.fields.map((field) => <th key={field.key} className="px-3 py-3">{field.label}</th>)}{table === "articles" && <th className="px-3 py-3">Colors</th>}</tr></thead><tbody>{rows.map((row, index) => <tr key={index} className="border-t border-[#DCE5FF] odd:bg-white even:bg-[#F6F8FC]"><td className="px-3 py-2.5">{index + 1}</td>{config.fields.map((field) => <td key={field.key} className="px-2 py-2"><Cell field={field} value={String(row[field.key] ?? "")} articleOptions={articleOptions} onChange={(value) => update(index, field.key, value)} onEnter={() => { if (index === rows.length - 1) appendRow(); }} /></td>)}{table === "articles" && <td className="px-2 py-2"><input aria-label="Colors separated by commas" placeholder="maroon, pink" value={String(row["colors"] ?? "")} onChange={(event) => update(index, "colors", event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && index === rows.length - 1) { event.preventDefault(); appendRow(); } }} className="h-9 w-full rounded-md border border-[#DCE5FF] bg-white px-2" /></td>}</tr>)}</tbody></table></div><div className="mt-4 flex justify-end"><Button type="submit" className="bg-[#173A8A] hover:bg-[#102A70]" disabled={saving}>{saving ? "Saving…" : `Save ${rows.length} rows`}</Button></div></form>
    </section>
  </main>;
}

function Cell({ field, value, articleOptions, onChange, onEnter }: { field: (typeof ARTICLE_TABLE_CONFIGS)[ArticleTableKey]["fields"][number]; value: string; articleOptions: ArticleRow[]; onChange: (value: string) => void; onEnter: () => void }) {
  const className = "h-9 w-full rounded-md border border-[#DCE5FF] bg-white px-2 text-sm text-[#173A8A]";
  const handleKey = (event: React.KeyboardEvent) => { if (event.key === "Enter") { event.preventDefault(); onEnter(); } };
  if (field.type === "article") return <ArticleSearchInput value={value} options={articleOptions} onChange={onChange} onEnter={onEnter} className={`${className} placeholder:text-[#71809D]`} />;
  return <input required={!field.optional} type={field.type || "text"} min={field.min} step={field.step} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={handleKey} className={className} />;
}
