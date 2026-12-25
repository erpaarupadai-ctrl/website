import { createFileRoute } from "@tanstack/react-router";
import { CuttingHomePage } from "@frontend/features/cutting/pages/CuttingHomePage";

export const Route = createFileRoute("/cutting/")({
  head: () => ({ meta: [{ title: "Cutting Overview | Aarupadai Exports" }] }),
  component: CuttingHomePage,
});
