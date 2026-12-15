"use client";

import { useCallback, useRef, useState } from "react";

export type ToastAction = { label: string; onClick: () => void };
export type ToastState = { msg: string; kind: "success" | "error"; action?: ToastAction } | null;

export function useToast() {
  const [toast, setToast] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback((msg: string, kind: "success" | "error" = "success", action?: ToastAction) => {
    clearTimeout(timer.current);
    setToast({ msg, kind, action });
    // leave a bit longer to click when there is an action attached
    timer.current = setTimeout(() => setToast(null), action ? 8000 : 4000);
  }, []);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setToast(null);
  }, []);

  return { toast, show, hide };
}