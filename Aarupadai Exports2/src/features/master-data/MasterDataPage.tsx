import React, { useMemo, useRef, useState } from "react";
import { z } from "zod";
import { Download, Edit3, Plus, Search, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import {
  exportRowsToCsv,
  formatDateIST,
  formatINR,
  formatPieces,
  gstinSchema,
  indianPhoneSchema,
  parseCsvText,
} from "@/lib/format";
import { useErpStore } from "@/lib/store/erp-store";
import type {
  Item,
  ItemCategory,
  LocationType,
  UnitType,
  Vendor,
  VendorType,
} from "@/lib/types";

const vendorFormSchema = z.object({
  name: z.string().trim().min(2, "Vendor name is required"),
  type: z.enum([
    "yarn_supplier",
    "weaver",
    "processor",
    "printer",
    "stitcher",
    "trim_supplier",
    "packaging_supplier",
    "other",
  ]),
  gstin: gstinSchema,
  contact_person: z.string().trim().min(2, "Contact person is required"),
  phone: indianPhoneSchema,
  email: z.string().trim().email("Enter a valid email"),
  address: z.string().trim().min(3, "Address is required"),
  city: z.string().trim().min(2, "City is required"),
});

const itemFormSchema = z.object({
  name: z.string().trim().min(2, "Item name is required"),
  category: z.enum(["yarn", "fabric", "polybag", "carton", "trim", "other"]),
  unit: z.enum(["m", "kg", "pcs"]),
  default_rate: z.number().positive("Rate must be positive"),
});

export function MasterDataPage({ defaultTab = "vendors" }: { defaultTab?: string }) {
  const { user, hasRole } = useAuth();
  const {
    state,
    upsertVendor,
    softDeleteVendor,
    importVendorsBulk,
    upsertLocation,
    upsertGrade,
    upsertItem,
    softDeleteItem,
    importItemsBulk,
    upsertPi,
    upsertArticle,
  } = useErpStore();

  const canWrite = hasRole(["owner", "admin"]);
  const [search, setSearch] = useState("");
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Vendor sheet state
  const [vendorSheetOpen, setVendorSheetOpen] = useState(false);
  const [editingVendorId, setEditingVendorId] = useState<string | null>(null);
  const [vForm, setVForm] = useState({
    name: "",
    type: "processor" as VendorType,
    gstin: "",
    contact_person: "",
    phone: "",
    email: "",
    address: "",
    city: "Karur",
  });
  const [vError, setVError] = useState<string | null>(null);

  // Item sheet state
  const [itemSheetOpen, setItemSheetOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [iForm, setIForm] = useState({
    name: "",
    category: "fabric" as ItemCategory,
    unit: "m" as UnitType,
    default_rate: 80,
  });
  const [iError, setIError] = useState<string | null>(null);

  // Location, PI, Article, Grade quick sheets
  const [locSheetOpen, setLocSheetOpen] = useState(false);
  const [locForm, setLocForm] = useState({
    name: "",
    type: "processor" as LocationType,
    vendor_id: "",
    notes: "",
  });

  const [piSheetOpen, setPiSheetOpen] = useState(false);
  const [piForm, setPiForm] = useState({
    pi_number: "",
    buyer_name: "",
    order_date: new Date().toISOString().slice(0, 10),
    delivery_date: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
    notes: "",
  });

  const [artSheetOpen, setArtSheetOpen] = useState(false);
  const [artForm, setArtForm] = useState({
    article_number: "",
    pi_id: state.pis[0]?.id ?? "",
    description: "",
    color: "",
    quantity_pcs: 1000,
  });

  const [gradeSheetOpen, setGradeSheetOpen] = useState(false);
  const [gradeForm, setGradeForm] = useState({ code: "", name: "", description: "" });

  const vendorCsvRef = useRef<HTMLInputElement>(null);
  const itemCsvRef = useRef<HTMLInputElement>(null);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = state.vendors.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.gstin.toLowerCase().includes(q) ||
        v.city.toLowerCase().includes(q),
    );
    return list.sort((a, b) =>
      sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name),
    );
  }, [state.vendors, search, sortAsc]);

  const pagedVendors = filteredVendors.slice((page - 1) * pageSize, page * pageSize);
  const totalVendorPages = Math.max(1, Math.ceil(filteredVendors.length / pageSize));

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.items.filter(
      (i) => i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q),
    );
  }, [state.items, search]);

  const openVendorSheet = (v?: Vendor) => {
    setVError(null);
    if (v) {
      setEditingVendorId(v.id);
      setVForm({
        name: v.name,
        type: v.type,
        gstin: v.gstin,
        contact_person: v.contact_person,
        phone: v.phone,
        email: v.email,
        address: v.address,
        city: v.city,
      });
    } else {
      setEditingVendorId(null);
      setVForm({
        name: "",
        type: "processor",
        gstin: "",
        contact_person: "",
        phone: "",
        email: "",
        address: "",
        city: "Karur",
      });
    }
    setVendorSheetOpen(true);
  };

  const saveVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const parsed = vendorFormSchema.safeParse(vForm);
    if (!parsed.success) {
      setVError(parsed.error.issues[0]?.message ?? "Invalid vendor input");
      return;
    }
    upsertVendor(user, {
      ...(editingVendorId ? { id: editingVendorId } : {}),
      ...parsed.data,
      is_active: true,
    });
    toast.success(editingVendorId ? "Vendor updated" : "Vendor created");
    setVendorSheetOpen(false);
  };

  const openItemSheet = (item?: Item) => {
    setIError(null);
    if (item) {
      setEditingItemId(item.id);
      setIForm({
        name: item.name,
        category: item.category,
        unit: item.unit,
        default_rate: item.default_rate,
      });
    } else {
      setEditingItemId(null);
      setIForm({ name: "", category: "fabric", unit: "m", default_rate: 80 });
    }
    setItemSheetOpen(true);
  };

  const saveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const parsed = itemFormSchema.safeParse({
      ...iForm,
      default_rate: Number(iForm.default_rate),
    });
    if (!parsed.success) {
      setIError(parsed.error.issues[0]?.message ?? "Invalid item details");
      return;
    }
    upsertItem(user, {
      ...(editingItemId ? { id: editingItemId } : {}),
      ...parsed.data,
      is_active: true,
    });
    toast.success(editingItemId ? "Item updated" : "Item created");
    setItemSheetOpen(false);
  };

  const handleVendorCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const text = await file.text();
    const rows = parseCsvText(text);
    const mapped = rows
      .filter((r) => r["name"])
      .map((r) => ({
        name: r["name"] ?? "",
        type: (r["type"] as VendorType) || "other",
        gstin: (r["gstin"] ?? "33AABCA0000A1Z5").toUpperCase(),
        contact_person: r["contact_person"] ?? "Manager",
        phone: r["phone"] ?? "9842200000",
        email: r["email"] ?? "contact@vendor.in",
        address: r["address"] ?? "Karur",
        city: r["city"] ?? "Karur",
        is_active: true,
      }));
    const count = importVendorsBulk(user, mapped);
    toast.success(`Imported ${count} vendors from CSV`);
    e.target.value = "";
  };

  const handleItemCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const text = await file.text();
    const rows = parseCsvText(text);
    const mapped = rows
      .filter((r) => r["name"])
      .map((r) => ({
        name: r["name"] ?? "",
        category: (r["category"] as ItemCategory) || "fabric",
        unit: (r["unit"] as UnitType) || "m",
        default_rate: Number(r["default_rate"]) || 50,
        is_active: true,
      }));
    const count = importItemsBulk(user, mapped);
    toast.success(`Imported ${count} items from CSV`);
    e.target.value = "";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Karur Master Directory"
        title="Vendors & Master Data"
        subtitle="Suppliers, job-work processors, godown locations, fabric items, PIs, articles, and quality grades."
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by name, GSTIN, city, category..."
            className="pl-9"
          />
        </div>
        <Button variant="outline" size="sm" onClick={() => setSortAsc((s) => !s)}>
          Sort: {sortAsc ? "A → Z" : "Z → A"}
        </Button>
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          <TabsTrigger value="vendors">Vendors ({state.vendors.length})</TabsTrigger>
          <TabsTrigger value="items">Items ({state.items.length})</TabsTrigger>
          <TabsTrigger value="locations">Locations ({state.locations.length})</TabsTrigger>
          <TabsTrigger value="pis">PIs & Articles ({state.pis.length})</TabsTrigger>
          <TabsTrigger value="grades">Grades ({state.fabricGrades.length})</TabsTrigger>
        </TabsList>

        {/* VENDORS TAB */}
        <TabsContent value="vendors" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  exportRowsToCsv(
                    "aarupadai-vendors.csv",
                    ["Name", "Type", "GSTIN", "Contact", "Phone", "Email", "City", "Active"],
                    filteredVendors.map((v) => [
                      v.name,
                      v.type,
                      v.gstin,
                      v.contact_person,
                      v.phone,
                      v.email,
                      v.city,
                      v.is_active,
                    ]),
                  )
                }
              >
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
              {canWrite && (
                <>
                  <input
                    ref={vendorCsvRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => void handleVendorCsvImport(e)}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => vendorCsvRef.current?.click()}
                  >
                    <Upload className="h-4 w-4" />
                    Import CSV
                  </Button>
                </>
              )}
            </div>
            {canWrite && (
              <Button size="sm" onClick={() => openVendorSheet()}>
                <Plus className="h-4 w-4" />
                Add Vendor
              </Button>
            )}
          </div>

          <Card>
            <CardContent className="pt-6 space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>GSTIN</TableHead>
                    <TableHead>Contact / Mobile</TableHead>
                    <TableHead>City</TableHead>
                    <TableHead>Status</TableHead>
                    {canWrite && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedVendors.map((v) => (
                    <TableRow key={v.id} className={!v.is_active ? "opacity-50" : ""}>
                      <TableCell className="font-medium">{v.name}</TableCell>
                      <TableCell className="capitalize">{v.type.replace(/_/g, " ")}</TableCell>
                      <TableCell className="font-mono text-xs">{v.gstin}</TableCell>
                      <TableCell>
                        <div>{v.contact_person}</div>
                        <div className="text-xs text-white/60">{v.phone}</div>
                      </TableCell>
                      <TableCell>{v.city}</TableCell>
                      <TableCell>
                        <StatusBadge status={v.is_active ? "active" : "cancelled"} label={v.is_active ? "Active" : "Archived"} />
                      </TableCell>
                      {canWrite && (
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="sm" onClick={() => openVendorSheet(v)}>
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (!user) return;
                              softDeleteVendor(user, v.id, !v.is_active);
                              toast.success(v.is_active ? "Vendor archived" : "Vendor restored");
                            }}
                          >
                            {v.is_active ? "Archive" : "Restore"}
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="flex items-center justify-between text-xs text-white/65">
                <span>
                  Page {page} of {totalVendorPages} ({filteredVendors.length} vendors)
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Prev
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalVendorPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ITEMS TAB */}
        <TabsContent value="items" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  exportRowsToCsv(
                    "aarupadai-items.csv",
                    ["Name", "Category", "Unit", "Default Rate", "Active"],
                    filteredItems.map((i) => [
                      i.name,
                      i.category,
                      i.unit,
                      i.default_rate,
                      i.is_active,
                    ]),
                  )
                }
              >
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
              {canWrite && (
                <>
                  <input
                    ref={itemCsvRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => void handleItemCsvImport(e)}
                  />
                  <Button variant="outline" size="sm" onClick={() => itemCsvRef.current?.click()}>
                    <Upload className="h-4 w-4" />
                    Import CSV
                  </Button>
                </>
              )}
            </div>
            {canWrite && (
              <Button size="sm" onClick={() => openItemSheet()}>
                <Plus className="h-4 w-4" />
                Add Item
              </Button>
            )}
          </div>
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Default Rate</TableHead>
                    <TableHead>Status</TableHead>
                    {canWrite && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((it) => (
                    <TableRow key={it.id} className={!it.is_active ? "opacity-50" : ""}>
                      <TableCell className="font-medium">{it.name}</TableCell>
                      <TableCell className="capitalize">{it.category}</TableCell>
                      <TableCell>{it.unit}</TableCell>
                      <TableCell>{formatINR(it.default_rate)}</TableCell>
                      <TableCell>
                        <StatusBadge status={it.is_active ? "active" : "cancelled"} label={it.is_active ? "Active" : "Archived"} />
                      </TableCell>
                      {canWrite && (
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="sm" onClick={() => openItemSheet(it)}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (!user) return;
                              softDeleteItem(user, it.id, !it.is_active);
                              toast.success(it.is_active ? "Item archived" : "Item restored");
                            }}
                          >
                            {it.is_active ? "Archive" : "Restore"}
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* LOCATIONS TAB */}
        <TabsContent value="locations" className="space-y-4">
          {canWrite && (
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setLocSheetOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Location
              </Button>
            </div>
          )}
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Location</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Linked Vendor</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.locations.map((loc) => (
                    <TableRow key={loc.id}>
                      <TableCell className="font-medium">{loc.name}</TableCell>
                      <TableCell className="capitalize">{loc.type.replace(/_/g, " ")}</TableCell>
                      <TableCell>
                        {state.vendors.find((v) => v.id === loc.vendor_id)?.name ?? "Internal"}
                      </TableCell>
                      <TableCell className="text-white/70">{loc.notes}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PIs & ARTICLES TAB */}
        <TabsContent value="pis" className="space-y-4">
          {canWrite && (
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setArtSheetOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Article
              </Button>
              <Button size="sm" onClick={() => setPiSheetOpen(true)}>
                <Plus className="h-4 w-4" />
                Add PI
              </Button>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {state.pis.map((pi) => {
              const arts = state.articles.filter((a) => a.pi_id === pi.id);
              return (
                <Card key={pi.id}>
                  <CardContent className="pt-6 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-base font-medium text-[#FF8A3D]">{pi.pi_number}</div>
                        <div className="text-sm text-white">{pi.buyer_name}</div>
                      </div>
                      <div className="text-right text-xs text-white/65">
                        <div>Order: {formatDateIST(pi.order_date)}</div>
                        <div>Delivery: {formatDateIST(pi.delivery_date)}</div>
                      </div>
                    </div>
                    <p className="text-xs text-white/70">{pi.notes}</p>
                    <div className="space-y-1.5 border-t border-white/10 pt-3">
                      {arts.map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-medium text-white">{a.article_number}</span>{" "}
                            <span className="text-white/70">• {a.description} ({a.color})</span>
                          </div>
                          <span className="text-[#FF8A3D]">{formatPieces(a.quantity_pcs)}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* FABRIC GRADES TAB */}
        <TabsContent value="grades" className="space-y-4">
          {canWrite && (
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setGradeSheetOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Grade
              </Button>
            </div>
          )}
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.fabricGrades.map((g) => (
                    <TableRow key={g.id}>
                      <TableCell className="font-mono font-medium text-[#FF8A3D]">{g.code}</TableCell>
                      <TableCell className="font-medium">{g.name}</TableCell>
                      <TableCell className="text-white/70">{g.description}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Vendor Sheet */}
      <Sheet open={vendorSheetOpen} onOpenChange={setVendorSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{editingVendorId ? "Edit Vendor" : "Add Vendor"}</SheetTitle>
            <SheetDescription>Validated with Indian GSTIN and 10-digit mobile rules.</SheetDescription>
          </SheetHeader>
          <form onSubmit={saveVendor} className="mt-4 space-y-3">
            <Input
              placeholder="Vendor Legal Name"
              value={vForm.name}
              onChange={(e) => setVForm({ ...vForm, name: e.target.value })}
            />
            <Select
              value={vForm.type}
              onValueChange={(val) => setVForm({ ...vForm, type: val as VendorType })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="yarn_supplier">Yarn Supplier</SelectItem>
                <SelectItem value="weaver">Weaver</SelectItem>
                <SelectItem value="processor">Processor</SelectItem>
                <SelectItem value="printer">Printer</SelectItem>
                <SelectItem value="stitcher">Stitcher</SelectItem>
                <SelectItem value="trim_supplier">Trim Supplier</SelectItem>
                <SelectItem value="packaging_supplier">Packaging Supplier</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder="GSTIN (e.g. 33AABCA1024K1Z5)"
              value={vForm.gstin}
              onChange={(e) => setVForm({ ...vForm, gstin: e.target.value.toUpperCase() })}
            />
            <Input
              placeholder="Contact Person"
              value={vForm.contact_person}
              onChange={(e) => setVForm({ ...vForm, contact_person: e.target.value })}
            />
            <Input
              placeholder="10-digit Mobile (e.g. 9842233101)"
              value={vForm.phone}
              onChange={(e) => setVForm({ ...vForm, phone: e.target.value })}
            />
            <Input
              type="email"
              placeholder="Email"
              value={vForm.email}
              onChange={(e) => setVForm({ ...vForm, email: e.target.value })}
            />
            <Input
              placeholder="Address"
              value={vForm.address}
              onChange={(e) => setVForm({ ...vForm, address: e.target.value })}
            />
            <Input
              placeholder="City"
              value={vForm.city}
              onChange={(e) => setVForm({ ...vForm, city: e.target.value })}
            />
            {vError && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {vError}
              </div>
            )}
            <SheetFooter>
              <Button type="button" variant="secondary" onClick={() => setVendorSheetOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Vendor</Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Item Sheet */}
      <Sheet open={itemSheetOpen} onOpenChange={setItemSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{editingItemId ? "Edit Item" : "Add Item"}</SheetTitle>
          </SheetHeader>
          <form onSubmit={saveItem} className="mt-4 space-y-3">
            <Input
              placeholder="Item Name"
              value={iForm.name}
              onChange={(e) => setIForm({ ...iForm, name: e.target.value })}
            />
            <Select
              value={iForm.category}
              onValueChange={(val) => setIForm({ ...iForm, category: val as ItemCategory })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="yarn">Yarn</SelectItem>
                <SelectItem value="fabric">Fabric</SelectItem>
                <SelectItem value="polybag">Polybag</SelectItem>
                <SelectItem value="carton">Carton</SelectItem>
                <SelectItem value="trim">Trim</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={iForm.unit}
              onValueChange={(val) => setIForm({ ...iForm, unit: val as UnitType })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="m">Meters (m)</SelectItem>
                <SelectItem value="kg">Kilograms (kg)</SelectItem>
                <SelectItem value="pcs">Pieces (pcs)</SelectItem>
              </SelectContent>
            </Select>
            <Input
              type="number"
              step="0.01"
              placeholder="Default Rate (INR)"
              value={iForm.default_rate}
              onChange={(e) => setIForm({ ...iForm, default_rate: Number(e.target.value) })}
            />
            {iError && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {iError}
              </div>
            )}
            <SheetFooter>
              <Button type="button" variant="secondary" onClick={() => setItemSheetOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Item</Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Location Sheet */}
      <Sheet open={locSheetOpen} onOpenChange={setLocSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Add Location</SheetTitle>
          </SheetHeader>
          <div className="mt-4 space-y-3">
            <Input
              placeholder="Location Name (e.g. Salem Dyeing)"
              value={locForm.name}
              onChange={(e) => setLocForm({ ...locForm, name: e.target.value })}
            />
            <Select
              value={locForm.type}
              onValueChange={(val) => setLocForm({ ...locForm, type: val as LocationType })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="supplier_premises">Supplier Premises</SelectItem>
                <SelectItem value="processor">Processor</SelectItem>
                <SelectItem value="godown">Godown</SelectItem>
                <SelectItem value="unit">Unit</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder="Notes"
              value={locForm.notes}
              onChange={(e) => setLocForm({ ...locForm, notes: e.target.value })}
            />
            <Button
              className="w-full"
              onClick={() => {
                if (!user || !locForm.name.trim()) return;
                upsertLocation(user, {
                  name: locForm.name.trim(),
                  type: locForm.type,
                  vendor_id: locForm.vendor_id || null,
                  notes: locForm.notes,
                  is_active: true,
                });
                toast.success("Location added");
                setLocSheetOpen(false);
              }}
            >
              Save Location
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* PI Sheet */}
      <Sheet open={piSheetOpen} onOpenChange={setPiSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Add Proforma Invoice (PI)</SheetTitle>
          </SheetHeader>
          <div className="mt-4 space-y-3">
            <Input
              placeholder="PI Number (e.g. PI-EU-2026-104)"
              value={piForm.pi_number}
              onChange={(e) => setPiForm({ ...piForm, pi_number: e.target.value })}
            />
            <Input
              placeholder="Buyer Name"
              value={piForm.buyer_name}
              onChange={(e) => setPiForm({ ...piForm, buyer_name: e.target.value })}
            />
            <Input
              type="date"
              value={piForm.delivery_date}
              onChange={(e) => setPiForm({ ...piForm, delivery_date: e.target.value })}
            />
            <Input
              placeholder="Notes"
              value={piForm.notes}
              onChange={(e) => setPiForm({ ...piForm, notes: e.target.value })}
            />
            <Button
              className="w-full"
              onClick={() => {
                if (!user || !piForm.pi_number.trim() || !piForm.buyer_name.trim()) return;
                upsertPi(user, { ...piForm, is_active: true });
                toast.success("PI created");
                setPiSheetOpen(false);
              }}
            >
              Save PI
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Article Sheet */}
      <Sheet open={artSheetOpen} onOpenChange={setArtSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Add Article</SheetTitle>
          </SheetHeader>
          <div className="mt-4 space-y-3">
            <Select
              value={artForm.pi_id}
              onValueChange={(val) => setArtForm({ ...artForm, pi_id: val })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select PI" />
              </SelectTrigger>
              <SelectContent>
                {state.pis.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.pi_number} — {p.buyer_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              placeholder="Article Number (e.g. ART-NL-405)"
              value={artForm.article_number}
              onChange={(e) => setArtForm({ ...artForm, article_number: e.target.value })}
            />
            <Input
              placeholder="Description"
              value={artForm.description}
              onChange={(e) => setArtForm({ ...artForm, description: e.target.value })}
            />
            <Input
              placeholder="Color"
              value={artForm.color}
              onChange={(e) => setArtForm({ ...artForm, color: e.target.value })}
            />
            <Input
              type="number"
              placeholder="Quantity (pcs)"
              value={artForm.quantity_pcs}
              onChange={(e) => setArtForm({ ...artForm, quantity_pcs: Number(e.target.value) })}
            />
            <Button
              className="w-full"
              onClick={() => {
                if (!user || !artForm.article_number.trim()) return;
                upsertArticle(user, { ...artForm, is_active: true });
                toast.success("Article created");
                setArtSheetOpen(false);
              }}
            >
              Save Article
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Grade Sheet */}
      <Sheet open={gradeSheetOpen} onOpenChange={setGradeSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Add Fabric Grade</SheetTitle>
          </SheetHeader>
          <div className="mt-4 space-y-3">
            <Input
              placeholder="Code (e.g. A+)"
              value={gradeForm.code}
              onChange={(e) => setGradeForm({ ...gradeForm, code: e.target.value })}
            />
            <Input
              placeholder="Name"
              value={gradeForm.name}
              onChange={(e) => setGradeForm({ ...gradeForm, name: e.target.value })}
            />
            <Input
              placeholder="Description"
              value={gradeForm.description}
              onChange={(e) => setGradeForm({ ...gradeForm, description: e.target.value })}
            />
            <Button
              className="w-full"
              onClick={() => {
                if (!user || !gradeForm.code.trim()) return;
                upsertGrade(user, { ...gradeForm, is_active: true });
                toast.success("Fabric grade created");
                setGradeSheetOpen(false);
              }}
            >
              Save Grade
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
