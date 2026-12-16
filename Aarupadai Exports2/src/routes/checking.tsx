import { createFileRoute } from "@tanstack/react-router";

function CheckingPage() {
  return (
    <main className="h-screen min-h-screen w-full overflow-hidden">
      <iframe
        title="Aarupadai Exports Checking Sheets"
        src="/aarupadai/index.html?mode=checking"
        className="block h-screen min-h-screen w-full border-0"
      />
    </main>
  );
}

export const Route = createFileRoute("/checking")({
  head: () => ({ meta: [{ title: "Aarupadai Exports | Checking Sheets" }] }),
  component: CheckingPage,
});
