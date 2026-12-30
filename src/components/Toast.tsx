"use client";

import type { ToastState } from "@/lib/useToast";

export default function Toast({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  if (!toast) return null;
  const ok = toast.kind === "success";
  return (
    <div
      role="status"
      className={`fixed bottom-6 left-1/2 w-max max-w-[94vw] wrap-anywhere z-[70] flex -translate-x-1/2 items-center gap-3 rounded-md border px-4 py-3 text-sm shadow-lg ${
        ok ? "border-brand/30 bg-panel text-brand" : "border-rose-400/30 bg-panel text-danger"
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${ok ? "bg-brand" : "bg-rose-400"}`} />
      <span>{toast.msg}</span>
      {toast.action && (
        <button
          onClick={() => {
            toast.action!.onClick();
            onClose();
          }}
          className="rounded border border-current px-2 py-0.5 text-xs font-semibold hover:bg-rule"
        >
          {toast.action.label}
        </button>
      )}
      <button onClick={onClose} className="ml-1 text-xs opacity-70 hover:opacity-100">
        Dismiss
      </button>
    </div>
  );
}
