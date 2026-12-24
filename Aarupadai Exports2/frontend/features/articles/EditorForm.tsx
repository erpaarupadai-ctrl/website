import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@frontend/components/ui/button";
import type { ArticleRow, ArticleTableKey } from "@shared/articles";
import { ARTICLE_TABLE_CONFIGS } from "./config";

export function EditorForm({
  table,
  row,
  articleOptions,
  busy,
  onCancel,
  onSave,
}: {
  table: ArticleTableKey;
  row: ArticleRow | null;
  articleOptions: ArticleRow[];
  busy: boolean;
  onCancel: () => void;
  onSave: (row: ArticleRow, editing: boolean) => void;
}) {
  const config = ARTICLE_TABLE_CONFIGS[table];
  const [values, setValues] = useState<ArticleRow>(() =>
    Object.fromEntries(
      config.fields.map((field) => [
        field.key,
        row?.[field.key] ?? (field.type === "number" ? 0 : ""),
      ]),
    ),
  );

  return (
    <form
      className="border-b border-[#DCE5FF] bg-[#F8FAFF] p-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(values, Boolean(row));
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {config.fields.map((field) => (
          <label key={field.key} className="text-xs font-medium text-[#405579]">
            {field.label}
            {field.type === "article" ? (
              <select
                required
                className="mt-1 block h-10 w-full rounded-md border border-[#DCE5FF] bg-white px-3 text-sm text-[#173A8A]"
                value={String(values[field.key] ?? "")}
                onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
              >
                <option value="">Choose article</option>
                {articleOptions.map((article) => (
                  <option
                    key={String(article["article_no"])}
                    value={String(article["article_no"])}
                  >
                    {article["article_no"]} · {article["article_name"]}
                  </option>
                ))}
              </select>
            ) : (
              <input
                required={!field.optional}
                type={field.type || "text"}
                min={field.min}
                step={field.step}
                readOnly={Boolean(row) && field.key === config.key}
                className="mt-1 block h-10 w-full rounded-md border border-[#DCE5FF] bg-white px-3 text-sm text-[#173A8A] read-only:bg-[#EDF1FF]"
                value={String(values[field.key] ?? "")}
                onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
              />
            )}
          </label>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          <X className="h-4 w-4" /> Cancel
        </Button>
        <Button type="submit" className="bg-[#173A8A] hover:bg-[#102A70]" disabled={busy}>
          {busy ? "Saving…" : row ? "Save changes" : "Create row"}
        </Button>
      </div>
    </form>
  );
}

