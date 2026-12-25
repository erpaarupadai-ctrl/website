import { useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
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
  onAddColor,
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
  onAddColor: (row: ArticleRow, color: string) => Promise<void>;
  editor: { table: ArticleTableKey; row: ArticleRow | null } | null;
  onCancel: () => void;
  onSave: (row: ArticleRow, editing: boolean) => void;
}) {
  const config = ARTICLE_TABLE_CONFIGS[table];
  const [colorArticle, setColorArticle] = useState("");
  const [colorValue, setColorValue] = useState("");
  const [savingColor, setSavingColor] = useState(false);

  async function saveColor(row: ArticleRow) {
    const color = colorValue.trim();
    if (!color) return;
    setSavingColor(true);
    try {
      await onAddColor(row, color);
      setColorValue("");
      setColorArticle("");
    } finally {
      setSavingColor(false);
    }
  }

  return (
    <Card className="border-[#DCE5FF] shadow-sm">
      <CardContent className="p-0 sm:p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5FF] px-5 py-4">
          <div>
            <h2 className="font-semibold text-[#173A8A]">{config.title}</h2>
            <p className="mt-1 text-xs text-[#5B6B8A]">{config.note}</p>
          </div>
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
                <th className="px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={String(row[config.key])}
                  className="border-b border-[#DCE5FF] odd:bg-white even:bg-[#F6F8FC]"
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
                        <button
                          type="button"
                          aria-label={`Add color to ${String(row["article_no"])}`}
                          onClick={() => { setColorArticle(String(row["article_no"])); setColorValue(""); }}
                          disabled={busy || savingColor}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#DCE5FF] text-[#173A8A] hover:bg-[#F1F5FF] disabled:opacity-50"
                        ><Plus className="h-4 w-4" /></button>
                        {colorArticle === String(row["article_no"]) && (
                          <form className="flex basis-full items-center gap-1.5 pt-1" onSubmit={(event) => { event.preventDefault(); void saveColor(row); }}>
                            <input autoFocus value={colorValue} onChange={(event) => setColorValue(event.target.value)} placeholder="Enter color" aria-label="Color name" className="h-9 min-w-0 flex-1 rounded-md border border-[#DCE5FF] px-2 text-sm outline-none focus:border-[#6B88D6]" />
                            <button type="submit" aria-label="Save color" disabled={!colorValue.trim() || savingColor} className="flex h-9 w-9 items-center justify-center rounded-md bg-[#173A8A] text-white disabled:opacity-50"><Check className="h-4 w-4" /></button>
                            <button type="button" aria-label="Cancel adding color" onClick={() => { setColorArticle(""); setColorValue(""); }} className="flex h-9 w-9 items-center justify-center rounded-md border border-[#DCE5FF] text-[#5B6B8A]"><X className="h-4 w-4" /></button>
                          </form>
                        )}
                      </div>
                    </td>
                  )}
                  <td className="whitespace-nowrap px-3 py-2.5">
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
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={config.fields.length + (table === "articles" ? 2 : 1)}
                    className="px-4 py-8 text-center text-[#5B6B8A]"
                  >
                    No rows yet. Add the first one above.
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

