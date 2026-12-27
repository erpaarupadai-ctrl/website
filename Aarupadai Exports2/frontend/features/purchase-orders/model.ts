export type WorkType = "Stitching" | "Fabric" | "Tags/Labels" | "Packaging";
export type Vendor = {
  id: string;
  name: string;
  workTypes: WorkType[];
  contactPerson: string;
  phone: string;
  gstNo: string;
  address: string;
  active: boolean;
};

export type Article = {
  articleNo: string;
  name: string;
  category: string;
  fabricType: string;
  colours: string[];
  sizes: string[];
  sparePercent: number;
};

export type Requirement = {
  id: string;
  articleNo: string;
  product: string;
  quality: string;
  type: "per piece" | "per pack";
  quantity: number;
  packSize?: number;
  rate: number;
  note: string;
};

export type Stock = { id: string; articleNo: string; colour: string; size: string; quantity: number; godown: string };
export type OrderLine = { id: string; articleNo: string; colour: string; size: string; orderedQty: number; spareQty: number; inStock: number; toMake: number };
export type OrderStatus = "Draft" | "Published" | "Partially Ordered" | "Fully Ordered";
export type Order = {
  id: string;
  internalNo: string;
  buyerName: string;
  buyerPoNo: string;
  orderDate: string;
  deliveryDate: string;
  preparedBy: string;
  status: OrderStatus;
  lines: OrderLine[];
  createdAt: string;
};

export type PurchaseOrderType = "Article" | "Requirements";
export type PurchaseOrderStatus = "Draft" | "Pending Owner Approval" | "Approved" | "Rejected";
export type PurchaseOrderLine = {
  id: string;
  articleNo: string;
  colour?: string;
  size?: string;
  product?: string;
  quality?: string;
  requirementType?: "per piece" | "per pack";
  packSize?: number;
  quantity: number;
  rate: number;
  note?: string;
};
export type PurchaseOrder = {
  id: string;
  poNo: string;
  type: PurchaseOrderType;
  orderId: string;
  bundleId: string;
  linkedPoIds: string[];
  vendorId: string;
  vendorName: string;
  date: string;
  dueDate: string;
  status: PurchaseOrderStatus;
  lines: PurchaseOrderLine[];
  gstPercent: number;
  rejectionRemarks?: string;
  createdAt: string;
};

export type PurchaseOrderData = {
  articles: Article[];
  requirements: Requirement[];
  stocks: Stock[];
  vendors: Vendor[];
  orders: Order[];
  purchaseOrders: PurchaseOrder[];
};

export const STORAGE_KEY = "ae-purchase-order-management-v1";
export const blankData = (): PurchaseOrderData => ({ articles: [], requirements: [], stocks: [], vendors: [], orders: [], purchaseOrders: [] });

