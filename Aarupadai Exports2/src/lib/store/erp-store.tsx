import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  add2,
  getFinancialYear,
  round2,
  sub2,
  sum2,
} from "../format";
import type {
  AppRole,
  Article,
  AuditLogEntry,
  Bill,
  CompanyProfile,
  ExtractedBillPayload,
  FabricGrade,
  FabricLot,
  FabricMovement,
  FabricStage,
  Item,
  Location,
  NotificationItem,
  NumberingSettings,
  PaymentRequest,
  PoItem,
  PoType,
  ProformaInvoice,
  PurchaseOrder,
  QcInspection,
  QcStatus,
  ShortageRecord,
  ShortageStatus,
  ToleranceSetting,
  UserProfile,
  Vendor,
  VendorBalanceRow,
  VerificationSettings,
} from "../types";
import { createInitialSeedState, type ErpDatabaseState } from "./seed";
import {
  canAcceptBill,
  computeVendorBalances,
  isBillPayable,
  matchPoFuzzy,
  matchVendorFuzzy,
  runFourCheckVerification,
} from "./verification";

const DB_STORAGE_KEY = "ae_erp_db_v1";
const OFFLINE_QUEUE_KEY = "ae_erp_offline_bill_queue_v1";

export interface OfflineQueuedBill {
  id: string;
  images: Array<{ dataUrl: string; hash: string; pageNo: number }>;
  locationId: string;
  queuedAt: string;
  retryCount: number;
  lastError: string | null;
}

export interface CreatePoInput {
  po_type: PoType;
  vendor_id: string;
  pi_id: string;
  article_id: string | null;
  gst_percent: 5 | 12;
  expected_delivery: string;
  notes: string;
  submitForApproval: boolean;
  items: Array<Omit<PoItem, "id" | "po_id" | "amount">>;
}

export interface DuplicatePoError {
  existingPoId: string;
  existingPoNumber: string;
  itemName: string;
}

interface ErpStoreContextValue {
  state: ErpDatabaseState;
  isHydrated: boolean;
  vendorBalances: VendorBalanceRow[];
  offlineQueue: OfflineQueuedBill[];
  queueOfflineBill: (item: Omit<OfflineQueuedBill, "id" | "queuedAt" | "retryCount" | "lastError">) => void;
  removeOfflineQueueItem: (id: string) => void;
  updateOfflineQueueError: (id: string, err: string) => void;
  recordAudit: (
    actor: UserProfile | null,
    action: string,
    entityType: string,
    entityId: string,
    details?: AuditLogEntry["details"],
  ) => void;
  // User & Role Management
  assignUserRoles: (actor: UserProfile, userId: string, roles: AppRole[], reason: string) => void;
  toggleUserActive: (actor: UserProfile, userId: string, active: boolean) => void;
  inviteUserByEmail: (actor: UserProfile, fullName: string, email: string, roles: AppRole[]) => UserProfile;
  registerNewUser: (fullName: string, email: string, avatarUrl?: string | null) => UserProfile;
  recordLoginEvent: (user: UserProfile) => void;
  // Master Data
  upsertVendor: (actor: UserProfile, vendor: Omit<Vendor, "id"> & { id?: string }) => Vendor;
  softDeleteVendor: (actor: UserProfile, vendorId: string, active: boolean) => void;
  importVendorsBulk: (actor: UserProfile, rows: Array<Omit<Vendor, "id">>) => number;
  upsertLocation: (actor: UserProfile, loc: Omit<Location, "id"> & { id?: string }) => Location;
  upsertGrade: (actor: UserProfile, grade: Omit<FabricGrade, "id"> & { id?: string }) => FabricGrade;
  upsertItem: (actor: UserProfile, item: Omit<Item, "id"> & { id?: string }) => Item;
  softDeleteItem: (actor: UserProfile, itemId: string, active: boolean) => void;
  importItemsBulk: (actor: UserProfile, rows: Array<Omit<Item, "id">>) => number;
  upsertPi: (actor: UserProfile, pi: Omit<ProformaInvoice, "id"> & { id?: string }) => ProformaInvoice;
  upsertArticle: (actor: UserProfile, art: Omit<Article, "id"> & { id?: string }) => Article;
  upsertTolerance: (actor: UserProfile, tol: Omit<ToleranceSetting, "id"> & { id?: string }) => ToleranceSetting;
  loadDemoData: (actor: UserProfile) => void;
  clearDemoOperationalData: (actor: UserProfile) => void;
  // Purchase Orders
  createPurchaseOrder: (
    actor: UserProfile,
    input: CreatePoInput,
  ) => { po?: PurchaseOrder; duplicate?: DuplicatePoError };
  submitPoForApproval: (actor: UserProfile, poId: string) => void;
  approvePurchaseOrder: (actor: UserProfile, poId: string) => void;
  rejectPurchaseOrder: (actor: UserProfile, poId: string, reason: string) => void;
  cancelPurchaseOrder: (actor: UserProfile, poId: string, reason: string) => void;
  // Bills & Gatekeeper
  createAndVerifyBill: (
    actor: UserProfile,
    params: {
      extracted: ExtractedBillPayload;
      images: Array<{ dataUrl: string; hash: string; pageNo: number }>;
      locationId: string;
      lotId?: string | null;
    },
  ) => Bill;
  acceptBill: (actor: UserProfile, billId: string) => Bill;
  denyBill: (actor: UserProfile, billId: string) => Bill;
  adminFixAndReverifyBill: (
    actor: UserProfile,
    billId: string,
    patch: {
      po_id?: string | null;
      vendor_id?: string | null;
      lot_id?: string | null;
      rate?: number | null;
      stated_total_meters?: number | null;
      amount?: number | null;
    },
    reason: string,
  ) => Bill;
  requestBillOverride: (actor: UserProfile, billId: string, reason: string) => Bill;
  decideBillOverride: (actor: UserProfile, billId: string, approve: boolean, comment: string) => Bill;
  // Fabric Tracker
  dispatchLotToVendor: (
    actor: UserProfile,
    params: {
      poId: string;
      lotId: string | "NEW";
      toLocationId: string;
      meters: number;
      pieces: number;
      grade: string;
    },
  ) => { movement: FabricMovement; lot: FabricLot };
  markMovementReceived: (actor: UserProfile, movementId: string) => void;
  updateShortageStatus: (
    actor: UserProfile,
    shortageId: string,
    status: ShortageStatus,
    debitNoteNo: string | null,
    notes: string,
  ) => void;
  // QC
  submitQcInspection: (
    actor: UserProfile,
    params: {
      qcId: string;
      decision: Extract<QcStatus, "approved" | "partial" | "rejected">;
      gradedA: number;
      gradedB: number;
      gradedReject: number;
      defects: string[];
      remarks: string;
      photos: string[];
      ownerOverride?: boolean;
    },
  ) => QcInspection;
  // Payments
  releasePayment: (
    actor: UserProfile,
    params: {
      vendorId: string;
      billIds: string[];
      heldBackAmount: number;
      pendingFabricReviewed: boolean;
      referenceNo: string;
      notes: string;
    },
  ) => PaymentRequest;
  // Notifications & Settings
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateVerificationSettings: (actor: UserProfile, next: VerificationSettings) => void;
  updateNumberingSettings: (actor: UserProfile, next: NumberingSettings) => void;
  updateCompanyProfile: (actor: UserProfile, next: CompanyProfile) => void;
  recordExtractionTelemetry: (success: boolean, processingMs: number) => void;
}

const ErpStoreContext = createContext<ErpStoreContextValue | null>(null);

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function stageForLocationType(locType: Location["type"] | undefined, locName: string): FabricStage {
  const lower = locName.toLowerCase();
  if (lower.includes("print")) return "printing";
  if (lower.includes("stitch")) return "stitching";
  if (locType === "processor") return "processing";
  if (locType === "godown") return "godown";
  if (locType === "supplier_premises") return "weaving";
  return "processing";
}

