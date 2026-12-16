"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-fetches server data while the tab is visible so the reception view stays live. */
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
