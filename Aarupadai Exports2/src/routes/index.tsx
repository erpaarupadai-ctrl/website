import { createFileRoute } from "@tanstack/react-router";
import { LandingPage } from "@/features/auth/LandingPage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Aarupadai Export | Welcome" },
      {
        name: "description",
        content: "Zero-typing AI invoice verification and textile job-work ERP for Aarupadai Export.",
      },
    ],
  }),
  component: LandingPage,
});
