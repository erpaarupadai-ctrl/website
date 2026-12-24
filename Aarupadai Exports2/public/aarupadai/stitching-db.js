(function () {
  var legacyKeys = [
    "ae_stitching_job_orders_v1",
    "ae_stitching_piece_issued_vouchers_v1",
    "ae_stitching_job_order_deliveries_v1",
  ];
  var localOrderKey = "ae_stitching_local_job_orders_v1";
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
  function isDatabaseUnavailable(error) {
    if (!error) return false;
    var status = error.status;
    return status === undefined || status === 502 || status === 503 || status === 504;
  }

  async function request(path, options) {
    var response = await fetch(path, Object.assign({ cache: "no-store" }, options || {}));
    var payload = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      var err = new Error(payload.error || "Could not access the Stitching database.");
      err.status = response.status;
      throw err;
    }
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

  try { localStorage.removeItem("ae_stitching_mock_job_orders_v1"); } catch (e) {}
  var ready = migrateLegacy();
  window.StitchingDB = {
    ready: ready,
    listOrders: async function () { await ready; var remote = []; try { remote = await request("/api/stitching/job-orders"); } catch (error) { console.warn("Using browser-local Stitching orders because D1 could not be reached.", error); } return mergeByJobNumber(mergeByJobNumber(remote, readLocal(legacyKeys[0])), readLocal(localOrderKey)); },
    saveOrder: async function (order) { await ready; try { return await post("/api/stitching/job-orders", order); } catch (error) { if (!isDatabaseUnavailable(error)) throw error; writeLocal(localOrderKey, mergeByJobNumber(readLocal(localOrderKey), [order])); return { ok: true, localOnly: true, message: error.message }; } },
    listVouchers: async function () { await ready; try { return mergeByJobNumber(mergeByJobNumber(await request("/api/stitching/vouchers"), readLocal(legacyKeys[1])), readLocal(localVoucherKey)); } catch (error) { return mergeByJobNumber(readLocal(legacyKeys[1]), readLocal(localVoucherKey)); } },
    saveVoucher: async function (voucher) { await ready; try { return await post("/api/stitching/vouchers", voucher); } catch (error) { if (!isDatabaseUnavailable(error)) throw error; writeLocal(localVoucherKey, mergeByJobNumber(readLocal(localVoucherKey), [voucher])); return { ok: true, localOnly: true, message: error.message }; } },
    listReceived: async function () { await ready; try { return mergeByJobNumber(mergeByJobNumber(await request("/api/stitching/received"), readLocal(legacyKeys[2])), readLocal(localReceivedKey)); } catch (error) { return mergeByJobNumber(readLocal(legacyKeys[2]), readLocal(localReceivedKey)); } },
    saveReceived: async function (record) { await ready; try { return await post("/api/stitching/received", record); } catch (error) { if (!isDatabaseUnavailable(error)) throw error; writeLocal(localReceivedKey, mergeByJobNumber(readLocal(localReceivedKey), [record])); return { ok: true, localOnly: true, message: error.message }; } },
  };
})();
