DELETE FROM stitching_received_records
WHERE job_order_number IN (
  SELECT job_order_number FROM stitching_job_orders
  WHERE job_order_number NOT IN (SELECT job_order_number FROM stitching_issued_vouchers)
);

INSERT OR IGNORE INTO stitching_job_orders (
  job_order_number, created_at, unit_name, address, phone, referred_person_name,
  pi_number, purchase_order_number, article_number, article_name, size, color,
  quantity_unit, item_count, weight_kg, rate_per_piece, gst_percent, cutting,
  thread, bill, transportation, completion_date, payment_condition, comments,
  issue_status, issued_at, voucher_number
) VALUES
('DEMO-JO-DB-003', '2026-12-21T09:00:00+05:30', 'Lakshmi Garments', 'Demo Address', '9876543211', 'Demo', 'PI-DEMO-DB-003', '', 'ART-503', 'Demo Cotton Kurta', 'L', 'Maroon', 'pieces', 200, 24, 3, 5, 'with_cutting', 'stitching_side', 'without_gst', 'company_both_sides', '2027-01-18', 'On completion', 'Demo report sample: partial delivery', 'issued', '2026-12-21T09:30:00+05:30', 'SV-DEMO-DB-003'),
('DEMO-JO-DB-004', '2026-12-22T09:00:00+05:30', 'Sri Murugan Stitching', 'Demo Address', '9876543212', 'Demo', 'PI-DEMO-DB-004', '', 'ART-504', 'Demo Linen Shirt', 'M', 'Olive', 'pieces', 160, 20, 3, 5, 'with_cutting', 'stitching_side', 'without_gst', 'company_both_sides', '2027-01-19', 'On completion', 'Demo report sample: half delivered', 'issued', '2026-12-22T09:30:00+05:30', 'SV-DEMO-DB-004'),
('DEMO-JO-DB-005', '2026-12-22T10:00:00+05:30', 'Kannan Fashions', 'Demo Address', '9876543213', 'Demo', 'PI-DEMO-DB-005', '', 'ART-505', 'Demo Cotton Dress', 'S', 'Teal', 'pieces', 90, 12, 4, 5, 'without_cutting', 'stitching_side', 'without_gst', 'company_both_sides', '2027-01-22', 'On completion', 'Demo report sample: issued, awaiting delivery', 'issued', '2026-12-22T10:30:00+05:30', 'SV-DEMO-DB-005'),
('DEMO-JO-DB-006', '2026-12-23T08:30:00+05:30', 'Lakshmi Garments', 'Demo Address', '9876543211', 'Demo', 'PI-DEMO-DB-006', '', 'ART-506', 'Demo Workwear Shirt', 'XL', 'Charcoal', 'pieces', 250, 30, 3, 5, 'with_cutting', 'company_side', 'with_gst', 'company_both_sides', '2027-01-24', 'On completion', 'Demo report sample: multiple deliveries', 'issued', '2026-12-23T09:00:00+05:30', 'SV-DEMO-DB-006'),
('DEMO-JO-DB-007', '2026-12-24T08:30:00+05:30', 'Sri Murugan Stitching', 'Demo Address', '9876543212', 'Demo', 'PI-DEMO-DB-007', '', 'ART-507', 'Demo Kids Trousers', '6Y', 'Royal Blue', 'pieces', 75, 9, 2.5, 5, 'without_cutting', 'stitching_side', 'without_gst', 'company_both_sides', '2027-01-25', 'On completion', 'Demo report sample: fully delivered', 'issued', '2026-12-24T09:00:00+05:30', 'SV-DEMO-DB-007');

