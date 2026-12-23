(function () {
  var legacyKeys = [
    "ae_stitching_job_orders_v1",
    "ae_stitching_piece_issued_vouchers_v1",
    "ae_stitching_job_order_deliveries_v1",
  ];
  var localOrderKey = "ae_stitching_local_job_orders_v1";
  var mockOrderKey = "ae_stitching_mock_job_orders_v1";
  var localVoucherKey = "ae_stitching_local_vouchers_v1";
  var localReceivedKey = "ae_stitching_local_received_v1";

  function readLocal(key) {
    try { var value = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(value) ? value : []; }
    catch (error) { return []; }
  }
  function writeLocal(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { console.warn("Could not save Stitching data locally.", error); } }
  function mergeByJobNumber(primary, extra) {
    var rows = new Map();
    (primary || []).concat(extra || []).forEach(function (item) { if (item && item.jobOrderNumber) rows.set(String(item.jobOrderNumber), item); });
    return Array.from(rows.values());
  }
  function seedMockOrders() {
    if (localStorage.getItem(mockOrderKey) !== null) return;
    var common = { createdAt: "2026-12-24T09:00:00+05:30", unitName: "Local Demo Stitching Unit", gst: "", pan: "", address: "Sample address, Karur", phone: "9876543210", referredPersonName: "Demo", purchaseOrderNumber: "", size: "M", weightKg: 0, ratePerPiece: 2, gstPercent: 5, cutting: "with_cutting", thread: "stitching_side", bill: "without_gst", transportation: "company_both_sides", completionDate: "2027-01-15", paymentCondition: "On completion", comments: "Browser-local sample data", issueStatus: "not_issued", issuedAt: null, voucherNumber: null };
    writeLocal(mockOrderKey, [
      Object.assign({}, common, { jobOrderNumber: "LOCAL-DEMO-PIECES-001", piNumber: "PI-LOCAL-001", articleNumber: "ART-LOCAL-501", articleName: "Demo Cotton Shirt", size: "M", color: "Navy Blue", quantityUnit: "pieces", itemCount: 120 }),
      Object.assign({}, common, { jobOrderNumber: "LOCAL-DEMO-METERS-001", piNumber: "PI-LOCAL-002", articleNumber: "ART-LOCAL-502", articleName: "Demo Black Trousers", size: "Free Size", color: "Black", quantityUnit: "meters", itemCount: 80, cutting: "without_cutting" }),
    ]);
  }

  async function request(path, options) {
    var response = await fetch(path, Object.assign({ cache: "no-store" }, options || {}));
    var payload = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(payload.error || "Could not access the Stitching database.");
    return payload;
  }

  function post(path, payload) {
    return request(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  }

  async function migrateLegacy() {
    if (!window.localStorage) return;
    var legacy = {};
    legacyKeys.forEach(function (key) {
      try { legacy[key] = JSON.parse(localStorage.getItem(key) || "[]"); }
      catch (error) { legacy[key] = []; }
    });
    var orders = Array.isArray(legacy[legacyKeys[0]]) ? legacy[legacyKeys[0]] : [];
    var vouchers = Array.isArray(legacy[legacyKeys[1]]) ? legacy[legacyKeys[1]] : [];
    var received = Array.isArray(legacy[legacyKeys[2]]) ? legacy[legacyKeys[2]] : [];
    if (!orders.length && !vouchers.length && !received.length) return;
    try {
      for (var i = 0; i < orders.length; i++) await post("/api/stitching/job-orders", orders[i]);
      for (var j = 0; j < vouchers.length; j++) await post("/api/stitching/vouchers", vouchers[j]);
      for (var k = 0; k < received.length; k++) await post("/api/stitching/received", received[k]);
      legacyKeys.forEach(function (key) { localStorage.removeItem(key); });
    } catch (error) {
      console.warn("Some older Stitching records could not sync to D1; retaining them in this browser.", error);
    }
  }

  seedMockOrders();
  var ready = migrateLegacy();
  window.StitchingDB = {
    ready: ready,
    listOrders: async function () { await ready; var remote = []; try { remote = await request("/api/stitching/job-orders"); } catch (error) { console.warn("Using browser-local Stitching orders because D1 could not be reached.", error); } return mergeByJobNumber(mergeByJobNumber(mergeByJobNumber(remote, readLocal(legacyKeys[0])), readLocal(localOrderKey)), readLocal(mockOrderKey)); },
    saveOrder: async function (order) { await ready; try { return await post("/api/stitching/job-orders", order); } catch (error) { writeLocal(localOrderKey, mergeByJobNumber(readLocal(localOrderKey), [order])); return { ok: true, localOnly: true, message: error.message }; } },
    listVouchers: async function () { await ready; try { return mergeByJobNumber(mergeByJobNumber(await request("/api/stitching/vouchers"), readLocal(legacyKeys[1])), readLocal(localVoucherKey)); } catch (error) { return mergeByJobNumber(readLocal(legacyKeys[1]), readLocal(localVoucherKey)); } },
    saveVoucher: async function (voucher) { await ready; try { return await post("/api/stitching/vouchers", voucher); } catch (error) { writeLocal(localVoucherKey, mergeByJobNumber(readLocal(localVoucherKey), [voucher])); return { ok: true, localOnly: true, message: error.message }; } },
    listReceived: async function () { await ready; try { return mergeByJobNumber(mergeByJobNumber(await request("/api/stitching/received"), readLocal(legacyKeys[2])), readLocal(localReceivedKey)); } catch (error) { return mergeByJobNumber(readLocal(legacyKeys[2]), readLocal(localReceivedKey)); } },
    saveReceived: async function (record) { await ready; try { return await post("/api/stitching/received", record); } catch (error) { writeLocal(localReceivedKey, mergeByJobNumber(readLocal(localReceivedKey), [record])); return { ok: true, localOnly: true, message: error.message }; } },
  };
})();
