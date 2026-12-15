import {
  add2,
  daysSince,
  formatINR,
  formatMeters,
  mul2,
  normalizeMatchText,
  round2,
  sub2,
  sum2,
  tokenSimilarity,
} from "../format";
import type {
  Bill,
  BillCheck,
  FabricLot,
  FabricMovement,
  Location,
  PurchaseOrder,
  ToleranceSetting,
  Vendor,
  VendorBalanceRow,
  VerificationSettings,
} from "../types";

export interface VerificationEngineInput {
  bill: Bill;
  allBills: Bill[];
  purchaseOrders: PurchaseOrder[];
  vendors: Vendor[];
  locations: Location[];
  fabricLots: FabricLot[];
  fabricMovements: FabricMovement[];
  toleranceSettings: ToleranceSetting[];
  settings: VerificationSettings;
  runNo: number;
}

export interface VerificationEngineOutput {
  overall: "pass" | "fail";
  checks: BillCheck[];
  matchedPo: PurchaseOrder | null;
  matchedVendor: Vendor | null;
  shortageBeyondTolerance: {
    shortMeters: number;
    shortPercent: number;
    amount: number;
  } | null;
}

/** Fuzzy match extracted supplier GSTIN first, then normalized name similarity. */
export function matchVendorFuzzy(
  vendors: Vendor[],
  gstinRaw: string | null | undefined,
  nameRaw: string | null | undefined,
): Vendor | null {
  const activeVendors = vendors.filter((v) => v.is_active);
  const cleanGstin = (gstinRaw ?? "").trim().toUpperCase();
  if (cleanGstin) {
    const byGstin = activeVendors.find((v) => v.gstin.toUpperCase() === cleanGstin);
    if (byGstin) return byGstin;
  }
  if (!nameRaw) return null;
  let best: { vendor: Vendor; score: number } | null = null;
  for (const v of activeVendors) {
    const score = tokenSimilarity(v.name, nameRaw);
    if (score >= 0.45 && (!best || score > best.score)) {
      best = { vendor: v, score };
    }
  }
  return best?.vendor ?? null;
}

/** Match PO by normalized PO number. */
export function matchPoFuzzy(
  purchaseOrders: PurchaseOrder[],
  poNumberRaw: string | null | undefined,
): PurchaseOrder | null {
  const clean = normalizeMatchText(poNumberRaw);
  if (!clean) return null;
  return (
    purchaseOrders.find((po) => normalizeMatchText(po.po_number) === clean) ??
    purchaseOrders.find((po) => normalizeMatchText(po.po_number).includes(clean)) ??
    null
  );
}

/** Resolve tolerance priority: item > vendor > global. */
export function resolveTolerance(
  tolerances: ToleranceSetting[],
  vendorId: string | null,
  itemId: string | null,
): ToleranceSetting {
  const active = tolerances.filter((t) => t.active);
  const byItem = itemId ? active.find((t) => t.scope === "item" && t.item_id === itemId) : undefined;
  if (byItem) return byItem;
  const byVendor = vendorId
    ? active.find((t) => t.scope === "vendor" && t.vendor_id === vendorId)
    : undefined;
  if (byVendor) return byVendor;
  const global = active.find((t) => t.scope === "global");
  return (
    global ?? {
      id: "tol-fallback",
      scope: "global",
      vendor_id: null,
      item_id: null,
      percent_tolerance: 1.0,
      meter_tolerance: 30,
      rule_mode: "either",
      active: true,
    }
  );
}

/**
 * Pure server-side 4-check verification engine.
 * Never trusts client flags; computes decimal-safe totals, tolerance, duplicate detection, and transit checks.
 */
