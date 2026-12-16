"use client";
import { useEffect } from "react";
import { Printer } from "lucide-react";

export function PrintTrigger() {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, []);
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary btn-sm no-print">
      <Printer className="h-4 w-4" aria-hidden /> Print
    </button>
  );
}
