import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Camera, QrCode, Search } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useErpStore } from "@/lib/store/erp-store";

export function QrScannerPage() {
  const { state } = useErpStore();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [codeInput, setCodeInput] = useState("AE-B-000101");
  const [cameraActive, setCameraActive] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    if (!cameraActive) return;

    const startCam = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        toast.error("Camera permission unavailable — enter the sticker code manually below.");
        setCameraActive(false);
      }
    };
    void startCam();

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [cameraActive]);

  const openByCode = (raw: string) => {
    const clean = raw.trim().toUpperCase().split("/verify/").pop() ?? raw.trim().toUpperCase();
    const matched = state.bills.find((b) => b.verification_code?.toUpperCase() === clean);
    if (matched) {
      void navigate({ to: "/bills/$billId", params: { billId: matched.id } });
    } else {
      void navigate({ to: "/verify/$code", params: { code: clean } });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sticker Verification"
        title="Scan Bill QR Sticker"
        subtitle="Scan any AE-B-XXXXXX sticker with your tablet camera or look up the code directly."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardContent className="pt-6 space-y-4 text-center">
            {cameraActive ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="w-full aspect-video rounded-2xl bg-black object-cover"
              />
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-2xl border border-dashed border-white/20 bg-white/[0.03]">
                <QrCode className="h-14 w-14 text-[#FF8A3D]" />
              </div>
            )}
            <Button
              size="touch"
              className="w-full"
              onClick={() => setCameraActive((c) => !c)}
            >
              <Camera className="h-5 w-5" />
              {cameraActive ? "Stop Camera" : "Start Camera Scanner"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="text-sm font-medium">Lookup Sticker Code</div>
            <div className="flex gap-2">
              <Input
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="e.g. AE-B-000101"
              />
              <Button onClick={() => openByCode(codeInput)}>
                <Search className="h-4 w-4" />
                Open
              </Button>
            </div>
            <div className="space-y-1.5 pt-2">
              <div className="text-xs text-white/60">Recent Accepted Stickers</div>
              {state.bills
                .filter((b) => b.verification_code)
                .map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => openByCode(b.verification_code!)}
                    className="flex w-full items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-xs hover:bg-white/[0.09] cursor-pointer"
                  >
                    <span className="font-mono text-[#FF8A3D]">{b.verification_code}</span>
                    <span className="text-white/75 truncate ml-2">{b.supplier_name_raw}</span>
                  </button>
                ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