export function runFourCheckVerification(input: VerificationEngineInput): VerificationEngineOutput {
  const {
    bill,
    allBills,
    purchaseOrders,
    vendors,
    locations,
    fabricLots,
    fabricMovements,
    toleranceSettings,
    settings,
    runNo,
  } = input;

  const nowIso = new Date().toISOString();
  const matchedVendor =
    (bill.vendor_id ? vendors.find((v) => v.id === bill.vendor_id) : null) ??
    matchVendorFuzzy(vendors, bill.supplier_gstin_raw, bill.supplier_name_raw);

  const matchedPo =
    (bill.po_id ? purchaseOrders.find((p) => p.id === bill.po_id) : null) ??
    matchPoFuzzy(purchaseOrders, bill.po_number_raw);

  const checks: BillCheck[] = [];
  let shortageBeyondTolerance: VerificationEngineOutput["shortageBeyondTolerance"] = null;

  // 1. PO & AUTHORIZATION CHECK
  if (settings.check_po_authorization) {
    const failReasonsEn: string[] = [];
    const failReasonsTa: string[] = [];

    const duplicate = allBills.find(
      (b) =>
        b.id !== bill.id &&
        (b.status === "accepted" || b.status === "override_approved") &&
        ((matchedVendor &&
          b.vendor_id === matchedVendor.id &&
          bill.invoice_number &&
          b.invoice_number &&
          b.invoice_number.trim().toUpperCase() === bill.invoice_number.trim().toUpperCase()) ||
          (bill.images.length > 0 &&
            b.images.some((img) => bill.images.some((cur) => cur.hash === img.hash)))),
    );

    if (duplicate) {
      failReasonsEn.push(`Duplicate bill detected (matches ${duplicate.invoice_number ?? duplicate.id})`);
      failReasonsTa.push(`நகல் பில் கண்டறியப்பட்டது (${duplicate.invoice_number ?? duplicate.id})`);
    }

    if (!bill.po_number_raw && !matchedPo) {
      failReasonsEn.push("No PO number found on bill");
      failReasonsTa.push("பில்லில் PO எண் இல்லை");
    } else if (!matchedPo) {
      failReasonsEn.push(`PO "${bill.po_number_raw}" not found in system`);
      failReasonsTa.push(`PO "${bill.po_number_raw}" அமைப்பில் இல்லை`);
    } else {
      if (matchedPo.status !== "approved") {
        failReasonsEn.push(`PO ${matchedPo.po_number} is "${matchedPo.status}", must be approved`);
        failReasonsTa.push(`PO ${matchedPo.po_number} அங்கீகரிக்கப்படவில்லை (${matchedPo.status})`);
      }
      if (!matchedVendor || matchedPo.vendor_id !== matchedVendor.id) {
        const poVendorName = vendors.find((v) => v.id === matchedPo.vendor_id)?.name ?? matchedPo.vendor_id;
        failReasonsEn.push(`Vendor mismatch: PO is for ${poVendorName}, bill shows ${bill.supplier_name_raw}`);
        failReasonsTa.push(`விற்பனையாளர் பொருந்தவில்லை: PO ${poVendorName}`);
      }
      const poLine = matchedPo.items[0];
      if (poLine && bill.rate != null && Math.abs(sub2(bill.rate, poLine.rate)) > 0.01) {
        failReasonsEn.push(
          `Rate mismatch: bill ${formatINR(bill.rate)}/m vs PO ${formatINR(poLine.rate)}/m`,
        );
        failReasonsTa.push(
          `விலை வேறுபாடு: பில் ${formatINR(bill.rate)} vs PO ${formatINR(poLine.rate)}`,
        );
      }
    }

    checks.push({
      id: `chk-${bill.id}-${runNo}-po`,
      bill_id: bill.id,
      run_no: runNo,
      check_type: "po_authorization",
      result: failReasonsEn.length === 0 ? "pass" : "fail",
      expected: matchedPo
        ? `${matchedPo.po_number} (approved @ ${formatINR(matchedPo.items[0]?.rate ?? 0)})`
        : "Approved matching PO",
      actual: `${bill.po_number_raw ?? "Missing"} @ ${bill.rate != null ? formatINR(bill.rate) : "N/A"}`,
      message_en:
        failReasonsEn.length === 0
          ? `Authorized under ${matchedPo?.po_number ?? "PO"} with matching vendor and rate.`
          : failReasonsEn.join("; "),
      message_ta:
        failReasonsTa.length === 0
          ? `${matchedPo?.po_number ?? "PO"} கீழ் விற்பனையாளர் மற்றும் விலை சரியாக உள்ளது.`
          : failReasonsTa.join("; "),
      created_at: nowIso,
    });
  }

  // 2. MATH & HANDWRITTEN TALLY CHECK
  if (settings.check_math_tally) {
    const mathFailsEn: string[] = [];
    const mathFailsTa: string[] = [];
    const mathWarnsEn: string[] = [];
    const mathWarnsTa: string[] = [];

    const criticalFields = ["supplier_name", "invoice_number", "total_meters_stated"] as const;
    for (const field of criticalFields) {
      const conf = bill.confidence[field];
      if (conf !== undefined && conf < settings.confidence_threshold) {
        mathWarnsEn.push(`Low confidence on ${field.replace(/_/g, " ")} (${Math.round(conf * 100)}%): needs clearer photo`);
        mathWarnsTa.push(`${field} தெளிவு குறைவு (${Math.round(conf * 100)}%): தெளிவான புகைப்படம் தேவை`);
      }
    }

    if (bill.stated_total_meters == null || bill.rate == null || bill.amount == null) {
      mathFailsEn.push("Critical quantity, rate, or total amount could not be read");
      mathFailsTa.push("மீட்டர், விலை அல்லது மொத்த தொகை படிக்க முடியவில்லை");
    } else {
      const lineMetersSum =
        bill.lines.length > 0 ? sum2(bill.lines.map((l) => l.meters)) : bill.stated_total_meters;
      const printedDiff = Math.abs(sub2(lineMetersSum, bill.stated_total_meters));
      if (printedDiff > 0.05) {
        mathFailsEn.push(
          `Lines add to ${formatMeters(lineMetersSum)}, slip says ${formatMeters(bill.stated_total_meters)}: difference ${formatMeters(printedDiff)}`,
        );
        mathFailsTa.push(
          `வரிசை கூட்டு ${formatMeters(lineMetersSum)}, பில் ${formatMeters(bill.stated_total_meters)}: வித்தியாசம் ${formatMeters(printedDiff)}`,
        );
      }
      if (bill.handwritten_total_meters != null) {
        const hwDiff = Math.abs(sub2(lineMetersSum, bill.handwritten_total_meters));
        if (hwDiff > 0.05) {
          mathFailsEn.push(
            `Lines (${formatMeters(lineMetersSum)}) differ from handwritten total (${formatMeters(bill.handwritten_total_meters)}) by ${formatMeters(hwDiff)}`,
          );
          mathFailsTa.push(
            `வரிசை (${formatMeters(lineMetersSum)}) மற்றும் கையெழுத்து மொத்தம் (${formatMeters(bill.handwritten_total_meters)}) வேறுபாடு ${formatMeters(hwDiff)}`,
          );
        }
      }

      const taxable = mul2(bill.stated_total_meters, bill.rate);
      const gstAmt = round2((taxable * (bill.gst_percent || 0)) / 100);
      const expectedTotal = add2(taxable, gstAmt);
      const amtDiff = Math.abs(sub2(expectedTotal, bill.amount));
      if (amtDiff > 2.0) {
        mathFailsEn.push(
          `Arithmetic mismatch: ${formatMeters(bill.stated_total_meters)} × ${formatINR(bill.rate)} + ${bill.gst_percent}% GST = ${formatINR(expectedTotal)}, bill states ${formatINR(bill.amount)}`,
        );
        mathFailsTa.push(
          `கணக்கு பிழை: எதிர்பார்க்கப்படும் தொகை ${formatINR(expectedTotal)}, பில் தொகை ${formatINR(bill.amount)}`,
        );
      }
    }

    const result: BillCheck["result"] =
      mathFailsEn.length > 0 ? "fail" : mathWarnsEn.length > 0 ? "warn" : "pass";

    checks.push({
      id: `chk-${bill.id}-${runNo}-math`,
      bill_id: bill.id,
      run_no: runNo,
      check_type: "math_tally",
      result,
      expected:
        bill.stated_total_meters != null && bill.rate != null
          ? `${formatMeters(bill.stated_total_meters)} / ${formatINR(add2(mul2(bill.stated_total_meters, bill.rate), round2((mul2(bill.stated_total_meters, bill.rate) * bill.gst_percent) / 100)))}`
          : "Legible lines, rate & total",
      actual: `${bill.lines.length > 0 ? formatMeters(sum2(bill.lines.map((l) => l.meters))) : "—"} / ${bill.amount != null ? formatINR(bill.amount) : "—"}`,
      message_en:
        mathFailsEn.length > 0
          ? mathFailsEn.join("; ")
          : mathWarnsEn.length > 0
            ? mathWarnsEn.join("; ")
            : "All line meters, handwritten tally, rate × qty, and GST match.",
      message_ta:
        mathFailsTa.length > 0
          ? mathFailsTa.join("; ")
          : mathWarnsTa.length > 0
            ? mathWarnsTa.join("; ")
            : "அனைத்து வரிசை மீட்டர், கையெழுத்து மற்றும் GST கணக்கு சரி.",
      created_at: nowIso,
    });
  }

  // 3. TOLERANCE CHECK
  if (settings.check_tolerance) {
    const firstPoItem = matchedPo?.items[0];
    const tol = resolveTolerance(
      toleranceSettings,
      matchedVendor?.id ?? null,
      firstPoItem?.item_id ?? null,
    );
    const effectivePct = firstPoItem?.tolerance_override ?? tol.percent_tolerance;

    let baselineMeters = firstPoItem?.ordered_qty ?? 0;
    if (matchedPo?.po_type === "processing") {
      // Compare against meters issued to this processor in the fabric ledger
      const processorLocIds = new Set(
        locations.filter((l) => l.vendor_id === matchedPo.vendor_id).map((l) => l.id),
      );
      const poDispatches = fabricMovements.filter(
        (m) =>
          m.movement_type === "dispatch" &&
          processorLocIds.has(m.to_location_id) &&
          m.po_id === matchedPo.id,
      );
      const fallbackLotDispatches =
        poDispatches.length === 0 && bill.lot_id
          ? fabricMovements.filter(
              (m) =>
                m.movement_type === "dispatch" &&
                processorLocIds.has(m.to_location_id) &&
                m.lot_id === bill.lot_id,
            )
          : [];
      const issuedToProcessor = sum2(
        (poDispatches.length > 0 ? poDispatches : fallbackLotDispatches).map((m) => m.meters),
      );
      if (issuedToProcessor > 0) {
        baselineMeters = issuedToProcessor;
      }
    } else if (matchedPo) {
      const alreadyReceived = sum2(
        allBills
          .filter(
            (b) =>
              b.id !== bill.id &&
              b.po_id === matchedPo.id &&
              (b.status === "accepted" || b.status === "override_approved"),
          )
          .map((b) => b.stated_total_meters ?? 0),
      );
      baselineMeters = Math.max(0, sub2(firstPoItem?.ordered_qty ?? 0, alreadyReceived));
    }

    const received = bill.stated_total_meters ?? 0;
    let tolPass = false;
    let msgEn = "";
    let msgTa = "";

    if (baselineMeters <= 0 || received <= 0) {
      msgEn = "Cannot evaluate tolerance without baseline PO/dispatched meters and received meters.";
      msgTa = "PO / அனுப்பிய மீட்டர் இல்லாமல் சகிப்புத்தன்மை கணக்கிட முடியவில்லை.";
    } else {
      const diff = sub2(received, baselineMeters); // negative = short, positive = excess
      const absDiff = Math.abs(diff);
      const pct = round2((absDiff / baselineMeters) * 100);
      const direction = diff < 0 ? "short" : diff > 0 ? "excess" : "exact";

      // Part delivery for fabric/yarn PO is allowed if not exceeding tolerance above ordered
      const isFabricPartDelivery =
        matchedPo?.po_type !== "processing" && received <= baselineMeters && diff <= 0;

      const withinPct = pct <= effectivePct;
      const withinMeters = absDiff <= tol.meter_tolerance;
      const passesRule =
        tol.rule_mode === "both" ? withinPct && withinMeters : withinPct || withinMeters;

      tolPass = isFabricPartDelivery || passesRule;

      if (tolPass) {
        msgEn =
          diff === 0
            ? `Exact match: ${formatMeters(received)} received vs ${formatMeters(baselineMeters)}.`
            : isFabricPartDelivery && !passesRule
              ? `Part delivery accepted: ${formatMeters(received)} of ${formatMeters(baselineMeters)} PO balance.`
              : `Within tolerance (${effectivePct}% / ${tol.meter_tolerance} m): ${direction} by ${formatMeters(absDiff)} (${pct}%).`;
        msgTa = `சகிப்புத்தன்மைக்குள் உள்ளது (${pct}% / ${formatMeters(absDiff)}).`;
      } else {
        msgEn = `Sent ${formatMeters(baselineMeters)}, received ${formatMeters(received)}: ${direction} ${formatMeters(absDiff)} (${pct}%): FAIL.`;
        msgTa = `அனுப்பியது ${formatMeters(baselineMeters)}, பெற்றது ${formatMeters(received)}: ${formatMeters(absDiff)} (${pct}%) வித்தியாசம்: தோல்வி.`;
        if (diff < 0) {
          shortageBeyondTolerance = {
            shortMeters: absDiff,
            shortPercent: pct,
            amount: round2(absDiff * (bill.rate ?? 84)),
          };
        }
      }
    }

    checks.push({
      id: `chk-${bill.id}-${runNo}-tol`,
      bill_id: bill.id,
      run_no: runNo,
      check_type: "tolerance",
      result: tolPass ? "pass" : "fail",
      expected: `${formatMeters(baselineMeters)} (±${effectivePct}% / ${tol.meter_tolerance} m)`,
      actual: formatMeters(received),
      message_en: msgEn,
      message_ta: msgTa,
      created_at: nowIso,
    });
  }

  // 4. LOCATION / TRANSIT CHECK
  if (settings.check_location_transit) {
    let locPass = false;
    let expectedStr = "Valid transit record to Main Godown";
    let actualStr = "No dispatch record";
    let msgEn = "";
    let msgTa = "";

    const targetLot =
      (bill.lot_id ? fabricLots.find((l) => l.id === bill.lot_id) : null) ??
      fabricLots.find((l) => matchedPo && l.pi_id === matchedPo.pi_id);

    if (matchedPo?.po_type === "processing") {
      const vendorLoc = matchedVendor
        ? locations.find((l) => l.vendor_id === matchedVendor.id)
        : null;
      expectedStr = `In transit / at ${vendorLoc?.name ?? matchedVendor?.name ?? "Processor"}`;
      if (!targetLot) {
        actualStr = "No lot found for PI";
        msgEn = "No dispatch record found in fabric ledger for this processing job.";
        msgTa = "துணி பதிவேட்டில் அனுப்புதல் பதிவு இல்லை.";
      } else {
        const curLocName =
          locations.find((l) => l.id === targetLot.current_location_id)?.name ??
          targetLot.current_location_id;
        actualStr = `Lot ${targetLot.lot_number} at ${curLocName}`;
        const hasTransitToProcessor = fabricMovements.some(
          (m) =>
            m.lot_id === targetLot.id &&
            vendorLoc &&
            m.to_location_id === vendorLoc.id,
        );
        if (vendorLoc && (targetLot.current_location_id === vendorLoc.id || hasTransitToProcessor)) {
          locPass = true;
          msgEn = `Lot ${targetLot.lot_number} verified at ${vendorLoc.name} for godown receipt.`;
          msgTa = `லாட் ${targetLot.lot_number} (${vendorLoc.name}) போக்குவரத்து சரிபார்க்கப்பட்டது.`;
        } else {
          msgEn = `Location mismatch: lot ${targetLot.lot_number} is currently recorded at ${curLocName}, not ${vendorLoc?.name ?? "this processor"}.`;
          msgTa = `இருப்பிடப் பிழை: லாட் ${targetLot.lot_number} தற்போது ${curLocName}-இல் உள்ளது.`;
        }
      }
    } else {
      // Fresh yarn/greige purchase receipt to Main Godown
      locPass = Boolean(matchedPo && matchedPo.status === "approved");
      expectedStr = "Approved PO receipt -> Main Godown";
      actualStr = locPass ? "Main Godown receipt ready" : "Unverified source";
      msgEn = locPass
        ? "Direct supplier receipt into Main Godown permitted."
        : "Cannot verify receiving location without an approved PO.";
      msgTa = locPass
        ? "முதன்மை கிடங்கில் நேரடி வரவு அனுமதிக்கப்பட்டது."
        : "அங்கீகரிக்கப்பட்ட PO இல்லாமல் இருப்பிடம் சரிபார்க்க முடியாது.";
    }

    checks.push({
      id: `chk-${bill.id}-${runNo}-loc`,
      bill_id: bill.id,
      run_no: runNo,
      check_type: "location_transit",
      result: locPass ? "pass" : "fail",
      expected: expectedStr,
      actual: actualStr,
      message_en: msgEn,
      message_ta: msgTa,
      created_at: nowIso,
    });
  }

  const overall: "pass" | "fail" = checks.some((c) => c.result === "fail") ? "fail" : "pass";

  return {
    overall,
    checks,
    matchedPo,
    matchedVendor,
    shortageBeyondTolerance,
  };
}

