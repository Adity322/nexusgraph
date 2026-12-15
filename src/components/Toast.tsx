"use client";

import type { ToastState } from "@/lib/useToast";

export default function Toast({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  if (!toast) return null;
  const ok = toast.kind === "success";
  return (
    <div
      role="status"
      className={`fixed bottom-6 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-md border px-4 py-3 text-sm shadow-2xl ${
        ok
          ? "border-emerald-400/30 bg-[#0b1713] text-emerald-200"
          : "border-rose-400/30 bg-[#1a0d10] text-rose-200"
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${ok ? "bg-emerald-400" : "bg-rose-400"}`} />
      <span>{toast.msg}</span>
      {toast.action && (
        <button
          onClick={() => {
            toast.action!.onClick();
            onClose();
          }}
          className="rounded border border-current px-2 py-0.5 text-xs font-semibold hover:bg-white/10"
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