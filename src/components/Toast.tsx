"use client";

import type { ToastState } from "@/lib/useToast";

export default function Toast({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  if (!toast) return null;
  const ok = toast.kind === "success";
  return (
    <div
      role="status"
      className={`fixed bottom-6 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-xl ${
        ok
          ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
          : "border-rose-400/30 bg-rose-500/15 text-rose-200"
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${ok ? "bg-emerald-400" : "bg-rose-400"}`} />
      <span>{toast.msg}</span>
      <button onClick={onClose} className="ml-1 text-xs opacity-70 hover:opacity-100">
        Dismiss
      </button>
    </div>
  );
}