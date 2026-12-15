import React, { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EntityCombobox } from "@/components/common/EntityCombobox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { add2, formatINR, mul2, round2, sum2 } from "@/lib/format";
import { type DuplicatePoError, useErpStore } from "@/lib/store/erp-store";
import { poLineItemSchema, type PoType, type UnitType } from "@/lib/types";

interface LineDraft {
  item_id: string;
  description: string;
  quality_grade_id: string | null;
  ordered_qty: number;
  unit: UnitType;
  rate: number;
  tolerance_override: number | null;
}

export function CreatePoSheet({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (poId: string) => void;
}) {
  const { user } = useAuth();
  const { state, createPurchaseOrder } = useErpStore();

  const [poType, setPoType] = useState<PoType>("fabric_yarn");
  const [vendorId, setVendorId] = useState("");
  const [piId, setPiId] = useState(state.pis[0]?.id ?? "");
  const [articleId, setArticleId] = useState<string | null>(null);
  const [gstPercent, setGstPercent] = useState<5 | 12>(5);
  const [expectedDelivery, setExpectedDelivery] = useState(
    new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
  );
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([
    {
      item_id: state.items[1]?.id ?? state.items[0]?.id ?? "",
      description: state.items[1]?.name ?? state.items[0]?.name ?? "",
      quality_grade_id: "grd-a",
      ordered_qty: 1000,
      unit: state.items[1]?.unit ?? "m",
      rate: state.items[1]?.default_rate ?? 84,
      tolerance_override: null,
    },
  ]);
  const [duplicateErr, setDuplicateErr] = useState<DuplicatePoError | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  const vendorOptions = useMemo(
    () =>
      state.vendors
        .filter((v) => v.is_active)
        .filter((v) =>
          poType === "processing"
            ? v.type === "processor" || v.type === "printer" || v.type === "stitcher"
            : true,
        )
        .map((v) => ({ value: v.id, label: v.name, sublabel: `${v.type} • ${v.gstin}` })),
    [state.vendors, poType],
  );

  const piOptions = useMemo(
    () => state.pis.map((p) => ({ value: p.id, label: p.pi_number, sublabel: p.buyer_name })),
    [state.pis],
  );

  const articleOptions = useMemo(
    () =>
      state.articles
        .filter((a) => a.pi_id === piId)
        .map((a) => ({ value: a.id, label: a.article_number, sublabel: `${a.description} (${a.color})` })),
    [state.articles, piId],
  );

  const subtotal = sum2(lines.map((l) => mul2(l.ordered_qty, l.rate)));
  const gstAmount = round2((subtotal * gstPercent) / 100);
  const totalAmount = add2(subtotal, gstAmount);

  const handleSave = (submitForApproval: boolean) => {
    if (!user) return;
    setDuplicateErr(null);
    setFormErr(null);

    if (!vendorId) {
      setFormErr("Please select a vendor.");
      return;
    }
    if (!piId) {
      setFormErr("Please select a Proforma Invoice (PI).");
      return;
    }
    for (const l of lines) {
      const check = poLineItemSchema.safeParse(l);
      if (!check.success) {
        setFormErr(check.error.issues[0]?.message ?? "Invalid line item.");
        return;
      }
    }

    const res = createPurchaseOrder(user, {
      po_type: poType,
      vendor_id: vendorId,
      pi_id: piId,
      article_id: articleId,
      gst_percent: gstPercent,
      expected_delivery: expectedDelivery,
      notes,
      submitForApproval,
      items: lines,
    });

    if (res.duplicate) {
      setDuplicateErr(res.duplicate);
      toast.error(`Duplicate active PO blocked: ${res.duplicate.existingPoNumber}`);
      return;
    }
    if (res.po) {
      toast.success(
        submitForApproval
          ? `PO ${res.po.po_number} submitted for Owner approval`
          : `PO ${res.po.po_number} saved as draft`,
      );
      onOpenChange(false);
      onCreated?.(res.po.id);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>Create Purchase Order</SheetTitle>
          <SheetDescription>
            The only typed step in Aarupadai Export. Duplicate vendor + PI + article + item POs are
            blocked automatically.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-4">
          {/* PO Type Flow Toggle */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { value: "fabric_yarn", label: "Fabric / Yarn PO" },
                { value: "processing", label: "Processing PO" },
                { value: "other", label: "Other PO" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setPoType(opt.value);
                  setVendorId("");
                }}
                className={`rounded-xl border px-3 py-2.5 text-xs font-medium cursor-pointer transition-all ${
                  poType === opt.value
                    ? "border-[#FF8A3D] bg-[#E65100]/25 text-white"
                    : "border-white/12 bg-white/[0.04] text-white/70 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-white/75">Vendor</label>
              <EntityCombobox
                options={vendorOptions}
                value={vendorId}
                onChange={setVendorId}
                placeholder="Choose vendor..."
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/75">Proforma Invoice (PI)</label>
              <EntityCombobox
                options={piOptions}
                value={piId}
                onChange={(val) => {
                  setPiId(val);
                  setArticleId(null);
                }}
                placeholder="Choose PI..."
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/75">Article (cascading)</label>
              <EntityCombobox
                options={articleOptions}
                value={articleId}
                onChange={setArticleId}
                placeholder="Choose article..."
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs text-white/75">GST %</label>
                <Select
                  value={String(gstPercent)}
                  onValueChange={(v) => setGstPercent(Number(v) === 12 ? 12 : 5)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">5% GST</SelectItem>
                    <SelectItem value="12">12% GST</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-white/75">Expected Delivery</label>
                <Input
                  type="date"
                  value={expectedDelivery}
                  onChange={(e) => setExpectedDelivery(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Inline Editable Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-white/70">
                Line Items
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    {
                      item_id: state.items[0]?.id ?? "",
                      description: state.items[0]?.name ?? "",
                      quality_grade_id: "grd-a",
                      ordered_qty: 500,
                      unit: state.items[0]?.unit ?? "m",
                      rate: state.items[0]?.default_rate ?? 60,
                      tolerance_override: null,
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Line
              </Button>
            </div>

            <div className="space-y-2">
              {lines.map((line, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center rounded-xl border border-white/12 bg-white/[0.04] p-2.5"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <Select
                      value={line.item_id}
                      onValueChange={(itemId) => {
                        const found = state.items.find((i) => i.id === itemId);
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx
                              ? {
                                  ...l,
                                  item_id: itemId,
                                  description: found?.name ?? l.description,
                                  unit: found?.unit ?? l.unit,
                                  rate: found?.default_rate ?? l.rate,
                                }
                              : l,
                          ),
                        );
                      }}
                    >
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue placeholder="Item" />
                      </SelectTrigger>
                      <SelectContent>
                        {state.items
                          .filter((i) => i.is_active)
                          .map((i) => (
                            <SelectItem key={i.id} value={i.id}>
                              {i.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <Input
                      type="number"
                      className="h-9 text-xs"
                      value={line.ordered_qty}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, ordered_qty: Number(e.target.value) || 0 } : l,
                          ),
                        )
                      }
                      placeholder="Qty"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <Input
                      type="number"
                      step="0.01"
                      className="h-9 text-xs"
                      value={line.rate}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, rate: Number(e.target.value) || 0 } : l,
                          ),
                        )
                      }
                      placeholder="Rate"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-2 text-right text-xs font-medium text-[#FF8A3D]">
                    {formatINR(mul2(line.ordered_qty, line.rate))}
                  </div>
                  <div className="col-span-1 text-right">
                    {lines.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-300"
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Input
            placeholder="Optional notes / shade / delivery instructions"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          {/* Totals Summary */}
          <div className="glass-orange p-4 flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="space-y-0.5 text-xs text-white/75">
              <div>Subtotal: {formatINR(subtotal)}</div>
              <div>
                GST ({gstPercent}%): {formatINR(gstAmount)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-white/70">PO Total</div>
              <div className="text-xl font-medium text-[#FF8A3D]">{formatINR(totalAmount)}</div>
            </div>
          </div>

          {/* Duplicate Blocking Alert */}
          {duplicateErr && (
            <div className="glass-danger p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-red-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Duplicate Active PO Blocked
              </div>
              <p className="text-xs text-white/85">
                An active PO already exists for this Vendor + PI + Article + Item ({duplicateErr.itemName}):{" "}
                <strong className="text-white">{duplicateErr.existingPoNumber}</strong>.
              </p>
              <Link
                to="/purchase-orders/$poId"
                params={{ poId: duplicateErr.existingPoId }}
                onClick={() => onOpenChange(false)}
                className="inline-block text-xs font-medium text-[#FF8A3D] underline"
              >
                Open existing PO {duplicateErr.existingPoNumber} →
              </Link>
            </div>
          )}

          {formErr && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs text-red-200">
              {formErr}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => handleSave(false)}
            >
              Save Draft
            </Button>
            <Button type="button" className="flex-1" onClick={() => handleSave(true)}>
              Submit for Owner Approval
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
