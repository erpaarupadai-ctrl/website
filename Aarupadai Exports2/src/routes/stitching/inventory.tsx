import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/stitching/inventory")({
  component: () => <Outlet />,
});