/** Server-enforced acceptance gate: bill cannot be accepted if ANY check in latest run failed. */
export function canAcceptBill(bill: Bill): boolean {
  if (bill.status === "override_approved" || bill.acceptance_status === "override_approved") {
    return true;
  }
  if (bill.checks.length === 0) return false;
  const maxRun = Math.max(...bill.checks.map((c) => c.run_no));
  const latestChecks = bill.checks.filter((c) => c.run_no === maxRun);
  return latestChecks.length > 0 && latestChecks.every((c) => c.result !== "fail");
}

/** Server-enforced 3-stage payment gate: Transit + Acceptance + QC must ALL be cleared. */
export function isBillPayable(bill: Bill): {
  payable: boolean;
  missingGates: string[];
} {
  const missing: string[] = [];
  if (bill.paid_at) missing.push("Already paid");
  if (bill.transit_status !== "cleared") missing.push("Transit pending");
  if (bill.acceptance_status !== "accepted" && bill.acceptance_status !== "override_approved") {
    missing.push("Bill acceptance pending/denied");
  }
  if (bill.qc_status !== "approved") missing.push(`QC ${bill.qc_status}`);
  return { payable: missing.length === 0, missingGates: missing };
}

/** Compute derived vendor_balances view from fabric_movements, vendors, and lots. */
export function computeVendorBalances(
  vendors: Vendor[],
  locations: Location[],
  lots: FabricLot[],
  movements: FabricMovement[],
): VendorBalanceRow[] {
  const rows: VendorBalanceRow[] = [];

  for (const vendor of vendors) {
    const vendorLocIds = new Set(locations.filter((l) => l.vendor_id === vendor.id).map((l) => l.id));
    if (vendorLocIds.size === 0) continue;

    for (const lot of lots) {
      const sentMovs = movements.filter(
        (m) => m.lot_id === lot.id && m.movement_type === "dispatch" && vendorLocIds.has(m.to_location_id),
      );
      if (sentMovs.length === 0) continue;

      const recvMovs = movements.filter(
        (m) => m.lot_id === lot.id && m.movement_type === "receive" && vendorLocIds.has(m.from_location_id),
      );
      const rejMovs = movements.filter(
        (m) => m.lot_id === lot.id && m.movement_type === "rejection" && vendorLocIds.has(m.from_location_id),
      );

      const sent = sum2(sentMovs.map((m) => m.meters));
      const received = sum2(recvMovs.map((m) => m.meters));
      const rejected = sum2(rejMovs.map((m) => m.meters));
      const pending = Math.max(0, sub2(sent, add2(received, rejected)));

      const oldestDate =
        pending > 0
          ? sentMovs.map((m) => m.dispatched_at).sort()[0] ?? null
          : null;

      rows.push({
        vendor_id: vendor.id,
        vendor_name: vendor.name,
        lot_id: lot.id,
        lot_number: lot.lot_number,
        grade: sentMovs[0]?.grade ?? "A",
        meters_sent: sent,
        meters_received: received,
        meters_rejected: rejected,
        meters_pending: pending,
        oldest_pending_date: oldestDate,
        age_days: oldestDate ? daysSince(oldestDate) : 0,
        estimated_value: round2(pending * 84),
      });
    }
  }

  return rows;
}
