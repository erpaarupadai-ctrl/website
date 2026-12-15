import { z } from "zod";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Decimal-safe rounding to 2 decimal places without floating-point drift. */
export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function add2(a: number, b: number): number {
  return (Math.round(a * 100) + Math.round(b * 100)) / 100;
}

export function sub2(a: number, b: number): number {
  return (Math.round(a * 100) - Math.round(b * 100)) / 100;
}

export function mul2(a: number, b: number): number {
  return Math.round(Math.round(a * 100) * Math.round(b * 100) / 100) / 100;
}

export function sum2(values: readonly number[]): number {
  const paise = values.reduce((acc, v) => acc + Math.round((Number.isFinite(v) ? v : 0) * 100), 0);
  return paise / 100;
}

/** Format number in Indian digit grouping (e.g. 12,34,567.00). */
export function formatIndianNumber(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

/** Format currency in INR with Indian digit grouping (e.g. ₹12,34,567.00). */
export function formatINR(value: number, includeSymbol = true): string {
  const formatted = formatIndianNumber(round2(value), 2);
  return includeSymbol ? `₹${formatted}` : formatted;
}

/** Format fabric quantity in meters with 2 decimals (e.g. 10,077.00 m). */
export function formatMeters(value: number): string {
  return `${formatIndianNumber(round2(value), 2)} m`;
}

/** Format piece count as an integer (e.g. 1,240 pcs). */
export function formatPieces(value: number, withUnit = true): string {
  const intVal = Math.round(Number.isFinite(value) ? value : 0);
  const formatted = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(intVal);
  return withUnit ? `${formatted} pcs` : formatted;
}

/** Format date as DD-MMM-YYYY in Asia/Kolkata timezone (e.g. 03-Dec-2026). */
export function formatDateIST(input: string | Date | number | null | undefined): string {
  if (!input) return "—";
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "—";

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "numeric",
    year: "numeric",
  }).formatToParts(date);

  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  const monthIdx = Number(parts.find((p) => p.type === "month")?.value ?? "1") - 1;
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = MONTHS_SHORT[monthIdx] ?? "Jan";
  return `${day}-${month}-${year}`;
}

export function formatDateTimeIST(input: string | Date | number | null | undefined): string {
  if (!input) return "—";
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "—";
  const time = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
  return `${formatDateIST(date)}, ${time}`;
}

/** Compute age in whole days relative to now in Asia/Kolkata. */
export function daysSince(input: string | Date | null | undefined): number {
  if (!input) return 0;
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24)));
}

/** Financial year string April–March (e.g. 2026-27). */
export function getFinancialYear(date = new Date(), startMonth = 4): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    month: "numeric",
    year: "numeric",
  }).formatToParts(date);
  const month = Number(parts.find((p) => p.type === "month")?.value ?? "4");
  const year = Number(parts.find((p) => p.type === "year")?.value ?? "2026");
  const fyStart = month >= startMonth ? year : year - 1;
  const fyEndShort = String((fyStart + 1) % 100).padStart(2, "0");
  return `${fyStart}-${fyEndShort}`;
}

/** GSTIN (15-char Indian tax ID) and 10-digit Indian mobile Zod schemas. */
export const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const indianMobileRegex = /^[6-9][0-9]{9}$/;

export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(gstinRegex, "Enter a valid 15-character GSTIN (e.g. 33AABCA1234D1Z5)");

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(indianMobileRegex, "Enter a valid 10-digit Indian mobile number");

/** Normalize text for fuzzy vendor/PO matching. */
export function normalizeMatchText(value: string | null | undefined): string {
  return (value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, " ")
    .replace(/\b(PVT|LTD|PRIVATE|LIMITED|M\/S|MS|TEXTILES|PROCESSORS|MILLS|FABRICS|INDIA)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenSimilarity(a: string, b: string): number {
  const na = normalizeMatchText(a);
  const nb = normalizeMatchText(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.88;
  const ta = new Set(na.split(" "));
  const tb = new Set(nb.split(" "));
  let overlap = 0;
  for (const t of ta) {
    if (tb.has(t)) overlap++;
  }
  return overlap / Math.max(ta.size, tb.size);
}

/** CSV export helper (RFC 4180 escaping). */
export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): void {
  const escapeCell = (cell: string | number | boolean | null | undefined) => {
    const str = cell == null ? "" : String(cell);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(","), ...rows.map((r) => r.map(escapeCell).join(","))].join(
    "\r\n",
  );
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Parse basic CSV string into array of records keyed by header. */
export function parseCsvText(text: string): Array<Record<string, string>> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitLine(lines[0]!).map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  return lines.slice(1).map((line) => {
    const values = splitLine(line);
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rec[h] = values[idx] ?? "";
    });
    return rec;
  });
}

/** Compress an image File client-side to max 1600px JPEG 0.8 and return data URL + SHA-like hash. */
export async function compressImageFile(
  file: File,
  maxDim = 1600,
  quality = 0.8,
): Promise<{ dataUrl: string; width: number; height: number; hash: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read selected image"));
    reader.readAsDataURL(file);
  });

  // In non-browser test environments, skip canvas resize gracefully.
  if (typeof Image === "undefined" || typeof document === "undefined") {
    return { dataUrl, width: 1200, height: 1600, hash: simpleHash(dataUrl) };
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Unsupported or corrupted image file"));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { dataUrl, width, height, hash: simpleHash(dataUrl) };
  }
  ctx.drawImage(img, 0, 0, width, height);
  const compressed = canvas.toDataURL("image/jpeg", quality);
  return { dataUrl: compressed, width, height, hash: simpleHash(compressed) };
}

export function simpleHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `img_${(h >>> 0).toString(16)}`;
}
