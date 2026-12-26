"use client";

import { CircleAlert } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

/** Toasts are only for failures and deletions (DESIGN.md). Copy and Save confirm on their buttons. */
const ToastContext = createContext<(message: string) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 5000);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 md:bottom-6"
      >
        {message ? (
          <p className="pointer-events-auto flex max-w-md items-start gap-2 rounded-md border border-border-strong bg-surface px-4 py-3 text-sm shadow-lg">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
            {message}
          </p>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}
