import { formatTime } from "@/lib/time";

export function StatusBadge({ status, at, showTime = false }: { status: "checked_in" | "checked_out"; at?: string | Date | null; showTime?: boolean }) {
  return status === "checked_in" ? (
    <span className="chip whitespace-nowrap text-[#0B8A63]" style={{ backgroundColor: "rgba(18,184,134,.12)" }}>
      <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden /> Inside
    </span>
  ) : (
    <span className="chip whitespace-nowrap bg-mist-deep text-ink-soft" title={at ? `Checked out at ${formatTime(at)} IST` : undefined}>
      Checked out{showTime && at ? ` ${formatTime(at)}` : ""}
    </span>
  );
}
