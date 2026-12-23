INSERT OR IGNORE INTO stitching_job_orders (
  job_order_number, created_at, unit_name, address, phone, referred_person_name,
  pi_number, purchase_order_number, article_number, article_name, size, color,
  quantity_unit, item_count, weight_kg, rate_per_piece, gst_percent, cutting,
  thread, bill, transportation, completion_date, payment_condition, comments,
  issue_status, issued_at, voucher_number
) VALUES
(
  'DEMO-JO-DB-001', '2026-12-23T09:00:00+05:30', 'Demo Stitching Unit', 'Demo Address', '9876543210', 'Demo',
  'PI-DEMO-DB-001', '', 'ART-501', 'Demo Cotton Shirt', 'M', 'Navy Blue',
  'pieces', 100, 10, 2, 5, 'with_cutting', 'stitching_side', 'without_gst',
  'company_both_sides', '2027-01-15', 'On completion', 'Database sample: partial delivery',
  'issued', '2026-12-23T09:30:00+05:30', 'SV-DEMO-DB-001'
),
(
  'DEMO-JO-DB-002', '2026-12-23T10:00:00+05:30', 'Demo Stitching Unit', 'Demo Address', '9876543210', 'Demo',
  'PI-DEMO-DB-002', '', 'ART-502', 'Demo Black Trousers', 'M', 'Black',
  'meters', 80, 18, 3, 5, 'without_cutting', 'company_side', 'with_gst',
  'company_both_sides', '2027-01-20', 'On completion', 'Database sample: meter conversion',
  'issued', '2026-12-23T10:30:00+05:30', 'SV-DEMO-DB-002'
);

INSERT OR IGNORE INTO stitching_issued_vouchers (job_order_number, payload_json, updated_at) VALUES
(
  'DEMO-JO-DB-001',
  '{"voucherNumber":"SV-DEMO-DB-001","jobOrderNumber":"DEMO-JO-DB-001","issuedAt":"2026-12-23T09:30:00+05:30","vendorName":"Demo Stitching Unit","phone":"9876543210","piNumber":"PI-DEMO-DB-001","articleNumber":"ART-501","color":"Navy Blue","size":"M","quantity":100,"quantityUnit":"pieces","meterEntries":[],"meterTotal":0,"weightKg":10,"consumptionValue":null,"estimatedPieces":null,"washTag1":"Standard wash","washTag2":"Not applicable","additionalComponents":""}',
  '2026-12-23T09:30:00+05:30'
),
(
  'DEMO-JO-DB-002',
  '{"voucherNumber":"SV-DEMO-DB-002","jobOrderNumber":"DEMO-JO-DB-002","issuedAt":"2026-12-23T10:30:00+05:30","vendorName":"Demo Stitching Unit","phone":"9876543210","piNumber":"PI-DEMO-DB-002","articleNumber":"ART-502","color":"Black","size":"M","quantity":80,"quantityUnit":"meters","meterEntries":[{"date":"2026-12-23","meters":20}],"meterTotal":20,"weightKg":18,"consumptionValue":2.5,"estimatedPieces":50,"washTag1":"Standard wash","washTag2":"Not applicable","additionalComponents":""}',
  '2026-12-23T10:30:00+05:30'
);

INSERT OR IGNORE INTO stitching_received_records (job_order_number, payload_json, updated_at) VALUES
(
  'DEMO-JO-DB-001',
  '{"jobOrderNumber":"DEMO-JO-DB-001","deliveries":[{"date":"2026-12-23","dcNumber":"DC-DEMO-001","pieces":40,"weightKg":4,"billNumber":"BILL-DEMO-001"}],"returnedItems":false,"returnedPieces":0,"returnedReason":""}',
  '2026-12-23T11:00:00+05:30'
),
(
  'DEMO-JO-DB-002',
  '{"jobOrderNumber":"DEMO-JO-DB-002","deliveries":[{"date":"2026-12-23","dcNumber":"DC-DEMO-002","pieces":30,"weightKg":6,"billNumber":"BILL-DEMO-002"}],"returnedItems":false,"returnedPieces":0,"returnedReason":""}',
  '2026-12-23T11:15:00+05:30'
);