export function seedData(): PurchaseOrderData {
  const articles: Article[] = [
    { articleNo: "ART-1001", name: "Men's Polo T-Shirt", category: "Knitwear", fabricType: "Cotton pique", colours: ["Navy"], sizes: ["S", "M", "L", "XL"], sparePercent: 2 },
    { articleNo: "ART-1002", name: "Ladies Cotton Kurti", category: "Woven", fabricType: "Cotton", colours: ["Maroon"], sizes: ["M", "L"], sparePercent: 3 },
    { articleNo: "ART-1003", name: "Demo Article", category: "Knitwear", fabricType: "Cotton jersey", colours: ["Black", "Navy"], sizes: ["S", "M", "L"], sparePercent: 2 },
  ];
  const requirements: Requirement[] = [
    { id: "REQ-1001-WASH", articleNo: "ART-1001", product: "Wash tag", quality: "Printed satin", type: "per piece", quantity: 1, rate: 0.2, note: "" },
    { id: "REQ-1001-BAG", articleNo: "ART-1001", product: "Cotton bag", quality: "Natural cotton", type: "per pack", quantity: 1, packSize: 120, rate: 70, note: "Not stackable" },
    { id: "REQ-1002-WASH", articleNo: "ART-1002", product: "Wash tag", quality: "Printed satin", type: "per piece", quantity: 1, rate: 0.25, note: "" },
    { id: "REQ-1002-HANG", articleNo: "ART-1002", product: "Hang tag", quality: "300 GSM card", type: "per piece", quantity: 1, rate: 0.6, note: "" },
    { id: "REQ-1002-POLY", articleNo: "ART-1002", product: "Poly bag", quality: "Clear 40 micron", type: "per piece", quantity: 1, rate: 1.1, note: "" },
    { id: "REQ-1003-WASH", articleNo: "ART-1003", product: "Wash tag", quality: "Printed satin", type: "per piece", quantity: 2, rate: 0.2, note: "Two tags per piece" },
  ];
  const stocks: Stock[] = [
    { id: "STK-1", articleNo: "ART-1001", colour: "Navy", size: "M", quantity: 100, godown: "Main Godown" },
    { id: "STK-2", articleNo: "ART-1001", colour: "Navy", size: "L", quantity: 50, godown: "Main Godown" },
  ];
  const vendors: Vendor[] = [
    { id: "V-014", name: "Sri Murugan Knitwear", workTypes: ["Stitching"], contactPerson: "R. Murugan", phone: "9876543210", gstNo: "33ABCDE1234F1Z5", address: "Karur, Tamil Nadu", active: true },
    { id: "V-015", name: "Lakshmi Garments", workTypes: ["Stitching"], contactPerson: "Lakshmi", phone: "9876543211", gstNo: "33FGHIJ5678K1Z2", address: "Karur, Tamil Nadu", active: true },
    { id: "V-016", name: "Annai Tailors", workTypes: ["Stitching"], contactPerson: "S. Annai", phone: "9876543212", gstNo: "33KLMNO9012P1Z8", address: "Karur, Tamil Nadu", active: true },
    { id: "V-017", name: "Aadhira Tags & Packaging", workTypes: ["Tags/Labels", "Packaging"], contactPerson: "K. Aadhira", phone: "9876543213", gstNo: "33QRSTU3456V1Z4", address: "Tiruppur, Tamil Nadu", active: true },
  ];
  const orderId = "ord-2026-0111";
  const rows: OrderLine[] = [
    { id: "line-1", articleNo: "ART-1001", colour: "Navy", size: "S", orderedQty: 2000, spareQty: 40, inStock: 0, toMake: 2040 },
    { id: "line-2", articleNo: "ART-1001", colour: "Navy", size: "M", orderedQty: 4000, spareQty: 80, inStock: 100, toMake: 3980 },
    { id: "line-3", articleNo: "ART-1001", colour: "Navy", size: "L", orderedQty: 3000, spareQty: 60, inStock: 50, toMake: 3010 },
    { id: "line-4", articleNo: "ART-1001", colour: "Navy", size: "XL", orderedQty: 1000, spareQty: 20, inStock: 0, toMake: 1020 },
    { id: "line-5", articleNo: "ART-1002", colour: "Maroon", size: "M", orderedQty: 2500, spareQty: 75, inStock: 0, toMake: 2575 },
    { id: "line-6", articleNo: "ART-1002", colour: "Maroon", size: "L", orderedQty: 2500, spareQty: 75, inStock: 0, toMake: 2575 },
  ];
  const orders: Order[] = [{ id: orderId, internalNo: "INT/PO/2026/0111", buyerName: "Urban Threads Retail Pvt. Ltd.", buyerPoNo: "UT-PO-2026-0457", orderDate: "2026-12-11", deliveryDate: "2027-01-20", preparedBy: "Admin", status: "Published", lines: rows, createdAt: "2026-12-11T09:00:00.000Z" }];
  return { articles, requirements, stocks, vendors, orders, purchaseOrders: [] };
}

export function loadData(): PurchaseOrderData {
  if (typeof window === "undefined") return seedData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedData();
    const value = JSON.parse(raw) as Partial<PurchaseOrderData>;
    const seed = seedData();
    return {
      articles: value.articles ?? seed.articles,
      requirements: value.requirements ?? seed.requirements,
      stocks: value.stocks ?? seed.stocks,
      vendors: value.vendors ?? seed.vendors,
      orders: value.orders ?? seed.orders,
      purchaseOrders: value.purchaseOrders ?? seed.purchaseOrders,
    };
  } catch {
    return seedData();
  }
}

export const formatMoney = (amount: number) => `Rs. ${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function formatDate(value: string): string {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replaceAll(" ", "-");
}
export const formatQty = (amount: number) => amount.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const lineAmount = (line: Pick<PurchaseOrderLine, "quantity" | "rate">) => line.quantity * line.rate;
export const poSubtotal = (po: PurchaseOrder) => po.lines.reduce((sum, line) => sum + lineAmount(line), 0);
export const poGst = (po: PurchaseOrder) => poSubtotal(po) * po.gstPercent / 100;
export const poTotal = (po: PurchaseOrder) => poSubtotal(po) + poGst(po);

