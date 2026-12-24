import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@frontend/components/ui/button";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  override state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || "Unexpected rendering error" };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="app-backdrop flex min-h-screen items-center justify-center p-6">
          <div className="glass-strong max-w-md p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3FF] text-[#173A8A] border border-[#DCE5FF]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-xl font-medium text-[#173A8A]">Something went wrong</h2>
            <p className="mt-2 text-sm text-[#5B6B8A]">{this.state.message}</p>
            <Button
              className="mt-6"
              onClick={() => {
                this.setState({ hasError: false, message: "" });
                window.location.href = "/";
              }}
            >
              <RotateCcw className="h-4 w-4" />
              Reload Application
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
