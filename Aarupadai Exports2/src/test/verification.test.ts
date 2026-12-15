import { describe, expect, it } from "vitest";
import { formatDateIST, formatINR, formatMeters, formatPieces, mul2, sub2 } from "@/lib/format";
import { createInitialSeedState } from "@/lib/store/seed";
import {
  canAcceptBill,
  computeVendorBalances,
  isBillPayable,
  runFourCheckVerification,
} from "@/lib/store/verification";

describe("Formatting & decimal arithmetic conventions", () => {
  it("formats INR with Indian digit grouping, meters, pieces, and IST DD-MMM-YYYY dates", () => {
    expect(formatINR(1234567)).toBe("₹12,34,567.00");
    expect(formatMeters(10077)).toBe("10,077.00 m");
    expect(formatPieces(1240)).toBe("1,240 pcs");
    expect(formatDateIST("2026-12-03T10:00:00.000Z")).toBe("03-Dec-2026");
    expect(sub2(10090, 10083.5)).toBe(6.5);
    expect(mul2(1000, 24.5)).toBe(24500);
  });
});

describe("4-Check Verification Engine & 3-Stage Payment Gate", () => {
  it("fails tolerance check on 11,523 m sent vs 10,077 m received and blocks acceptance", () => {
    const seed = createInitialSeedState();
    const deniedBill = seed.bills.find((b) => b.id === "bill-0002")!;
    const out = runFourCheckVerification({
      bill: deniedBill,
      allBills: seed.bills,
      purchaseOrders: seed.purchaseOrders,
      vendors: seed.vendors,
      locations: seed.locations,
      fabricLots: seed.fabricLots,
      fabricMovements: seed.fabricMovements,
      toleranceSettings: seed.toleranceSettings,
      settings: seed.verificationSettings,
      runNo: 2,
    });

    expect(out.overall).toBe("fail");
    const tolCheck = out.checks.find((c) => c.check_type === "tolerance");
    expect(tolCheck?.result).toBe("fail");
    expect(tolCheck?.message_en).toContain("1,446.00 m");
    expect(canAcceptBill(deniedBill)).toBe(false);
  });

  it("passes clean matching bill and enforces 3-stage payment gate", () => {
    const seed = createInitialSeedState();
    const acceptedCleared = seed.bills.find((b) => b.id === "bill-0001")!;
    const qcPendingBill = seed.bills.find((b) => b.id === "bill-0003")!;

    expect(isBillPayable(acceptedCleared).payable).toBe(true);
    expect(isBillPayable(qcPendingBill).payable).toBe(false);
    expect(isBillPayable(qcPendingBill).missingGates).toContain("QC pending");

    const balances = computeVendorBalances(
      seed.vendors,
      seed.locations,
      seed.fabricLots,
      seed.fabricMovements,
    );
    const ramsonPending = balances.filter((r) => r.vendor_id === "ven-ramson" && r.meters_pending > 0);
    expect(ramsonPending.length).toBeGreaterThan(0);
  });
});
