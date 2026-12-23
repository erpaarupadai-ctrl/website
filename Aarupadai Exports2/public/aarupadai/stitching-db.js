(function () {
  var legacyKeys = [
    "ae_stitching_job_orders_v1",
    "ae_stitching_piece_issued_vouchers_v1",
    "ae_stitching_job_order_deliveries_v1",
  ];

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
    for (var i = 0; i < orders.length; i++) await post("/api/stitching/job-orders", orders[i]);
    for (var j = 0; j < vouchers.length; j++) await post("/api/stitching/vouchers", vouchers[j]);
    for (var k = 0; k < received.length; k++) await post("/api/stitching/received", received[k]);
    legacyKeys.forEach(function (key) { localStorage.removeItem(key); });
  }

  var ready = migrateLegacy();
  window.StitchingDB = {
    ready: ready,
    listOrders: async function () { await ready; return request("/api/stitching/job-orders"); },
    saveOrder: async function (order) { await ready; return post("/api/stitching/job-orders", order); },
    listVouchers: async function () { await ready; return request("/api/stitching/vouchers"); },
    saveVoucher: async function (voucher) { await ready; return post("/api/stitching/vouchers", voucher); },
    listReceived: async function () { await ready; return request("/api/stitching/received"); },
    saveReceived: async function (record) { await ready; return post("/api/stitching/received", record); },
  };
})();
