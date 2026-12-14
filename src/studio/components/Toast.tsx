import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import { cx } from "./ui";

type Tone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  tone: Tone;
}

interface ToastApi {
  push: (toast: { title: string; description?: string; tone?: Tone }) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside <ToastProvider>");
  return value;
}

const ICONS = {
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
};

const TONES: Record<Tone, string> = {
  success: "border-accent/40 text-accent",
  error: "border-danger/40 text-danger",
  info: "border-line text-muted",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const remove = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const push = useCallback<ToastApi["push"]>(
    ({ title, description, tone = "info" }) => {
      const id = nextId.current++;
      setItems((current) => [...current.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => remove(id), tone === "error" ? 9000 : 4800);
    },
    [remove],
  );

  const api = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[min(380px,calc(100vw-40px))] flex-col gap-2">
        {items.map((item) => {
          const Icon = ICONS[item.tone];
          return (
            <div
              key={item.id}
              className={cx(
                "pointer-events-auto flex items-start gap-3 rounded-xl border bg-panel/95 px-4 py-3 shadow-panel backdrop-blur",
                TONES[item.tone],
              )}
            >
              <Icon size={16} className="mt-0.5 shrink-0" strokeWidth={1.9} />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-medium text-ink">{item.title}</div>
                {item.description ? (
                  <div className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-muted">
                    {item.description}
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => remove(item.id)}
                className="rounded p-0.5 text-faint transition hover:text-ink"
                aria-label="Dismiss notification"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
