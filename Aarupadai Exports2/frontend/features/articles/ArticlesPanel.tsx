import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { DEPARTMENT_LINKS } from "@shared/routes";
import { Button } from "@frontend/components/ui/button";
import {
  createArticleRow,
  deleteArticleRow,
  fetchArticleData,
  updateArticleRow,
} from "@frontend/api/articles.api";
import { articleColors, type ArticleData, type ArticleRow, type ArticleTableKey } from "@shared/articles";
import { ARTICLE_TABLE_CONFIGS } from "./config";
import { DataTableCard } from "./DataTableCard";

const EMPTY_DATA: ArticleData = { articles: [], requirements: [], stock: [] };

export function ArticlesPanel() {
  const [data, setData] = useState<ArticleData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<{ table: ArticleTableKey; row: ArticleRow | null } | null>(
    null,
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await fetchArticleData());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load article tables.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(table: ArticleTableKey, row: ArticleRow, editing: boolean) {
    setBusy(true);
    setError("");
    setNotice("");
    const config = ARTICLE_TABLE_CONFIGS[table];
    const originalKey = editor?.row?.[config.key];
    const values = Object.fromEntries(
      config.fields.map((field) => [
        field.key,
        field.type === "number" ? Number(row[field.key]) : String(row[field.key] ?? "").trim(),
      ]),
    );
    if (table === "articles") {
      values["colors"] = JSON.stringify(articleColors(editor?.row?.["colors"]));
    }
    try {
      if (editing) {
        await updateArticleRow(table, String(originalKey), values);
      } else {
        await createArticleRow(table, values);
      }
      setEditor(null);
      setNotice(`${config.singular} ${editing ? "updated" : "added"}.`);
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this row.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(table: ArticleTableKey, row: ArticleRow) {
    const config = ARTICLE_TABLE_CONFIGS[table];
    if (
      !window.confirm(
        `Delete ${String(row[config.key])}? Related requirement and stock rows may also be removed.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await deleteArticleRow(table, String(row[config.key]));
      setNotice(`${config.singular} deleted.`);
      await load();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete this row.");
    } finally {
      setBusy(false);
    }
  }

  async function addArticleColor(row: ArticleRow, color: string) {
    const colors = articleColors(row["colors"]);
    if (colors.some((existing) => existing.toLocaleLowerCase() === color.toLocaleLowerCase())) {
      setError(`The color “${color}” is already listed for this article.`);
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await updateArticleRow("articles", String(row["article_no"]), {
        article_name: String(row["article_name"] ?? ""),
        category: String(row["category"] ?? ""),
        fabric_type: String(row["fabric_type"] ?? ""),
        consumption_value: Number(row["consumption_value"]) || 0,
        colors: JSON.stringify([...colors, color]),
      });
      setNotice(`Color “${color}” added to ${String(row["article_no"])}.`);
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not add this color.");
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
          <p className="mt-1 text-sm text-[#5B6B8A]">
            Manage articles, requirements, and stock stored in the database.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Departments" className="hidden items-center gap-1 sm:flex">
            {DEPARTMENT_LINKS.map((item) => {
              const active = item.to === "/articles";
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-[#173A8A] text-white"
                      : "text-[#5B6B8A] hover:bg-[#F1F5FF] hover:text-[#173A8A]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <Button
            variant="outline"
            className="border-[#DCE5FF] text-[#173A8A]"
            onClick={() => void load()}
            disabled={loading || busy}
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        </div>
      </header>
      {error && (
        <p role="alert" className="rounded-lg bg-[#FFF0F0] px-4 py-3 text-sm text-[#9B2525]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg bg-[#EDF7EF] px-4 py-3 text-sm text-[#287344]">
          {notice}
        </p>
      )}
      {loading ? (
        <p className="py-10 text-center text-sm text-[#5B6B8A]">Loading tables…</p>
      ) : (
        (Object.keys(ARTICLE_TABLE_CONFIGS) as ArticleTableKey[]).map((table) => (
          <DataTableCard
            key={table}
            table={table}
            rows={data[table]}
            articleOptions={data.articles}
            busy={busy}
            onAdd={() => setEditor({ table, row: null })}
            onEdit={(row) => setEditor({ table, row })}
            onDelete={(row) => void remove(table, row)}
            onAddColor={addArticleColor}
            editor={editor?.table === table ? editor : null}
            onCancel={() => setEditor(null)}
            onSave={(row, editing) => void save(table, row, editing)}
          />
        ))
      )}
    </main>
  );
}

