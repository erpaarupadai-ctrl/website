(function () {
  var legacyKeys = [
    "ae_stitching_job_orders_v1",
    "ae_stitching_piece_issued_vouchers_v1",
    "ae_stitching_job_order_deliveries_v1",
  ];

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

  function del(path) {
    return request(path, { method: "DELETE" });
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

  // Direct D1 API transport (single source of truth — never resurrects deleted rows from localStorage)
  window.StitchingDB = {
    ready: ready,
    getOverview: async function () { await ready; return request("/api/stitching/overview"); },
    getPiEnquiry: async function (filters) {
      await ready;
      var p = new URLSearchParams();
      if (filters && filters.pi) p.set("pi", filters.pi);
      if (filters && filters.article) p.set("article", filters.article);
      if (filters && filters.color) p.set("color", filters.color);
      var qs = p.toString();
      return request("/api/stitching/pi-enquiry" + (qs ? "?" + qs : ""));
    },
    getCuttingHandoff: async function (jobOrderNo) {
      await ready;
      return request("/api/stitching/cutting-handoff/" + encodeURIComponent(jobOrderNo));
    },
    listOrders: async function () { await ready; return request("/api/stitching/job-orders"); },
    getOrder: async function (jobOrderNumber) { await ready; return request("/api/stitching/job-orders/" + encodeURIComponent(jobOrderNumber)); },
    saveOrder: async function (order) { await ready; return post("/api/stitching/job-orders", order); },
    deleteOrder: async function (jobOrderNumber) { await ready; return del("/api/stitching/job-orders/" + encodeURIComponent(jobOrderNumber)); },
    listVouchers: async function () { await ready; return request("/api/stitching/vouchers"); },
    getVoucher: async function (jobOrderNumber) { await ready; return request("/api/stitching/vouchers/" + encodeURIComponent(jobOrderNumber)); },
    saveVoucher: async function (voucher) { await ready; return post("/api/stitching/vouchers", voucher); },
    deleteVoucher: async function (jobOrderNumber) { await ready; return del("/api/stitching/vouchers/" + encodeURIComponent(jobOrderNumber)); },
    listReceived: async function () { await ready; return request("/api/stitching/received"); },
    getReceived: async function (jobOrderNumber) { await ready; return request("/api/stitching/received/" + encodeURIComponent(jobOrderNumber)); },
    saveReceived: async function (record) { await ready; return post("/api/stitching/received", record); },
    deleteReceived: async function (jobOrderNumber) { await ready; return del("/api/stitching/received/" + encodeURIComponent(jobOrderNumber)); },
  };
})();
