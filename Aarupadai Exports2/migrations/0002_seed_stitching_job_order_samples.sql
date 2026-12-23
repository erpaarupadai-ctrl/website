INSERT OR IGNORE INTO stitching_job_orders (
  job_order_number, created_at, unit_name, address, phone, referred_person_name,
  pi_number, purchase_order_number, article_number, article_name, size, color,
  quantity_unit, item_count, weight_kg, rate_per_piece, gst_percent, cutting,
  thread, bill, transportation, completion_date, payment_condition, comments, issue_status
) VALUES
(
  'DEMO-JO-0001', '2026-12-20T09:20:00+05:30', 'Demo Stitching Unit', 'Demo Address', '9876543210', 'Demo',
  'PI-DEMO-001', 'DEMO-PO-1001', 'ART-501', 'Demo Cotton Shirt', 'Free Size', 'Navy Blue',
  'pieces', 120, 12.5, 2, 5, 'with_cutting', 'stitching_side', 'without_gst',
  'company_both_sides', '', 'On completion', 'Sample voucher workflow', 'not_issued'
),
(
  'DEMO-JO-0002', '2026-12-19T14:10:00+05:30', 'Demo Stitching Unit', 'Demo Address', '9876543210', 'Demo',
  'PI-DEMO-002', 'DEMO-PO-1001', 'ART-501', 'Demo Cotton Shirt', 'Free Size', 'Navy Blue',
  'meters', 80, 18.4, 4, 5, 'without_cutting', 'stitching_side', 'without_gst',
  'company_both_sides', '', 'On completion', 'Sample meter order', 'not_issued'
),
(
  'DEMO-JO-0003', '2026-12-18T11:45:00+05:30', 'Demo Stitching Unit', 'Demo Address', '9876543210', 'Demo',
  'PI-DEMO-003', 'DEMO-PO-1002', 'ART-502', 'Demo Black Trousers', 'M', 'Black',
  'pieces', 210, 25, 3, 5, 'with_cutting', 'company_side', 'with_gst',
  'company_both_sides', '', 'On completion', 'Sample job order', 'not_issued'
);