INSERT OR IGNORE INTO stitching_issued_vouchers (job_order_number, payload_json, updated_at) VALUES
('DEMO-JO-DB-003', '{"voucherNumber":"SV-DEMO-DB-003","jobOrderNumber":"DEMO-JO-DB-003","issuedAt":"2026-12-21T09:30:00+05:30","vendorName":"Lakshmi Garments","piNumber":"PI-DEMO-DB-003","articleNumber":"ART-503","color":"Maroon","quantity":120,"quantityTotal":120,"quantityUnit":"pieces","quantityEntries":[{"date":"2026-12-21","quantity":70,"weightKg":8.4},{"date":"2026-12-22","quantity":50,"weightKg":6}],"weightKg":14.4}', '2026-12-22T09:00:00+05:30'),
('DEMO-JO-DB-004', '{"voucherNumber":"SV-DEMO-DB-004","jobOrderNumber":"DEMO-JO-DB-004","issuedAt":"2026-12-22T09:30:00+05:30","vendorName":"Sri Murugan Stitching","piNumber":"PI-DEMO-DB-004","articleNumber":"ART-504","color":"Olive","quantity":160,"quantityTotal":160,"quantityUnit":"pieces","quantityEntries":[{"date":"2026-12-22","quantity":160,"weightKg":20}],"weightKg":20}', '2026-12-22T09:30:00+05:30'),
('DEMO-JO-DB-005', '{"voucherNumber":"SV-DEMO-DB-005","jobOrderNumber":"DEMO-JO-DB-005","issuedAt":"2026-12-22T10:30:00+05:30","vendorName":"Kannan Fashions","piNumber":"PI-DEMO-DB-005","articleNumber":"ART-505","color":"Teal","quantity":40,"quantityTotal":40,"quantityUnit":"pieces","quantityEntries":[{"date":"2026-12-22","quantity":40,"weightKg":5.3}],"weightKg":5.3}', '2026-12-22T10:30:00+05:30'),
('DEMO-JO-DB-006', '{"voucherNumber":"SV-DEMO-DB-006","jobOrderNumber":"DEMO-JO-DB-006","issuedAt":"2026-12-23T09:00:00+05:30","vendorName":"Lakshmi Garments","piNumber":"PI-DEMO-DB-006","articleNumber":"ART-506","color":"Charcoal","quantity":200,"quantityTotal":200,"quantityUnit":"pieces","quantityEntries":[{"date":"2026-12-23","quantity":120,"weightKg":14.4},{"date":"2026-12-24","quantity":80,"weightKg":9.6}],"weightKg":24}', '2026-12-24T09:00:00+05:30'),
('DEMO-JO-DB-007', '{"voucherNumber":"SV-DEMO-DB-007","jobOrderNumber":"DEMO-JO-DB-007","issuedAt":"2026-12-24T09:00:00+05:30","vendorName":"Sri Murugan Stitching","piNumber":"PI-DEMO-DB-007","articleNumber":"ART-507","color":"Royal Blue","quantity":75,"quantityTotal":75,"quantityUnit":"pieces","quantityEntries":[{"date":"2026-12-24","quantity":75,"weightKg":9}],"weightKg":9}', '2026-12-24T09:00:00+05:30');

INSERT OR IGNORE INTO stitching_received_records (job_order_number, payload_json, updated_at) VALUES
('DEMO-JO-DB-003', '{"jobOrderNumber":"DEMO-JO-DB-003","deliveries":[{"date":"2026-12-23","dcNumber":"DC-DEMO-003A","pieces":50,"weightKg":6,"billNumber":"BILL-DEMO-003A"}],"returnedItems":false,"returnedPieces":0,"returnedReason":""}', '2026-12-23T10:00:00+05:30'),
('DEMO-JO-DB-004', '{"jobOrderNumber":"DEMO-JO-DB-004","deliveries":[{"date":"2026-12-24","dcNumber":"DC-DEMO-004","pieces":80,"weightKg":10,"billNumber":"BILL-DEMO-004"}],"returnedItems":false,"returnedPieces":0,"returnedReason":""}', '2026-12-24T10:00:00+05:30'),
('DEMO-JO-DB-006', '{"jobOrderNumber":"DEMO-JO-DB-006","deliveries":[{"date":"2026-12-24","dcNumber":"DC-DEMO-006A","pieces":90,"weightKg":10.8,"billNumber":"BILL-DEMO-006A"},{"date":"2026-12-25","dcNumber":"DC-DEMO-006B","pieces":30,"weightKg":3.6,"billNumber":"BILL-DEMO-006B"}],"returnedItems":false,"returnedPieces":0,"returnedReason":""}', '2026-12-25T10:00:00+05:30'),
('DEMO-JO-DB-007', '{"jobOrderNumber":"DEMO-JO-DB-007","deliveries":[{"date":"2026-12-25","dcNumber":"DC-DEMO-007","pieces":75,"weightKg":9,"billNumber":"BILL-DEMO-007"}],"returnedItems":false,"returnedPieces":0,"returnedReason":""}', '2026-12-25T11:00:00+05:30');
