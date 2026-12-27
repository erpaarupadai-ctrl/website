import { useEffect, useMemo, useState } from "react";
import type { ArticleRow } from "@shared/articles";

export function ArticleSearchInput({
  value,
  options,
  onChange,
  onEnter,
  required = true,
  className = "",
}: {
  value: string;
  options: ArticleRow[];
  onChange: (value: string) => void;
  onEnter?: () => void;
  required?: boolean;
  className?: string;
}) {
  const [query, setQuery] = useState(() => {
    const current = options.find((article) => String(article["article_no"]) === value);
    return current ? `${current["article_no"]} · ${current["article_name"]}` : value;
  });
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const current = options.find((article) => String(article["article_no"]) === value);
    if (current) setQuery(`${current["article_no"]} · ${current["article_name"]}`);
    else if (!value) setQuery("");
  }, [options, value]);
  const matches = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return options.filter((article) => !term || `${article["article_no"]} ${article["article_name"]}`.toLocaleLowerCase().includes(term)).slice(0, 8);
  }, [options, query]);

  function choose(article: ArticleRow) {
    const number = String(article["article_no"] ?? "");
    setQuery(`${number} · ${article["article_name"] ?? ""}`);
    onChange(number);
    setOpen(false);
  }

  return <div className="relative">
    <input
      role="combobox"
      aria-expanded={open && matches.length > 0}
      aria-controls="article-search-options"
      aria-autocomplete="list"
      required={required}
      value={query}
      onFocus={() => setOpen(true)}
      onBlur={() => window.setTimeout(() => setOpen(false), 120)}
      onChange={(event) => {
        const next = event.target.value;
        setQuery(next);
        const exact = options.find((article) => `${article["article_no"]} · ${article["article_name"]}`.toLocaleLowerCase() === next.trim().toLocaleLowerCase() || String(article["article_no"]).toLocaleLowerCase() === next.trim().toLocaleLowerCase());
        event.currentTarget.setCustomValidity(!next.trim() || exact ? "" : "Choose an article from the suggestions.");
        onChange(exact ? String(exact["article_no"]) : "");
        setOpen(true);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && open && matches.length) {
          event.preventDefault();
          choose(matches[0]);
        } else if (event.key === "Enter") {
          onEnter?.();
        } else if (event.key === "Escape") setOpen(false);
      }}
      placeholder="Search article number or name"
      className={className}
    />
    {open && matches.length > 0 && <div id="article-search-options" role="listbox" className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-[#DCE5FF] bg-white p-1 shadow-lg">
      {matches.map((article) => <button
        key={String(article["article_no"])}
        type="button"
        role="option"
        aria-selected={String(article["article_no"]) === value}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => choose(article)}
        className="block w-full rounded-md px-3 py-2 text-left text-sm text-[#173A8A] hover:bg-[#EDF1FF]"
      >{article["article_no"]} · {article["article_name"]}</button>)}
    </div>}
  </div>;
}
