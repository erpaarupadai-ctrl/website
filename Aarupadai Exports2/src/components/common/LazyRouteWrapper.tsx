import React, { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function RouteSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-64 bg-white/10 rounded-xl" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Skeleton className="h-28 w-full bg-white/10 rounded-2xl" />
        <Skeleton className="h-28 w-full bg-white/10 rounded-2xl" />
        <Skeleton className="h-28 w-full bg-white/10 rounded-2xl" />
      </div>
      <Skeleton className="h-72 w-full bg-white/10 rounded-2xl" />
    </div>
  );
}

export function LazyRoute({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<RouteSkeleton />}>{children}</Suspense>;
}
