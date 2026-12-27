import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { fetchArticleData } from "@frontend/api/articles.api";
import { articleColors, type ArticleData, type ArticleRow, type ArticleTableKey } from "@shared/articles";
import { ARTICLE_TABLE_CONFIGS } from "./config";

const SECTIONS = [
  { label: "Articles", to: "/articles" },
  { label: "Requirements", to: "/articles/requirements" },
  { label: "Stocks", to: "/articles/stock" },
];

export function ArticleDetailPage({ articleNumber }: { articleNumber: string }) {
  const [data, setData] = useState<ArticleData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void fetchArticleData().then(setData).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Could not load article history."));
  }, []);

  const article = data?.articles.find((row) => String(row["article_no"]) === articleNumber);
  const requirements = data?.requirements.filter((row) => String(row["article_no"]) === articleNumber) ?? [];
  const stock = data?.stock.filter((row) => String(row["article_no"]) === articleNumber) ?? [];

  return <main className="min-h-screen bg-[#F7F9FF] text-[#173A8A] md:grid md:grid-cols-[250px_minmax(0,1fr)]">
    <aside className="border-r border-[#DCE5FF] bg-white p-3 md:min-h-screen"><div className="mb-6 flex h-14 items-center gap-3 px-2"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#173A8A] text-sm font-bold text-white">AE</span><span className="text-sm font-semibold">Aarupadai Exports</span></div><nav className="flex gap-2 overflow-x-auto md:flex-col" aria-label="Article sections">{SECTIONS.map((section) => <Link key={section.to} to={section.to} className="rounded-lg px-4 py-3 text-sm font-medium text-[#405579] hover:bg-[#F1F5FF]">{section.label}</Link>)}</nav></aside>
    <section className="min-w-0 p-4 sm:p-6 lg:p-8">
      <Link to="/articles" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-[#5B6B8A]"><ArrowLeft className="h-4 w-4" /> Back to Articles</Link>
      {error && <p role="alert" className="rounded-xl bg-[#FFF0F0] p-4 text-sm text-[#9B2525]">{error}</p>}
      {!data && !error && <p className="py-10 text-center text-sm text-[#5B6B8A]">Loading article history…</p>}
      {data && !article && <p className="rounded-xl border border-[#DCE5FF] bg-white p-5 text-sm text-[#5B6B8A]">Article {articleNumber} was not found.</p>}
      {article && <div className="space-y-5">
        <header><p className="text-sm font-medium text-[#5B6B8A]">Article history and details</p><h1 className="mt-1 text-2xl font-semibold">{String(article["article_name"] ?? articleNumber)}</h1><p className="mt-1 text-sm text-[#5B6B8A]">{articleNumber}</p></header>
        <section className="rounded-2xl border border-[#DCE5FF] bg-white p-5 shadow-sm"><h2 className="font-semibold">Article details</h2><dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[
          ["Article number", article["article_no"]], ["Article name", article["article_name"]], ["Category", article["category"]], ["Fabric type", article["fabric_type"]], ["Consumption value", article["consumption_value"]], ["Colors", articleColors(article["colors"]).join(", ") || "—"],
        ].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-[#F7F9FF] p-3"><dt className="text-xs text-[#5B6B8A]">{label}</dt><dd className="mt-1 font-semibold">{String(value ?? "—")}</dd></div>)}</dl></section>
        <HistoryTable table="requirements" rows={requirements} />
        <HistoryTable table="stock" rows={stock} />
      </div>}
    </section>
  </main>;
}

function HistoryTable({ table, rows }: { table: ArticleTableKey; rows: ArticleRow[] }) {
  const config = ARTICLE_TABLE_CONFIGS[table];
  return <section className="overflow-hidden rounded-2xl border border-[#DCE5FF] bg-white shadow-sm"><div className="border-b border-[#DCE5FF] px-5 py-4"><h2 className="font-semibold">{config.title} history</h2><p className="mt-1 text-xs text-[#5B6B8A]">All {rows.length} {config.title.toLocaleLowerCase()} records linked to this article.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-[#1C7C72] text-white"><tr>{config.fields.map((field) => <th key={field.key} className="px-3 py-3">{field.label}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={String(row[config.key] ?? index)} className="border-t border-[#DCE5FF] odd:bg-white even:bg-[#F6F8FC]">{config.fields.map((field) => <td key={field.key} className="px-3 py-3 text-[#24364F]">{String(row[field.key] ?? "—")}</td>)}</tr>)}{rows.length === 0 && <tr><td colSpan={config.fields.length} className="px-4 py-8 text-center text-[#5B6B8A]">No {config.title.toLocaleLowerCase()} records for this article.</td></tr>}</tbody></table></div></section>;
}
