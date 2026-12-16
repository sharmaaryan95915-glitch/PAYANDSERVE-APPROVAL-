"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteVisitor } from "@/app/admin/actions";

export function DeleteVisitorButton({ id, name, variant = "button", redirectTo }: { id: string; name: string; variant?: "button" | "menu"; redirectTo?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const confirm = () =>
    start(async () => {
      const res = await deleteVisitor(id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      ref.current?.close();
      if (redirectTo) router.replace(redirectTo);
      router.refresh();
    });

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          ref.current?.showModal();
        }}
        className={variant === "menu" ? "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-coral hover:bg-coral/10" : "btn-ghost text-coral"}
        role={variant === "menu" ? "menuitem" : undefined}
      >
        <Trash2 className="h-4 w-4" aria-hidden /> Delete record
      </button>
      <dialog ref={ref} className="w-[min(92vw,26rem)] rounded-2xl p-0 shadow-lift backdrop:bg-ink/50" aria-labelledby={`del-${id}`}>
        <div className="p-6">
          <h2 id={`del-${id}`} className="text-xl font-bold">Delete {name}’s record?</h2>
          <p className="mt-2 text-sm text-ink-soft">
            This permanently removes the visitor’s details, photo, résumé and visit log. It can’t be undone.
          </p>
          {error && <p role="alert" className="mt-3 text-sm font-medium text-coral">{error}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn-ghost btn-sm" onClick={() => ref.current?.close()} disabled={pending}>
              Keep record
            </button>
            <button type="button" className="btn-danger btn-sm" onClick={confirm} disabled={pending}>
              {pending ? "Deleting…" : "Delete permanently"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
