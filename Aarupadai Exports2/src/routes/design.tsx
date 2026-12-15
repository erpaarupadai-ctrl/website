import { createFileRoute } from "@tanstack/react-router";
import { DesignPreviewPage } from "@/features/design/DesignPreviewPage";

export const Route = createFileRoute("/design")({
  head: () => ({ meta: [{ title: "Design System | Aarupadai Export" }] }),
  component: DesignPreviewPage,
});
