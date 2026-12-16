import { createFileRoute } from "@tanstack/react-router";

function PackingPage() {
  return (
    <main className="h-screen min-h-screen w-full overflow-hidden">
      <iframe
        title="Aarupadai Exports Packing"
        src="/aarupadai/index.html?mode=packing"
        className="block h-screen min-h-screen w-full border-0"
      />
    </main>
  );
}

export const Route = createFileRoute("/packing")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Packing" }] }),
  component: PackingPage,
});
