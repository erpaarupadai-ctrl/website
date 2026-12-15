import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { ErpStoreProvider } from "@/lib/store/erp-store";

function NotFoundComponent() {
  return (
    <div className="app-backdrop flex min-h-screen items-center justify-center px-4">
      <div className="glass-strong max-w-md p-8 text-center">
        <h1 className="text-7xl font-bold text-[#FF8A3D]">404</h1>
        <h2 className="mt-4 text-xl font-medium text-white">Page not found</h2>
        <p className="mt-2 text-sm text-white/70">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl bg-[#E65100] px-5 py-2.5 text-sm font-medium text-white shadow-[0_8px_24px_-6px_rgba(230,81,0,0.65)] hover:bg-[#BF4300]"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="app-backdrop flex min-h-screen items-center justify-center px-4">
      <div className="glass-strong max-w-md p-8 text-center">
        <h1 className="text-xl font-medium tracking-tight text-white">
          This page didn&apos;t load
        </h1>
        <p className="mt-2 text-sm text-white/70">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-xl bg-[#E65100] px-4 py-2 text-sm font-medium text-white hover:bg-[#BF4300] cursor-pointer"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/15"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#E65100" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Aarupadai Export" },
      { title: "Aarupadai Export | Textile ERP & AI Gatekeeper" },
      {
        name: "description",
        content:
          "Camera-driven AI invoice verification, job-work fabric tracker, QC, and payment gate for Aarupadai Export, Karur.",
      },
      { property: "og:title", content: "Aarupadai Export" },
      {
        property: "og:description",
        content: "AI-powered textile ERP and invoice verification gatekeeper.",
      },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "apple-touch-icon", href: "/icons/icon.svg" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@400;500;600&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body className="app-backdrop">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <ErpStoreProvider>
            <AuthProvider>
              <Outlet />
              <Toaster position="top-right" richColors />
            </AuthProvider>
          </ErpStoreProvider>
        </I18nProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
