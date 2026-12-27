import { useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@frontend/components/ui/button";
import { Card, CardContent } from "@frontend/components/ui/card";
import { articleColors, type ArticleRow, type ArticleTableKey } from "@shared/articles";
import { ARTICLE_TABLE_CONFIGS } from "./config";
import { EditorForm } from "./EditorForm";

export function DataTableCard({
  table,
  rows,
  articleOptions,
  busy,
  onAdd,
  onEdit,
  onDelete,
  editor,
  onCancel,
  onSave,
}: {
  table: ArticleTableKey;
  rows: ArticleRow[];
  articleOptions: ArticleRow[];
  busy: boolean;
  onAdd: () => void;
  onEdit: (row: ArticleRow) => void;
  onDelete: (row: ArticleRow) => void;
  editor: { table: ArticleTableKey; row: ArticleRow | null } | null;
  onCancel: () => void;
  onSave: (row: ArticleRow, editing: boolean) => void;
}) {
  const config = ARTICLE_TABLE_CONFIGS[table];
  const [search, setSearch] = useState("");
  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return rows;
    return rows.filter((row) => {
      const values = [...config.fields.map((field) => row[field.key]), ...(table === "articles" ? [articleColors(row["colors"]).join(" ")] : [])];
      return values.some((value) => String(value ?? "").toLocaleLowerCase().includes(query));
    });
  }, [articleColors, config.fields, rows, search, table]);
  return (
    <Card className="border-[#DCE5FF] shadow-sm">
      <CardContent className="p-0 sm:p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5FF] px-5 py-4">
          <label className="relative min-w-56 flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71809D]" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${config.title.toLocaleLowerCase()}...`} aria-label={`Search ${config.title.toLocaleLowerCase()}`} className="h-10 w-full rounded-lg border border-[#DCE5FF] bg-white pl-9 pr-3 text-sm text-[#24364F] outline-none placeholder:text-[#71809D] focus:border-[#173A8A] focus:ring-2 focus:ring-[#173A8A]/10" />
          </label>
          <Button className="bg-[#173A8A] hover:bg-[#102A70]" onClick={onAdd} disabled={busy}>
            <Plus className="h-4 w-4" /> Add {config.singular}
          </Button>
        </div>
        {editor && (
          <EditorForm
            table={table}
            row={editor.row}
            articleOptions={articleOptions}
            busy={busy}
            onCancel={onCancel}
            onSave={onSave}
          />
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-[#1C7C72] text-white">
              <tr>
                {config.fields.map((field) => (
                  <th key={field.key} className="px-3 py-3 font-semibold">
                    {field.label}
                    {field.key === config.key && (
                      <span className="block text-[10px] font-normal opacity-80">unique ID</span>
                    )}
                  </th>
                ))}
                {table === "articles" && <th className="px-3 py-3 font-semibold">Color</th>}
                {table !== "articles" && <th className="px-3 py-3">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => (
                <tr
                  key={String(row[config.key])}
                  onClick={table === "articles" ? () => window.location.assign(`/articles/view/${encodeURIComponent(String(row["article_no"]))}`) : undefined}
                  onKeyDown={table === "articles" ? (event) => { if (event.key === "Enter" || event.key === " ") window.location.assign(`/articles/view/${encodeURIComponent(String(row["article_no"]))}`); } : undefined}
                  role={table === "articles" ? "link" : undefined}
                  tabIndex={table === "articles" ? 0 : undefined}
                  className={`border-b border-[#DCE5FF] odd:bg-white even:bg-[#F6F8FC] ${table === "articles" ? "cursor-pointer hover:bg-[#EEF3FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#173A8A]" : ""}`}
                >
                  {config.fields.map((field) => (
                    <td key={field.key} className="px-3 py-2.5 text-[#24364F]">
                      {String(row[field.key] ?? "")}
                    </td>
                  ))}
                  {table === "articles" && (
                    <td className="min-w-48 px-3 py-2.5 text-[#24364F]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {articleColors(row["colors"]).map((color) => (
                          <span key={color} className="rounded-full bg-[#EDF1FF] px-2.5 py-1 text-xs font-medium text-[#173A8A]">{color}</span>
                        ))}
                      </div>
                    </td>
                  )}
                  {table !== "articles" && <td className="whitespace-nowrap px-3 py-2.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-[#173A8A]"
                      onClick={() => onEdit(row)}
                      disabled={busy}
                      aria-label={`Edit ${String(row[config.key])}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-[#9B2525]"
                      onClick={() => onDelete(row)}
                      disabled={busy}
                      aria-label={`Delete ${String(row[config.key])}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>}
                </tr>
              ))}
              {filteredRows.length === 0 && (
                <tr>
                  <td
                    colSpan={config.fields.length + (table === "articles" ? 2 : 1)}
                    className="px-4 py-8 text-center text-[#5B6B8A]"
                  >
                    {rows.length === 0 ? "No rows yet. Add the first one above." : "No matching rows found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

