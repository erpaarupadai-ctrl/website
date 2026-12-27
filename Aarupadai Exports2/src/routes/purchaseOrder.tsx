import { createFileRoute } from "@tanstack/react-router";
import PurchaseOrderPanel from "@frontend/features/purchase-orders/PurchaseOrderPanel";

export const Route = createFileRoute("/purchaseOrder")({ component: PurchaseOrderPanel });