export function ErpStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ErpDatabaseState>(() => createInitialSeedState());
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedBill[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydrate from localStorage on client mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ErpDatabaseState;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.vendors)) {
          setState(parsed);
        }
      }
      const qRaw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (qRaw) {
        setOfflineQueue(JSON.parse(qRaw) as OfflineQueuedBill[]);
      }
    } catch {
      // Fallback to initial seed state if corrupted
    } finally {
      setIsHydrated(true);
    }
  }, []);

  // Persist state & sync across browser tabs
  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors on large base64 images
    }
  }, [state, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // Ignore storage errors
    }
  }, [offlineQueue, isHydrated]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === DB_STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue) as ErpDatabaseState);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const appendAudit = (
    draft: ErpDatabaseState,
    actor: UserProfile | null,
    action: string,
    entityType: string,
    entityId: string,
    details: AuditLogEntry["details"] = {},
  ) => {
    draft.auditLog = [
      {
        id: uid("aud"),
        user_id: actor?.id ?? "system",
        user_name: actor?.full_name ?? "System",
        action,
        entity_type: entityType,
        entity_id: entityId,
        details,
        created_at: new Date().toISOString(),
      },
      ...draft.auditLog,
    ].slice(0, 500);
  };

  const pushNotification = (
    draft: ErpDatabaseState,
    notif: Omit<NotificationItem, "id" | "read_at" | "created_at">,
  ) => {
    draft.notifications = [
      {
        ...notif,
        id: uid("not"),
        read_at: null,
        created_at: new Date().toISOString(),
      },
      ...draft.notifications,
    ].slice(0, 100);
  };

  const recordAudit = useCallback(
    (
      actor: UserProfile | null,
      action: string,
      entityType: string,
      entityId: string,
      details: AuditLogEntry["details"] = {},
    ) => {
      setState((prev) => {
        const next = structuredClone(prev);
        appendAudit(next, actor, action, entityType, entityId, details);
        return next;
      });
    },
    [],
  );

  const queueOfflineBill = useCallback(
    (item: Omit<OfflineQueuedBill, "id" | "queuedAt" | "retryCount" | "lastError">) => {
      setOfflineQueue((prev) => [
        ...prev,
        {
          ...item,
          id: uid("oq"),
          queuedAt: new Date().toISOString(),
          retryCount: 0,
          lastError: null,
        },
      ]);
    },
    [],
  );

  const removeOfflineQueueItem = useCallback((id: string) => {
    setOfflineQueue((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const updateOfflineQueueError = useCallback((id: string, err: string) => {
    setOfflineQueue((prev) =>
      prev.map((i) => (i.id === id ? { ...i, retryCount: i.retryCount + 1, lastError: err } : i)),
    );
  }, []);

  const assignUserRoles = useCallback(
    (actor: UserProfile, userId: string, roles: AppRole[], reason: string) => {
      if (!actor.roles.includes("owner") && !actor.roles.includes("admin")) {
        throw new Error("Only Owner or Admin can assign roles.");
      }
      setState((prev) => {
        const next = structuredClone(prev);
        const target = next.users.find((u) => u.id === userId);
        if (!target) throw new Error("User not found");
        const previousRoles = [...target.roles];
        target.roles = [...roles];
        next.roleHistory = [
          {
            id: uid("rh"),
            user_id: userId,
            changed_by: actor.full_name,
            previous_roles: previousRoles,
            new_roles: roles,
            reason: reason || "Updated in Admin > Users",
            created_at: new Date().toISOString(),
          },
          ...next.roleHistory,
        ];
        appendAudit(next, actor, "user.roles_updated", "user", target.email, {
          summary: `Changed roles for ${target.full_name}`,
          before: previousRoles,
          after: roles,
          reason,
        });
        return next;
      });
    },
    [],
  );

  const toggleUserActive = useCallback((actor: UserProfile, userId: string, active: boolean) => {
    if (!actor.roles.includes("owner") && !actor.roles.includes("admin")) {
      throw new Error("Only Owner or Admin can change user activation.");
    }
    setState((prev) => {
      const next = structuredClone(prev);
      const target = next.users.find((u) => u.id === userId);
      if (!target) throw new Error("User not found");
      const before = target.is_active;
      target.is_active = active;
      appendAudit(next, actor, active ? "user.activated" : "user.deactivated", "user", target.email, {
        summary: `${active ? "Activated" : "Deactivated"} ${target.full_name}`,
        before,
        after: active,
      });
      return next;
    });
  }, []);

  const inviteUserByEmail = useCallback(
    (actor: UserProfile, fullName: string, email: string, roles: AppRole[]) => {
      if (!actor.roles.includes("owner") && !actor.roles.includes("admin")) {
        throw new Error("Only Owner or Admin can invite users.");
      }
      const normalizedEmail = email.trim().toLowerCase();
      const created: UserProfile = {
        id: uid("usr"),
        full_name: fullName.trim(),
        email: normalizedEmail,
        avatar_url: null,
        phone: null,
        is_active: true,
        roles,
        last_login_at: null,
        last_activity_at: null,
        created_at: new Date().toISOString(),
      };
      setState((prev) => {
        if (prev.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
          throw new Error("A user with this email already exists.");
        }
        const next = structuredClone(prev);
        next.users.push(created);
        appendAudit(next, actor, "user.invited", "user", normalizedEmail, {
          summary: `Invited ${fullName} (${roles.join(", ") || "pending"})`,
        });
        return next;
      });
      return created;
    },
    [],
  );

  const registerNewUser = useCallback(
    (fullName: string, email: string, avatarUrl: string | null = null) => {
      const normalized = email.trim().toLowerCase();
      let resultUser: UserProfile | null = null;
      setState((prev) => {
        const existing = prev.users.find((u) => u.email.toLowerCase() === normalized);
        if (existing) {
          resultUser = existing;
          return prev;
        }
        const next = structuredClone(prev);
        const isFirstOwner = next.users.every((u) => !u.roles.includes("owner"));
        const newUser: UserProfile = {
          id: uid("usr"),
          full_name: fullName.trim() || normalized.split("@")[0] || "Staff User",
          email: normalized,
          avatar_url: avatarUrl,
          phone: null,
          is_active: true,
          roles: isFirstOwner ? ["owner"] : [],
          last_login_at: new Date().toISOString(),
          last_activity_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
        };
        next.users.push(newUser);
        appendAudit(next, newUser, "auth.signup", "user", normalized, {
          summary: isFirstOwner
            ? "First user registered and auto-assigned Owner"
            : "New user registered (pending role approval)",
        });
        resultUser = newUser;
        return next;
      });
      return (
        resultUser ?? {
          id: uid("usr"),
          full_name: fullName,
          email: normalized,
          avatar_url: avatarUrl,
          phone: null,
          is_active: true,
          roles: [],
          last_login_at: new Date().toISOString(),
          last_activity_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
        }
      );
    },
    [],
  );

  const recordLoginEvent = useCallback((user: UserProfile) => {
    setState((prev) => {
      const next = structuredClone(prev);
      const target = next.users.find((u) => u.id === user.id);
      if (target) {
        target.last_login_at = new Date().toISOString();
        target.last_activity_at = new Date().toISOString();
      }
      appendAudit(next, user, "auth.login", "user", user.email, {
        summary: `${user.full_name} signed in (${user.roles.join(", ") || "pending"})`,
      });
      return next;
    });
  }, []);

  // Master Data CRUD
  const upsertVendor = useCallback(
    (actor: UserProfile, vendor: Omit<Vendor, "id"> & { id?: string }) => {
      let saved!: Vendor;
      setState((prev) => {
        const next = structuredClone(prev);
        if (vendor.id) {
          const idx = next.vendors.findIndex((v) => v.id === vendor.id);
          if (idx >= 0) {
            const before = next.vendors[idx];
            saved = { ...vendor, id: vendor.id };
            next.vendors[idx] = saved;
            appendAudit(next, actor, "vendor.updated", "vendor", saved.name, {
              summary: `Updated vendor ${saved.name}`,
              before,
              after: saved,
            });
            return next;
          }
        }
        saved = { ...vendor, id: uid("ven") };
        next.vendors.unshift(saved);
        appendAudit(next, actor, "vendor.created", "vendor", saved.name, {
          summary: `Created vendor ${saved.name}`,
        });
        return next;
      });
      return saved;
    },
    [],
  );

  const softDeleteVendor = useCallback((actor: UserProfile, vendorId: string, active: boolean) => {
    setState((prev) => {
      const next = structuredClone(prev);
      const v = next.vendors.find((x) => x.id === vendorId);
      if (!v) return prev;
      v.is_active = active;
      appendAudit(next, actor, active ? "vendor.restored" : "vendor.archived", "vendor", v.name, {
        summary: `${active ? "Restored" : "Archived"} vendor ${v.name}`,
      });
      return next;
    });
  }, []);

  const importVendorsBulk = useCallback((actor: UserProfile, rows: Array<Omit<Vendor, "id">>) => {
    let count = 0;
    setState((prev) => {
      const next = structuredClone(prev);
      for (const r of rows) {
        if (!r.name.trim()) continue;
        next.vendors.unshift({ ...r, id: uid("ven") });
        count++;
      }
      if (count > 0) {
        appendAudit(next, actor, "vendor.csv_import", "vendor", `${count} rows`, {
          summary: `Imported ${count} vendors via CSV`,
        });
      }
      return next;
    });
    return count;
  }, []);

  const upsertLocation = useCallback(
    (actor: UserProfile, loc: Omit<Location, "id"> & { id?: string }) => {
      let saved!: Location;
      setState((prev) => {
        const next = structuredClone(prev);
        if (loc.id) {
          const idx = next.locations.findIndex((l) => l.id === loc.id);
          if (idx >= 0) {
            saved = { ...loc, id: loc.id };
            next.locations[idx] = saved;
            appendAudit(next, actor, "location.updated", "location", saved.name);
            return next;
          }
        }
        saved = { ...loc, id: uid("loc") };
        next.locations.unshift(saved);
        appendAudit(next, actor, "location.created", "location", saved.name);
        return next;
      });
      return saved;
    },
    [],
  );

  const upsertGrade = useCallback(
    (actor: UserProfile, grade: Omit<FabricGrade, "id"> & { id?: string }) => {
      let saved!: FabricGrade;
      setState((prev) => {
        const next = structuredClone(prev);
        if (grade.id) {
          const idx = next.fabricGrades.findIndex((g) => g.id === grade.id);
          if (idx >= 0) {
            saved = { ...grade, id: grade.id };
            next.fabricGrades[idx] = saved;
            appendAudit(next, actor, "grade.updated", "fabric_grade", saved.code);
            return next;
          }
        }
        saved = { ...grade, id: uid("grd") };
        next.fabricGrades.unshift(saved);
        appendAudit(next, actor, "grade.created", "fabric_grade", saved.code);
        return next;
      });
      return saved;
    },
    [],
  );

  const upsertItem = useCallback(
    (actor: UserProfile, item: Omit<Item, "id"> & { id?: string }) => {
      let saved!: Item;
      setState((prev) => {
        const next = structuredClone(prev);
        if (item.id) {
          const idx = next.items.findIndex((i) => i.id === item.id);
          if (idx >= 0) {
            saved = { ...item, id: item.id };
            next.items[idx] = saved;
            appendAudit(next, actor, "item.updated", "item", saved.name);
            return next;
          }
        }
        saved = { ...item, id: uid("itm") };
        next.items.unshift(saved);
        appendAudit(next, actor, "item.created", "item", saved.name);
        return next;
      });
      return saved;
    },
    [],
  );

  const softDeleteItem = useCallback((actor: UserProfile, itemId: string, active: boolean) => {
    setState((prev) => {
      const next = structuredClone(prev);
      const item = next.items.find((i) => i.id === itemId);
      if (!item) return prev;
      item.is_active = active;
      appendAudit(next, actor, active ? "item.restored" : "item.archived", "item", item.name);
      return next;
    });
  }, []);

  const importItemsBulk = useCallback((actor: UserProfile, rows: Array<Omit<Item, "id">>) => {
    let count = 0;
    setState((prev) => {
      const next = structuredClone(prev);
      for (const r of rows) {
        if (!r.name.trim()) continue;
        next.items.unshift({ ...r, id: uid("itm") });
        count++;
      }
      if (count > 0) {
        appendAudit(next, actor, "item.csv_import", "item", `${count} rows`, {
          summary: `Imported ${count} items via CSV`,
        });
      }
      return next;
    });
    return count;
  }, []);

  const upsertPi = useCallback(
    (actor: UserProfile, pi: Omit<ProformaInvoice, "id"> & { id?: string }) => {
      let saved!: ProformaInvoice;
      setState((prev) => {
        const next = structuredClone(prev);
        if (pi.id) {
          const idx = next.pis.findIndex((p) => p.id === pi.id);
          if (idx >= 0) {
            saved = { ...pi, id: pi.id };
            next.pis[idx] = saved;
            appendAudit(next, actor, "pi.updated", "pi", saved.pi_number);
            return next;
          }
        }
        saved = { ...pi, id: uid("pi") };
        next.pis.unshift(saved);
        appendAudit(next, actor, "pi.created", "pi", saved.pi_number);
        return next;
      });
      return saved;
    },
    [],
  );

  const upsertArticle = useCallback(
    (actor: UserProfile, art: Omit<Article, "id"> & { id?: string }) => {
      let saved!: Article;
      setState((prev) => {
        const next = structuredClone(prev);
        if (art.id) {
          const idx = next.articles.findIndex((a) => a.id === art.id);
          if (idx >= 0) {
            saved = { ...art, id: art.id };
            next.articles[idx] = saved;
            appendAudit(next, actor, "article.updated", "article", saved.article_number);
            return next;
          }
        }
        saved = { ...art, id: uid("art") };
        next.articles.unshift(saved);
        appendAudit(next, actor, "article.created", "article", saved.article_number);
        return next;
      });
      return saved;
    },
    [],
  );

  const upsertTolerance = useCallback(
    (actor: UserProfile, tol: Omit<ToleranceSetting, "id"> & { id?: string }) => {
      if (!actor.roles.includes("owner")) {
        throw new Error("Only Owner can modify tolerance rules.");
      }
      let saved!: ToleranceSetting;
      setState((prev) => {
        const next = structuredClone(prev);
        if (tol.id) {
          const idx = next.toleranceSettings.findIndex((t) => t.id === tol.id);
          if (idx >= 0) {
            const before = next.toleranceSettings[idx];
            saved = { ...tol, id: tol.id };
            next.toleranceSettings[idx] = saved;
            appendAudit(next, actor, "tolerance.updated", "tolerance", saved.scope, {
              before,
              after: saved,
            });
            return next;
          }
        }
        saved = { ...tol, id: uid("tol") };
        next.toleranceSettings.unshift(saved);
        appendAudit(next, actor, "tolerance.created", "tolerance", saved.scope, { after: saved });
        return next;
      });
      return saved;
    },
    [],
  );

  const loadDemoData = useCallback((actor: UserProfile) => {
    const fresh = createInitialSeedState();
    setState((prev) => {
      appendAudit(fresh, actor, "data.demo_loaded", "system", "seed", {
        summary: "Loaded Karur textile demo dataset",
      });
      return {
        ...fresh,
        users: prev.users.length > 0 ? prev.users : fresh.users,
      };
    });
  }, []);

  const clearDemoOperationalData = useCallback((actor: UserProfile) => {
    if (!actor.roles.includes("owner")) {
      throw new Error("Only Owner can clear operational demo data.");
    }
    setState((prev) => {
      const next = structuredClone(prev);
      next.purchaseOrders = [];
      next.bills = [];
      next.fabricLots = [];
      next.fabricMovements = [];
      next.shortages = [];
      next.qcInspections = [];
      next.paymentRequests = [];
      next.notifications = [];
      next.poCounter = 1;
      next.billCodeCounter = 100;
      next.lotCounter = 1;
      appendAudit(next, actor, "data.demo_cleared", "system", "operational", {
        summary: "Cleared transactional demo data (kept users & master data)",
      });
      return next;
    });
  }, []);

  // Purchase Orders
  const createPurchaseOrder = useCallback(
    (actor: UserProfile, input: CreatePoInput) => {
      // Server-enforced duplicate PO check: active (not cancelled/rejected) PO with same vendor + PI + article + item
      for (const newItem of input.items) {
        const dupPo = state.purchaseOrders.find(
          (po) =>
            po.status !== "cancelled" &&
            po.status !== "rejected" &&
            po.vendor_id === input.vendor_id &&
            po.pi_id === input.pi_id &&
            (po.article_id ?? null) === (input.article_id ?? null) &&
            po.items.some((i) => i.item_id === newItem.item_id),
        );
        if (dupPo) {
          const itemName =
            state.items.find((i) => i.id === newItem.item_id)?.name ?? newItem.description;
          return {
            duplicate: {
              existingPoId: dupPo.id,
              existingPoNumber: dupPo.po_number,
              itemName,
            },
          };
        }
      }

      const poId = uid("po");
      const fy = getFinancialYear(new Date(), state.numberingSettings.fy_start_month);
      const seq = String(state.poCounter).padStart(4, "0");
      const poNumber = `${state.numberingSettings.po_prefix}/${fy}/${seq}`;

      const items: PoItem[] = input.items.map((it) => ({
        ...it,
        id: uid("poi"),
        po_id: poId,
        amount: round2(it.ordered_qty * it.rate),
      }));
      const subtotal = sum2(items.map((i) => i.amount));
      const gstAmount = round2((subtotal * input.gst_percent) / 100);
      const totalAmount = add2(subtotal, gstAmount);
      const nowIso = new Date().toISOString();

      const newPo: PurchaseOrder = {
        id: poId,
        po_number: poNumber,
        po_type: input.po_type,
        vendor_id: input.vendor_id,
        pi_id: input.pi_id,
        article_id: input.article_id,
        status: input.submitForApproval ? "pending_approval" : "draft",
        gst_percent: input.gst_percent,
        subtotal,
        gst_amount: gstAmount,
        total_amount: totalAmount,
        issued_at: null,
        submitted_at: input.submitForApproval ? nowIso : null,
        approved_by: null,
        approved_at: null,
        rejection_reason: null,
        expected_delivery: input.expected_delivery,
        notes: input.notes,
        created_by: actor.id,
        created_at: nowIso,
        items,
      };

      setState((prev) => {
        const next = structuredClone(prev);
        next.purchaseOrders.unshift(newPo);
        next.poCounter += 1;
        appendAudit(
          next,
          actor,
          input.submitForApproval ? "po.submitted" : "po.created",
          "purchase_order",
          poNumber,
          { summary: `Created PO ${poNumber} (${newPo.status})` },
        );
        if (input.submitForApproval) {
          const vName = next.vendors.find((v) => v.id === input.vendor_id)?.name ?? "Vendor";
          pushNotification(next, {
            user_id: "all_owners",
            type: "po_approval",
            title: `PO Awaiting Approval: ${poNumber}`,
            body: `${vName} — ₹${totalAmount.toLocaleString("en-IN")}`,
            link: `/purchase-orders/${poId}`,
          });
        }
        return next;
      });

      return { po: newPo };
    },
    [state.purchaseOrders, state.items, state.numberingSettings, state.poCounter],
  );

  const submitPoForApproval = useCallback((actor: UserProfile, poId: string) => {
    setState((prev) => {
      const next = structuredClone(prev);
      const po = next.purchaseOrders.find((p) => p.id === poId);
      if (!po || po.status !== "draft") return prev;
      po.status = "pending_approval";
      po.submitted_at = new Date().toISOString();
      const vName = next.vendors.find((v) => v.id === po.vendor_id)?.name ?? "Vendor";
      appendAudit(next, actor, "po.submitted", "purchase_order", po.po_number, {
        summary: `Submitted ${po.po_number} for Owner approval`,
      });
      pushNotification(next, {
        user_id: "all_owners",
        type: "po_approval",
        title: `PO Awaiting Approval: ${po.po_number}`,
        body: `${vName} — ₹${po.total_amount.toLocaleString("en-IN")}`,
        link: `/purchase-orders/${po.id}`,
      });
      return next;
    });
  }, []);

  const approvePurchaseOrder = useCallback((actor: UserProfile, poId: string) => {
    if (!actor.roles.includes("owner")) {
      throw new Error("Only the Owner can approve Purchase Orders.");
    }
    setState((prev) => {
      const next = structuredClone(prev);
      const po = next.purchaseOrders.find((p) => p.id === poId);
      if (!po) throw new Error("PO not found");
      if (po.status !== "pending_approval" && po.status !== "draft") {
        throw new Error(`Cannot approve PO in status "${po.status}"`);
      }
      const nowIso = new Date().toISOString();
      po.status = "approved";
      po.approved_by = actor.id;
      po.approved_at = nowIso;
      po.issued_at = nowIso;
      appendAudit(next, actor, "po.approved", "purchase_order", po.po_number, {
        summary: `Owner approved PO ${po.po_number}`,
      });
      return next;
    });
  }, []);

  const rejectPurchaseOrder = useCallback((actor: UserProfile, poId: string, reason: string) => {
    if (!actor.roles.includes("owner")) {
      throw new Error("Only the Owner can reject Purchase Orders.");
    }
    if (!reason.trim()) {
      throw new Error("Rejection reason is mandatory.");
    }
    setState((prev) => {
      const next = structuredClone(prev);
      const po = next.purchaseOrders.find((p) => p.id === poId);
      if (!po) throw new Error("PO not found");
      po.status = "rejected";
      po.rejection_reason = reason.trim();
      appendAudit(next, actor, "po.rejected", "purchase_order", po.po_number, {
        summary: `Owner rejected PO ${po.po_number}`,
        reason,
      });
      return next;
    });
  }, []);

  const cancelPurchaseOrder = useCallback((actor: UserProfile, poId: string, reason: string) => {
    if (!actor.roles.includes("owner") && !actor.roles.includes("admin")) {
      throw new Error("Only Owner or Admin can cancel Purchase Orders.");
    }
    setState((prev) => {
      const next = structuredClone(prev);
      const po = next.purchaseOrders.find((p) => p.id === poId);
      if (!po) throw new Error("PO not found");
      po.status = "cancelled";
      po.rejection_reason = reason.trim() || "Cancelled";
      appendAudit(next, actor, "po.cancelled", "purchase_order", po.po_number, {
        summary: `Cancelled PO ${po.po_number}`,
        reason,
      });
      return next;
    });
  }, []);

  // Helper to create receive movement & QC item when bill is accepted / overridden
  const finalizeAcceptedBillEffects = (
    draft: ErpDatabaseState,
    bill: Bill,
    actor: UserProfile,
    isOverride: boolean,
  ) => {
    if (!bill.verification_code) {
      bill.verification_code = `AE-B-${String(draft.billCodeCounter).padStart(6, "0")}`;
      draft.billCodeCounter += 1;
    }
    bill.accepted_at = new Date().toISOString();
    bill.status = isOverride ? "override_approved" : "accepted";
    bill.acceptance_status = isOverride ? "override_approved" : "accepted";
    bill.transit_status = "cleared";

    const po = bill.po_id ? draft.purchaseOrders.find((p) => p.id === bill.po_id) : null;
    const vendorLoc = bill.vendor_id
      ? draft.locations.find((l) => l.vendor_id === bill.vendor_id)
      : null;

    // Ensure a lot exists or update existing lot
    let lot = bill.lot_id ? draft.fabricLots.find((l) => l.id === bill.lot_id) : undefined;
    if (!lot && po) {
      lot = draft.fabricLots.find((l) => l.pi_id === po.pi_id && l.article_id === po.article_id);
    }
    if (!lot) {
      const lotNo = `AE-L-${String(draft.lotCounter).padStart(4, "0")}`;
      draft.lotCounter += 1;
      lot = {
        id: uid("lot"),
        lot_number: lotNo,
        pi_id: po?.pi_id ?? draft.pis[0]?.id ?? "pi-2026-101",
        article_id: po?.article_id ?? draft.articles[0]?.id ?? "art-101-a",
        item_id: po?.items[0]?.item_id ?? draft.items[0]?.id ?? "itm-greige-twill",
        quality_grade_id: bill.quality_grade_id ?? "grd-a",
        current_location_id: bill.location_id,
        current_stage: "godown",
        status: "active",
        initial_meters: bill.stated_total_meters ?? 0,
        current_meters: bill.stated_total_meters ?? 0,
        updated_at: new Date().toISOString(),
      };
      draft.fabricLots.unshift(lot);
    } else {
      lot.current_location_id = bill.location_id;
      lot.current_stage = "godown";
      lot.current_meters = bill.stated_total_meters ?? lot.current_meters;
      lot.status = isOverride ? "disputed" : "active";
      lot.updated_at = new Date().toISOString();
    }
    bill.lot_id = lot.id;

    // Close any in_transit movement for this lot, and record receive movement
    for (const mov of draft.fabricMovements) {
      if (mov.lot_id === lot.id && mov.status === "in_transit") {
        mov.status = "received";
        mov.received_at = new Date().toISOString();
      }
    }
    draft.fabricMovements.unshift({
      id: uid("mov"),
      lot_id: lot.id,
      movement_type: "receive",
      from_location_id: vendorLoc?.id ?? "loc-akana",
      to_location_id: bill.location_id,
      meters: bill.stated_total_meters ?? 0,
      pieces: bill.stated_total_pieces ?? 0,
      grade: "A",
      reference_bill_id: bill.id,
      po_id: bill.po_id,
      challan_code: bill.invoice_number,
      dispatched_at: bill.invoice_date ?? new Date().toISOString(),
      received_at: new Date().toISOString(),
      status: "received",
      created_by: actor.id,
    });

    // Ensure QC queue entry exists
    const existingQc = draft.qcInspections.find((q) => q.bill_id === bill.id);
    if (!existingQc) {
      draft.qcInspections.unshift({
        id: uid("qc"),
        bill_id: bill.id,
        lot_id: lot.id,
        vendor_id: bill.vendor_id,
        received_meters: bill.stated_total_meters ?? 0,
        inspector_id: null,
        status: "pending",
        graded_meters_a: bill.stated_total_meters ?? 0,
        graded_meters_b: 0,
        graded_meters_reject: 0,
        defects: [],
        remarks: "",
        photos: [],
        inspected_at: null,
        created_at: new Date().toISOString(),
      });
    }

    pushNotification(draft, {
      user_id: "all_qc",
      type: "qc_result",
      title: `New Lot Ready for QC: ${bill.verification_code}`,
      body: `${bill.supplier_name_raw} — ${(bill.stated_total_meters ?? 0).toLocaleString("en-IN")} m`,
      link: "/qc",
    });
  };

  const createAndVerifyBill = useCallback(
    (
      actor: UserProfile,
      params: {
        extracted: ExtractedBillPayload;
        images: Array<{ dataUrl: string; hash: string; pageNo: number }>;
        locationId: string;
        lotId?: string | null;
      },
    ) => {
      let createdBill!: Bill;
      setState((prev) => {
        const next = structuredClone(prev);
        const billId = uid("bill");
        const matchedVendor = matchVendorFuzzy(
          next.vendors,
          params.extracted.supplier_gstin,
          params.extracted.supplier_name,
        );
        const matchedPo = matchPoFuzzy(next.purchaseOrders, params.extracted.po_number);
        const targetLot =
          (params.lotId ? next.fabricLots.find((l) => l.id === params.lotId) : null) ??
          (matchedPo
            ? next.fabricLots.find((l) => l.pi_id === matchedPo.pi_id)
            : null);

        const draftBill: Bill = {
          id: billId,
          verification_code: null,
          status: "extracted",
          document_type: params.extracted.document_type,
          vendor_id: matchedVendor?.id ?? null,
          supplier_name_raw: params.extracted.supplier_name ?? "Unknown Supplier",
          supplier_gstin_raw: params.extracted.supplier_gstin,
          invoice_number: params.extracted.invoice_number,
          invoice_date: params.extracted.invoice_date,
          po_id: matchedPo?.id ?? null,
          po_number_raw: params.extracted.po_number,
          pi_number: params.extracted.pi_number,
          article_number: params.extracted.article_number,
          quality_grade_id:
            next.fabricGrades.find(
              (g) =>
                g.code.toLowerCase() === (params.extracted.quality_grade ?? "").toLowerCase(),
            )?.id ?? "grd-a",
          lot_id: targetLot?.id ?? null,
          stated_total_meters: params.extracted.total_meters_stated,
          stated_total_pieces: params.extracted.total_pieces_stated,
          handwritten_total_meters: params.extracted.handwritten_total_if_any,
          rate: params.extracted.rate,
          gst_percent: params.extracted.gst_percent ?? matchedPo?.gst_percent ?? 5,
          amount: params.extracted.total_amount,
          ai_raw: params.extracted,
          confidence: params.extracted.confidence,
          received_by: actor.id,
          received_at: new Date().toISOString(),
          location_id: params.locationId,
          lines: params.extracted.line_items.map((l, idx) => ({
            id: uid("bl"),
            bill_id: billId,
            line_no: idx + 1,
            roll_number: l.roll_or_piece_no,
            meters: l.meters,
            pieces: l.pieces,
            quality: l.quality,
          })),
          images: params.images.map((im) => ({
            id: uid("bimg"),
            bill_id: billId,
            storage_path: `bill-images/${billId}/page-${im.pageNo}.jpg`,
            data_url: im.dataUrl,
            hash: im.hash,
            page_no: im.pageNo,
          })),
          checks: [],
          corrections: [],
          override_requested_by: null,
          override_request_reason: null,
          override_approved_by: null,
          override_comment: null,
          accepted_at: null,
          transit_status: "pending",
          acceptance_status: "pending",
          qc_status: "pending",
          paid_at: null,
          payment_id: null,
        };

        const verification = runFourCheckVerification({
          bill: draftBill,
          allBills: next.bills,
          purchaseOrders: next.purchaseOrders,
          vendors: next.vendors,
          locations: next.locations,
          fabricLots: next.fabricLots,
          fabricMovements: next.fabricMovements,
          toleranceSettings: next.toleranceSettings,
          settings: next.verificationSettings,
          runNo: 1,
        });

        draftBill.checks = verification.checks;
        draftBill.status = verification.overall === "pass" ? "verified_pass" : "verified_fail";
        draftBill.acceptance_status = verification.overall === "pass" ? "pending" : "denied";

        if (verification.overall === "fail") {
          pushNotification(next, {
            user_id: "all_admins",
            type: "bill_denied",
            title: `Bill Failed Gate: ${draftBill.invoice_number ?? draftBill.supplier_name_raw}`,
            body: verification.checks
              .filter((c) => c.result === "fail")
              .map((c) => c.message_en)
              .join(" | "),
            link: `/bills/${draftBill.id}`,
          });
          if (verification.shortageBeyondTolerance && draftBill.vendor_id && draftBill.lot_id) {
            next.shortages.unshift({
              id: uid("sht"),
              vendor_id: draftBill.vendor_id,
              lot_id: draftBill.lot_id,
              bill_id: draftBill.id,
              qc_id: null,
              short_meters: verification.shortageBeyondTolerance.shortMeters,
              short_percent: verification.shortageBeyondTolerance.shortPercent,
              amount: verification.shortageBeyondTolerance.amount,
              source: "bill_tolerance",
              status: "open",
              debit_note_no: null,
              notes: `Auto-logged from denied bill ${draftBill.invoice_number ?? draftBill.id}`,
              created_at: new Date().toISOString(),
            });
          }
        }

        next.bills.unshift(draftBill);
        appendAudit(
          next,
          actor,
          verification.overall === "pass" ? "bill.verified_pass" : "bill.verified_fail",
          "bill",
          draftBill.invoice_number ?? draftBill.id,
          {
            summary: `Extracted & verified (${verification.overall.toUpperCase()})`,
          },
        );
        createdBill = draftBill;
        return next;
      });
      return createdBill;
    },
    [],
  );

  const acceptBill = useCallback((actor: UserProfile, billId: string) => {
    let updated!: Bill;
    setState((prev) => {
      const next = structuredClone(prev);
      const bill = next.bills.find((b) => b.id === billId);
      if (!bill) throw new Error("Bill not found");
      if (!canAcceptBill(bill)) {
        throw new Error(
          "GATE BLOCKED: Bill failed one or more automated checks and cannot be accepted.",
        );
      }
      finalizeAcceptedBillEffects(next, bill, actor, false);
      appendAudit(next, actor, "bill.accepted", "bill", bill.verification_code ?? bill.id, {
        summary: `Accepted bill ${bill.invoice_number ?? bill.id} and generated ${bill.verification_code}`,
      });
      updated = bill;
      return next;
    });
    return updated;
  }, []);

  const denyBill = useCallback((actor: UserProfile, billId: string) => {
    let updated!: Bill;
    setState((prev) => {
      const next = structuredClone(prev);
      const bill = next.bills.find((b) => b.id === billId);
      if (!bill) throw new Error("Bill not found");
      bill.status = "denied";
      bill.acceptance_status = "denied";
      appendAudit(next, actor, "bill.denied", "bill", bill.invoice_number ?? bill.id, {
        summary: `Staff reported denied bill to Admin queue`,
      });
      pushNotification(next, {
        user_id: "all_admins",
        type: "bill_denied",
        title: `Denied Bill Reported: ${bill.invoice_number ?? bill.supplier_name_raw}`,
        body: "Needs Admin root-cause fix or Owner override review.",
        link: `/admin?tab=denied`,
      });
      updated = bill;
      return next;
    });
    return updated;
  }, []);

  const adminFixAndReverifyBill = useCallback(
    (
      actor: UserProfile,
      billId: string,
      patch: {
        po_id?: string | null;
        vendor_id?: string | null;
        lot_id?: string | null;
        rate?: number | null;
        stated_total_meters?: number | null;
        amount?: number | null;
      },
      reason: string,
    ) => {
      if (!actor.roles.includes("admin") && !actor.roles.includes("owner")) {
        throw new Error("Only Admin or Owner can fix denied bills.");
      }
      if (!reason.trim()) {
        throw new Error("A mandatory reason is required for any bill correction.");
      }
      let updated!: Bill;
      setState((prev) => {
        const next = structuredClone(prev);
        const bill = next.bills.find((b) => b.id === billId);
        if (!bill) throw new Error("Bill not found");

        const before: Record<string, unknown> = {
          po_id: bill.po_id,
          vendor_id: bill.vendor_id,
          lot_id: bill.lot_id,
          rate: bill.rate,
          stated_total_meters: bill.stated_total_meters,
          amount: bill.amount,
        };

        if (patch.po_id !== undefined) {
          bill.po_id = patch.po_id;
          const po = patch.po_id ? next.purchaseOrders.find((p) => p.id === patch.po_id) : null;
          if (po) bill.po_number_raw = po.po_number;
        }
        if (patch.vendor_id !== undefined) {
          bill.vendor_id = patch.vendor_id;
        }
        if (patch.lot_id !== undefined) {
          bill.lot_id = patch.lot_id;
        }
        if (patch.rate !== undefined) bill.rate = patch.rate;
        if (patch.stated_total_meters !== undefined) {
          bill.stated_total_meters = patch.stated_total_meters;
        }
        if (patch.amount !== undefined) bill.amount = patch.amount;

        const after: Record<string, unknown> = {
          po_id: bill.po_id,
          vendor_id: bill.vendor_id,
          lot_id: bill.lot_id,
          rate: bill.rate,
          stated_total_meters: bill.stated_total_meters,
          amount: bill.amount,
        };

        bill.corrections.unshift({
          id: uid("cor"),
          bill_id: bill.id,
          corrected_by: actor.full_name,
          reason: reason.trim(),
          before,
          after,
          created_at: new Date().toISOString(),
        });

        const nextRun =
          bill.checks.length > 0 ? Math.max(...bill.checks.map((c) => c.run_no)) + 1 : 1;
        const verification = runFourCheckVerification({
          bill,
          allBills: next.bills,
          purchaseOrders: next.purchaseOrders,
          vendors: next.vendors,
          locations: next.locations,
          fabricLots: next.fabricLots,
          fabricMovements: next.fabricMovements,
          toleranceSettings: next.toleranceSettings,
          settings: next.verificationSettings,
          runNo: nextRun,
        });
        bill.checks = [...bill.checks, ...verification.checks];
        bill.status = verification.overall === "pass" ? "verified_pass" : "denied";
        if (verification.overall === "pass") {
          bill.acceptance_status = "pending";
        }

        appendAudit(next, actor, "bill.reverified", "bill", bill.invoice_number ?? bill.id, {
          summary: `Admin fixed & re-verified bill (${verification.overall.toUpperCase()})`,
          reason: reason.trim(),
          before,
          after,
        });
        updated = bill;
        return next;
      });
      return updated;
    },
    [],
  );

  const requestBillOverride = useCallback((actor: UserProfile, billId: string, reason: string) => {
    if (!actor.roles.includes("admin") && !actor.roles.includes("owner")) {
      throw new Error("Only Admin or Owner can request an override.");
    }
    if (!reason.trim()) {
      throw new Error("Override request reason is mandatory.");
    }
    let updated!: Bill;
    setState((prev) => {
      const next = structuredClone(prev);
      const bill = next.bills.find((b) => b.id === billId);
      if (!bill) throw new Error("Bill not found");
      bill.status = "override_requested";
      bill.override_requested_by = actor.id;
      bill.override_request_reason = reason.trim();
      appendAudit(next, actor, "bill.override_requested", "bill", bill.invoice_number ?? bill.id, {
        summary: `Requested Owner override for ${bill.invoice_number ?? bill.id}`,
        reason: reason.trim(),
      });
      pushNotification(next, {
        user_id: "all_owners",
        type: "override_request",
        title: `Override Requested: ${bill.invoice_number ?? bill.supplier_name_raw}`,
        body: reason.trim(),
        link: `/admin?tab=overrides`,
      });
      updated = bill;
      return next;
    });
    return updated;
  }, []);

  const decideBillOverride = useCallback(
    (actor: UserProfile, billId: string, approve: boolean, comment: string) => {
      if (!actor.roles.includes("owner")) {
        throw new Error("Only the Owner can approve or reject bill overrides.");
      }
      if (!comment.trim()) {
        throw new Error("Owner comment is mandatory for override decisions.");
      }
      let updated!: Bill;
      setState((prev) => {
        const next = structuredClone(prev);
        const bill = next.bills.find((b) => b.id === billId);
        if (!bill) throw new Error("Bill not found");
        bill.override_approved_by = actor.id;
        bill.override_comment = comment.trim();
        if (approve) {
          finalizeAcceptedBillEffects(next, bill, actor, true);
        } else {
          bill.status = "denied";
          bill.acceptance_status = "denied";
        }
        appendAudit(
          next,
          actor,
          approve ? "bill.override_approved" : "bill.override_rejected",
          "bill",
          bill.invoice_number ?? bill.id,
          {
            summary: approve
              ? `OWNER OVERRIDE APPROVED for ${bill.invoice_number ?? bill.id}`
              : `Owner rejected override for ${bill.invoice_number ?? bill.id}`,
            reason: comment.trim(),
            override: approve,
          },
        );
        pushNotification(next, {
          user_id: "all_admins",
          type: "override_decision",
          title: `Override ${approve ? "Approved" : "Rejected"}: ${bill.invoice_number ?? bill.id}`,
          body: comment.trim(),
          link: `/bills/${bill.id}`,
        });
        updated = bill;
        return next;
      });
      return updated;
    },
    [],
  );

  // Fabric Tracker
  const dispatchLotToVendor = useCallback(
    (
      actor: UserProfile,
      params: {
        poId: string;
        lotId: string | "NEW";
        toLocationId: string;
        meters: number;
        pieces: number;
        grade: string;
      },
    ) => {
      if (params.meters <= 0) throw new Error("Dispatch meters must be greater than 0.");
      let out!: { movement: FabricMovement; lot: FabricLot };
      setState((prev) => {
        const next = structuredClone(prev);
        const po = next.purchaseOrders.find((p) => p.id === params.poId);
        if (!po || po.status !== "approved") {
          throw new Error("Dispatch requires an approved Purchase Order.");
        }
        const toLoc = next.locations.find((l) => l.id === params.toLocationId);
        if (!toLoc) throw new Error("Destination location not found.");
        const godown = next.locations.find((l) => l.type === "godown") ?? next.locations[0]!;

        let lot =
          params.lotId !== "NEW"
            ? next.fabricLots.find((l) => l.id === params.lotId)
            : undefined;
        if (!lot) {
          const lotNo = `AE-L-${String(next.lotCounter).padStart(4, "0")}`;
          next.lotCounter += 1;
          lot = {
            id: uid("lot"),
            lot_number: lotNo,
            pi_id: po.pi_id,
            article_id: po.article_id ?? next.articles[0]?.id ?? "",
            item_id: po.items[0]?.item_id ?? next.items[0]?.id ?? "",
            quality_grade_id: po.items[0]?.quality_grade_id ?? "grd-a",
            current_location_id: toLoc.id,
            current_stage: stageForLocationType(toLoc.type, toLoc.name),
            status: "in_transit",
            initial_meters: params.meters,
            current_meters: params.meters,
            updated_at: new Date().toISOString(),
          };
          next.fabricLots.unshift(lot);
        } else {
          lot.current_location_id = toLoc.id;
          lot.current_stage = stageForLocationType(toLoc.type, toLoc.name);
          lot.status = "in_transit";
          lot.updated_at = new Date().toISOString();
        }

        const challanCode = `AE-DC-${String(next.fabricMovements.length + 10).padStart(4, "0")}`;
        const movement: FabricMovement = {
          id: uid("mov"),
          lot_id: lot.id,
          movement_type: "dispatch",
          from_location_id: godown.id,
          to_location_id: toLoc.id,
          meters: params.meters,
          pieces: params.pieces,
          grade: params.grade,
          reference_bill_id: null,
          po_id: po.id,
          challan_code: challanCode,
          dispatched_at: new Date().toISOString(),
          received_at: null,
          status: "in_transit",
          created_by: actor.id,
        };
        next.fabricMovements.unshift(movement);
        appendAudit(next, actor, "fabric.dispatched", "fabric_lot", lot.lot_number, {
          summary: `Dispatched ${params.meters} m of ${lot.lot_number} to ${toLoc.name} (${challanCode})`,
        });
        out = { movement, lot };
        return next;
      });
      return out;
    },
    [],
  );

  const markMovementReceived = useCallback((actor: UserProfile, movementId: string) => {
    setState((prev) => {
      const next = structuredClone(prev);
      const mov = next.fabricMovements.find((m) => m.id === movementId);
      if (!mov) return prev;
      mov.status = "received";
      mov.received_at = new Date().toISOString();
      const lot = next.fabricLots.find((l) => l.id === mov.lot_id);
      if (lot) {
        lot.status = "active";
        lot.updated_at = new Date().toISOString();
      }
      appendAudit(next, actor, "fabric.transit_received", "fabric_movement", mov.challan_code ?? mov.id);
      return next;
    });
  }, []);

  const updateShortageStatus = useCallback(
    (
      actor: UserProfile,
      shortageId: string,
      status: ShortageStatus,
      debitNoteNo: string | null,
      notes: string,
    ) => {
      if (!actor.roles.includes("owner") && !actor.roles.includes("admin")) {
        throw new Error("Only Owner or Admin can update shortage settlements.");
      }
      setState((prev) => {
        const next = structuredClone(prev);
        const s = next.shortages.find((x) => x.id === shortageId);
        if (!s) throw new Error("Shortage record not found");
        const before = { status: s.status, debit_note_no: s.debit_note_no };
        s.status = status;
        s.debit_note_no = debitNoteNo;
        s.notes = notes;
        appendAudit(next, actor, "shortage.updated", "shortage", s.id, {
          summary: `Updated shortage ${s.id} to ${status}`,
          before,
          after: { status, debit_note_no: debitNoteNo },
        });
        return next;
      });
    },
    [],
  );

  // QC Inspection
  const submitQcInspection = useCallback(
    (
      actor: UserProfile,
      params: {
        qcId: string;
        decision: Extract<QcStatus, "approved" | "partial" | "rejected">;
        gradedA: number;
        gradedB: number;
        gradedReject: number;
        defects: string[];
        remarks: string;
        photos: string[];
        ownerOverride?: boolean;
      },
    ) => {
      if (!actor.roles.includes("qc") && !actor.roles.includes("owner")) {
        throw new Error("Only QC or Owner can submit QC inspections.");
      }
      let updated!: QcInspection;
      setState((prev) => {
        const next = structuredClone(prev);
        const qc = next.qcInspections.find((q) => q.id === params.qcId);
        if (!qc) throw new Error("QC inspection not found");
        if (qc.status === "approved" && !params.ownerOverride) {
          throw new Error("QC already approved. Owner override is required to modify.");
        }
        if (qc.status === "approved" && params.ownerOverride && !actor.roles.includes("owner")) {
          throw new Error("Only Owner can override an approved QC inspection.");
        }
        const total = add2(params.gradedA, add2(params.gradedB, params.gradedReject));
        if (Math.abs(sub2(total, qc.received_meters)) > 0.05) {
          throw new Error(
            `Graded meters (${total.toFixed(2)} m) must equal received meters (${qc.received_meters.toFixed(2)} m).`,
          );
        }
        if ((params.decision === "rejected" || params.decision === "partial") && !params.remarks.trim()) {
          throw new Error("Remarks / rejection reason is required for partial or rejected lots.");
        }

        qc.status = params.decision;
        qc.inspector_id = actor.id;
        qc.graded_meters_a = round2(params.gradedA);
        qc.graded_meters_b = round2(params.gradedB);
        qc.graded_meters_reject = round2(params.gradedReject);
        qc.defects = params.defects;
        qc.remarks = params.remarks.trim();
        qc.photos = params.photos;
        qc.inspected_at = new Date().toISOString();

        const bill = next.bills.find((b) => b.id === qc.bill_id);
        if (bill) {
          bill.qc_status = params.decision;
        }

        if ((params.decision === "rejected" || params.decision === "partial") && params.gradedReject > 0 && qc.vendor_id && qc.lot_id) {
          const pct = round2((params.gradedReject / Math.max(1, qc.received_meters)) * 100);
          next.shortages.unshift({
            id: uid("sht"),
            vendor_id: qc.vendor_id,
            lot_id: qc.lot_id,
            bill_id: qc.bill_id,
            qc_id: qc.id,
            short_meters: round2(params.gradedReject),
            short_percent: pct,
            amount: round2(params.gradedReject * (bill?.rate ?? 84)),
            source: "qc_rejection",
            status: "open",
            debit_note_no: null,
            notes: `QC ${params.decision}: ${params.remarks.trim()}`,
            created_at: new Date().toISOString(),
          });
        }

        appendAudit(next, actor, `qc.${params.decision}`, "qc_inspection", bill?.verification_code ?? qc.id, {
          summary: `QC ${params.decision}: A=${params.gradedA}m, B=${params.gradedB}m, Rej=${params.gradedReject}m`,
          override: Boolean(params.ownerOverride),
        });
        pushNotification(next, {
          user_id: "all_owners",
          type: "qc_result",
          title: `QC ${params.decision.toUpperCase()}: ${bill?.verification_code ?? qc.id}`,
          body: `A: ${params.gradedA} m | B: ${params.gradedB} m | Reject: ${params.gradedReject} m`,
          link: "/payments",
        });
        pushNotification(next, {
          user_id: "all_accounts",
          type: params.decision === "approved" ? "payment_ready" : "qc_result",
          title: `QC ${params.decision.toUpperCase()}: ${bill?.invoice_number ?? qc.id}`,
          body:
            params.decision === "approved"
              ? "3-stage payment gate updated — review in Payments."
              : `Hold/Rejection recorded: ${params.remarks}`,
          link: "/payments",
        });
        updated = qc;
        return next;
      });
      return updated;
    },
    [],
  );

  // Payments 3-Stage Gate
  const releasePayment = useCallback(
    (
      actor: UserProfile,
      params: {
        vendorId: string;
        billIds: string[];
        heldBackAmount: number;
        pendingFabricReviewed: boolean;
        referenceNo: string;
        notes: string;
      },
    ) => {
      if (!actor.roles.includes("owner")) {
        throw new Error("Only the Owner can release vendor payments.");
      }
      if (params.billIds.length === 0) {
        throw new Error("Select at least one cleared bill to release payment.");
      }

      let createdPayment!: PaymentRequest;
      setState((prev) => {
        const next = structuredClone(prev);
        const balances = computeVendorBalances(
          next.vendors,
          next.locations,
          next.fabricLots,
          next.fabricMovements,
        ).filter((r) => r.vendor_id === params.vendorId && r.meters_pending > 0);

        if (balances.length > 0 && !params.pendingFabricReviewed) {
          throw new Error("You must acknowledge pending fabric with this vendor before releasing payment.");
        }

        const targetBills: Bill[] = [];
        for (const id of params.billIds) {
          const b = next.bills.find((x) => x.id === id && x.vendor_id === params.vendorId);
          if (!b) throw new Error(`Bill ${id} not found for vendor.`);
          const gate = isBillPayable(b);
          if (!gate.payable) {
            throw new Error(
              `PAYMENT GATE REFUSED bill ${b.invoice_number ?? b.id}: ${gate.missingGates.join(", ")}`,
            );
          }
          targetBills.push(b);
        }

        const totalAmount = sum2(targetBills.map((b) => b.amount ?? 0));
        const heldBack = Math.min(totalAmount, Math.max(0, round2(params.heldBackAmount)));
        const netPaid = sub2(totalAmount, heldBack);
        const nowIso = new Date().toISOString();
        const paymentId = uid("pay");

        const payment: PaymentRequest = {
          id: paymentId,
          vendor_id: params.vendorId,
          status: "released",
          total_amount: totalAmount,
          held_back_amount: heldBack,
          net_paid_amount: netPaid,
          pending_fabric_reviewed: params.pendingFabricReviewed,
          created_by: actor.id,
          released_by: actor.id,
          released_at: nowIso,
          reference_no:
            params.referenceNo.trim() || `AE-PAY-${String(next.paymentRequests.length + 1).padStart(4, "0")}`,
          notes: params.notes.trim(),
          bill_ids: targetBills.map((b) => b.id),
        };

        for (const b of targetBills) {
          b.paid_at = nowIso;
          b.payment_id = paymentId;
        }
        next.paymentRequests.unshift(payment);
        const vendorName = next.vendors.find((v) => v.id === params.vendorId)?.name ?? params.vendorId;
        appendAudit(next, actor, "payment.released", "payment_request", payment.reference_no, {
          summary: `Released ₹${netPaid.toLocaleString("en-IN")} to ${vendorName} (held back ₹${heldBack.toLocaleString("en-IN")})`,
        });
        createdPayment = payment;
        return next;
      });
      return createdPayment;
    },
    [],
  );

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id && !n.read_at ? { ...n, read_at: new Date().toISOString() } : n,
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.read_at ? n : { ...n, read_at: nowIso })),
    }));
  }, []);

  const updateVerificationSettings = useCallback(
    (actor: UserProfile, nextSettings: VerificationSettings) => {
      if (!actor.roles.includes("owner")) {
        throw new Error("Only Owner can modify verification gate settings.");
      }
      setState((prev) => {
        const next = structuredClone(prev);
        const before = next.verificationSettings;
        next.verificationSettings = nextSettings;
        appendAudit(next, actor, "settings.verification_updated", "system_settings", "verification", {
          summary: "Updated 4-check gate settings",
          before,
          after: nextSettings,
        });
        return next;
      });
    },
    [],
  );

  const updateNumberingSettings = useCallback((actor: UserProfile, nextNum: NumberingSettings) => {
    setState((prev) => {
      const next = structuredClone(prev);
      next.numberingSettings = nextNum;
      appendAudit(next, actor, "settings.numbering_updated", "system_settings", "numbering", {
        after: nextNum,
      });
      return next;
    });
  }, []);

  const updateCompanyProfile = useCallback((actor: UserProfile, profile: CompanyProfile) => {
    setState((prev) => {
      const next = structuredClone(prev);
      next.companyProfile = profile;
      appendAudit(next, actor, "settings.company_updated", "company_profile", profile.legal_name);
      return next;
    });
  }, []);

  const recordExtractionTelemetry = useCallback((success: boolean, processingMs: number) => {
    setState((prev) => {
      const next = structuredClone(prev);
      const prevTotal = next.systemHealth.extraction_attempts_7d;
      const newTotal = prevTotal + 1;
      next.systemHealth.extraction_attempts_7d = newTotal;
      if (success) {
        next.systemHealth.extraction_success_7d += 1;
      } else {
        next.systemHealth.failed_extractions_7d += 1;
      }
      next.systemHealth.avg_processing_ms = Math.round(
        (next.systemHealth.avg_processing_ms * prevTotal + processingMs) / newTotal,
      );
      return next;
    });
  }, []);

  const vendorBalances = useMemo(
    () =>
      computeVendorBalances(
        state.vendors,
        state.locations,
        state.fabricLots,
        state.fabricMovements,
      ),
    [state.vendors, state.locations, state.fabricLots, state.fabricMovements],
  );

  const value: ErpStoreContextValue = {
    state,
    isHydrated,
    vendorBalances,
    offlineQueue,
    queueOfflineBill,
    removeOfflineQueueItem,
    updateOfflineQueueError,
    recordAudit,
    assignUserRoles,
    toggleUserActive,
    inviteUserByEmail,
    registerNewUser,
    recordLoginEvent,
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
    upsertTolerance,
    loadDemoData,
    clearDemoOperationalData,
    createPurchaseOrder,
    submitPoForApproval,
    approvePurchaseOrder,
    rejectPurchaseOrder,
    cancelPurchaseOrder,
    createAndVerifyBill,
    acceptBill,
    denyBill,
    adminFixAndReverifyBill,
    requestBillOverride,
    decideBillOverride,
    dispatchLotToVendor,
    markMovementReceived,
    updateShortageStatus,
    submitQcInspection,
    releasePayment,
    markNotificationRead,
    markAllNotificationsRead,
    updateVerificationSettings,
    updateNumberingSettings,
    updateCompanyProfile,
    recordExtractionTelemetry,
  };

  return <ErpStoreContext.Provider value={value}>{children}</ErpStoreContext.Provider>;
}

export function useErpStore(): ErpStoreContextValue {
  const ctx = useContext(ErpStoreContext);
  if (!ctx) {
    throw new Error("useErpStore must be used inside <ErpStoreProvider>");
  }
  return ctx;
}
