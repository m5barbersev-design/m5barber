import { CameraOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type CameraState = "starting" | "live" | "denied" | "unavailable";

/** Camera dialog of the salon space: calls onScan with the text of each QR code it reads. */
export function QrScannerDialog({
  open,
  onOpenChange,
  onScan,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScan: (text: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Scanner la carte d'un client</DialogTitle>
          <DialogDescription>
            Place le QR code du client dans le cadre : son tampon est ajouté tout seul.
          </DialogDescription>
        </DialogHeader>
        {open ? <ScannerView onScan={onScan} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ScannerView({ onScan }: { onScan: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);
  const [state, setState] = useState<CameraState>("starting");

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let frame = 0;
    // The same code stays in front of the camera for many frames: report it once.
    let last = { text: "", at: 0 };
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const start = async () => {
      if (!ctx || !navigator.mediaDevices?.getUserMedia) return setState("unavailable");
      try {
        const [{ default: jsQR }, media] = await Promise.all([
          import("jsqr"),
          navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }),
        ]);
        stream = media;
        const video = videoRef.current;
        if (stopped || !video) return media.getTracks().forEach((t) => t.stop());
        video.srcObject = media;
        await video.play();
        setState("live");
        const tick = () => {
          if (stopped) return;
          if (video.readyState >= 2 && video.videoWidth > 0) {
            const scale = Math.min(1, 640 / video.videoWidth);
            const w = Math.round(video.videoWidth * scale);
            const h = Math.round(video.videoHeight * scale);
            canvas.width = w;
            canvas.height = h;
            ctx.drawImage(video, 0, 0, w, h);
            const hit = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
            const now = Date.now();
            if (hit?.data && (hit.data !== last.text || now - last.at > 3000)) {
              last = { text: hit.data, at: now };
              onScanRef.current(hit.data);
            }
          }
          frame = requestAnimationFrame(tick);
        };
        tick();
      } catch (e) {
        if (stopped) return;
        const refused = e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError");
        setState(refused ? "denied" : "unavailable");
      }
    };
    void start();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (state === "denied" || state === "unavailable") {
    return (
      <p role="alert" className="flex items-start gap-3 rounded-2xl border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">
        <CameraOff className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        {state === "denied"
          ? "L'appareil photo est bloqué. Autorise-le pour ce site dans les réglages du navigateur, puis rouvre le scanner."
          : "Aucun appareil photo utilisable ici. Cherche le client par son prénom, son numéro ou son code."}
      </p>
    );
  }

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-secondary">
      <video
        ref={videoRef}
        muted
        playsInline
        aria-label="Image de l'appareil photo"
        className="size-full object-cover"
      />
      <span aria-hidden="true" className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-primary" />
      {state === "starting" ? (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          Ouverture de l'appareil photo…
        </p>
      ) : null}
    </div>
  );
}
