"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, ImageUp, RotateCcw, ScanFace, SwitchCamera, X } from "lucide-react";
import clsx from "clsx";

export interface CapturedPhoto {
  blob: Blob;
  url: string;
  source: "camera" | "upload";
}

const MAX_SIDE = 960;

/** Re-encodes any image to a JPEG ≤ 960px. Also strips EXIF/location data. */
async function normalise(source: CanvasImageSource, w: number, h: number, mirror: boolean): Promise<Blob> {
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d")!;
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode photo"))), "image/jpeg", 0.88),
  );
}

export function PhotoCapture({
  value,
  onChange,
  error,
}: {
  value: CapturedPhoto | null;
  onChange: (p: CapturedPhoto | null) => void;
  error?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [live, setLive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [camError, setCamError] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLive(false);
  }, []);

  useEffect(() => stop, [stop]);

  // Attach the stream once the <video> element has mounted.
  useEffect(() => {
    const v = videoRef.current;
    if (live && v && streamRef.current && v.srcObject !== streamRef.current) {
      v.srcObject = streamRef.current;
      void v.play().catch(() => undefined);
    }
  }, [live]);

  const start = useCallback(
    async (mode: "user" | "environment" = facing) => {
      setCamError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError("This browser can’t open the camera. Upload a photo instead.");
        return;
      }
      setStarting(true);
      stop();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        streamRef.current = stream;
        setLive(true);
      } catch (e) {
        const name = (e as DOMException)?.name;
        setCamError(
          name === "NotAllowedError"
            ? "Camera access was blocked. Allow camera access in your browser, or upload a photo instead."
            : name === "NotFoundError"
              ? "No camera was found on this device. Upload a photo instead."
              : "The camera could not start. Upload a photo instead.",
        );
      } finally {
        setStarting(false);
      }
    },
    [facing, stop],
  );

  const capture = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
    const blob = await normalise(v, v.videoWidth, v.videoHeight, facing === "user");
    stop();
    if (value) URL.revokeObjectURL(value.url);
    onChange({ blob, url: URL.createObjectURL(blob), source: "camera" });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setCamError("Choose an image file (JPG, PNG or WebP).");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setCamError("That image is too large. Choose one under 15 MB.");
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const blob = await normalise(bitmap, bitmap.width, bitmap.height, false);
      stop();
      if (value) URL.revokeObjectURL(value.url);
      setCamError(null);
      onChange({ blob, url: URL.createObjectURL(blob), source: "upload" });
    } catch {
      setCamError("That image could not be read. Try a different photo.");
    }
  };

  const retake = () => {
    if (value) URL.revokeObjectURL(value.url);
    onChange(null);
    void start();
  };

  const flip = () => {
    const next = facing === "user" ? "environment" : "user";
    setFacing(next);
    void start(next);
  };

  return (
    <div>
      <div
        className={clsx(
          "relative mx-auto aspect-[4/3] w-full max-w-xl overflow-hidden rounded-3xl bg-ink",
          error && !value && "ring-2 ring-coral",
        )}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value.url} alt="Your photograph" className="h-full w-full object-cover" />
        ) : live ? (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className={clsx("h-full w-full object-cover", facing === "user" && "-scale-x-100")}
            />
            {/* Face guide */}
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="h-[72%] aspect-[3/4] rounded-[50%] border-2 border-dashed border-white/70 shadow-[0_0_0_999px_rgba(10,26,63,.35)]" />
            </div>
            <p className="absolute inset-x-0 top-4 text-center text-sm font-medium text-white/90">
              Fit your face inside the oval and look at the camera
            </p>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-white/80">
            <ScanFace className="h-14 w-14 text-cyan-brand" strokeWidth={1.5} aria-hidden />
            <p className="max-w-xs text-sm">Your photo appears on your visitor pass so reception can recognise you.</p>
          </div>
        )}
        {flash && <div className="absolute inset-0 bg-white" aria-hidden />}
      </div>

      <div className="mx-auto mt-4 flex max-w-xl flex-wrap items-center justify-center gap-2">
        {value ? (
          <>
            <button type="button" onClick={retake} className="btn-ghost">
              <RotateCcw className="h-4 w-4" aria-hidden /> Retake photo
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost">
              <ImageUp className="h-4 w-4" aria-hidden /> Upload a different photo
            </button>
          </>
        ) : live ? (
          <>
            <button type="button" onClick={capture} className="btn-primary min-w-44">
              <Camera className="h-5 w-5" aria-hidden /> Take photo
            </button>
            <button type="button" onClick={flip} className="btn-ghost" aria-label="Switch camera">
              <SwitchCamera className="h-4 w-4" aria-hidden /> Switch camera
            </button>
            <button type="button" onClick={stop} className="btn-ghost" aria-label="Close camera">
              <X className="h-4 w-4" aria-hidden /> Cancel
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => start()} disabled={starting} className="btn-primary min-w-44">
              <Camera className="h-5 w-5" aria-hidden /> {starting ? "Opening camera…" : "Open camera"}
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost">
              <ImageUp className="h-4 w-4" aria-hidden /> Upload a photo
            </button>
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {(camError || (error && !value)) && (
        <p role="alert" className="mx-auto mt-3 max-w-xl text-center text-sm font-medium text-coral">
          {camError ?? error}
        </p>
      )}
      {value && (
        <p className="mt-3 text-center text-sm text-ink-mute">
          {value.source === "camera" ? "Photo taken." : "Photo uploaded."} Happy with it? Continue to review.
        </p>
      )}
    </div>
  );
}
