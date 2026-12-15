import { createFileRoute } from "@tanstack/react-router";

function CheckingAndPackingApp() {
  return (
    <main className="h-screen min-h-screen w-full overflow-hidden">
      <iframe
        title="Aarupadai Exports Checking Sheets and Packing"
        src="/aarupadai/index.html"
        className="block h-screen min-h-screen w-full border-0"
      />
    </main>
  );
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AArupadai Exports | Checking & Packing" },
      {
        name: "description",
        content: "Checking sheets and daily packing records for Aarupadai Exports.",
      },
    ],
  }),
  component: CheckingAndPackingApp,
});
