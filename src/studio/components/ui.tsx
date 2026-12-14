import React from "react";
import { Loader2 } from "lucide-react";
import type { ProjectRecord, RenderJob } from "../../shared/types";

export function cx(...values: (string | false | null | undefined)[]): string {
  return values.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md";

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  children,
  className,
  disabled,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}) {
  const variants: Record<ButtonVariant, string> = {
    primary:
      "border border-accent/80 bg-accent text-[#052e23] hover:bg-accent-2 hover:border-accent-2 shadow-[0_10px_34px_-18px_rgba(16,185,129,0.75)]",
    secondary:
      "border border-line bg-surface text-ink hover:border-[#425049] hover:bg-[#252e29]",
    ghost: "border border-transparent bg-transparent text-muted hover:bg-surface hover:text-ink",
    danger:
      "border border-danger/35 bg-danger/10 text-danger hover:bg-danger/15 hover:border-danger/55",
  };
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={cx(
        "studio-focus inline-flex items-center justify-center gap-2 rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-45",
        size === "sm" ? "h-8 px-3 text-[12px]" : "h-9 px-4 text-[13px]",
        variants[variant],
        className,
      )}
    >
      {loading ? <Loader2 size={14} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cx(
        "studio-focus inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-muted transition hover:border-line hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Panel({
  children,
  className,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "section" | "article";
}) {
  return (
    <Tag className={cx("rounded-xl border border-line/70 bg-panel", className)}>{children}</Tag>
  );
}

export function SectionLabel({
  children,
  className,
  color = "text-faint",
}: {
  children: React.ReactNode;
  className?: string;
  color?: string;
}) {
  return (
    <div
      className={cx(
        "font-mono text-[10px] font-medium uppercase tracking-[0.18em]",
        color,
        className,
      )}
    >
      {children}
    </div>
  );
}

const STATUS_STYLES: Record<string, { label: string; className: string; dot: string }> = {
  draft: { label: "Draft", className: "border-line bg-surface text-muted", dot: "bg-muted" },
  analyzed: {
    label: "Analyzed",
    className: "border-warn/30 bg-warn/10 text-warn",
    dot: "bg-warn",
  },
  storyboard: {
    label: "Storyboard",
    className: "border-accent/30 bg-accent/10 text-accent-2",
    dot: "bg-accent",
  },
  rendering: {
    label: "Rendering",
    className: "border-accent/40 bg-accent/10 text-accent-2",
    dot: "bg-accent animate-pulse",
  },
  rendered: {
    label: "Rendered",
    className: "border-accent/45 bg-accent/12 text-accent-2",
    dot: "bg-accent-2",
  },
  error: { label: "Error", className: "border-danger/40 bg-danger/10 text-danger", dot: "bg-danger" },
};

export function StatusPill({ status, className }: { status: ProjectRecord["status"] | string; className?: string }) {
  const style = STATUS_STYLES[status] ?? {
    label: status,
    className: "border-line bg-surface text-muted",
    dot: "bg-muted",
  };
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.13em]",
        style.className,
        className,
      )}
    >
      <span className={cx("h-1 w-1 rounded-full", style.dot)} />
      {style.label}
    </span>
  );
}

export function JobStatusDot({ status }: { status: RenderJob["status"] }) {
  const color =
    status === "done"
      ? "bg-accent"
      : status === "error"
        ? "bg-danger"
        : status === "running"
          ? "bg-warn animate-pulse"
          : status === "cancelled"
            ? "bg-muted"
            : "bg-faint";
  return <span className={cx("h-1.5 w-1.5 shrink-0 rounded-full", color)} />;
}

export function Field({
  label,
  hint,
  children,
  className,
  optional,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  optional?: boolean;
}) {
  return (
    <label className={cx("block", className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">{label}</span>
        {optional ? <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">optional</span> : null}
      </div>
      {children}
      {hint ? <div className="mt-1.5 text-[11px] leading-relaxed text-faint">{hint}</div> : null}
    </label>
  );
}

const FIELD_CLASS =
  "w-full rounded-lg border border-line bg-[#111614] px-3 py-2 text-[13px] text-ink placeholder:text-faint transition hover:border-[#3b463f] focus:border-accent/60 studio-focus";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} {...rest} className={cx(FIELD_CLASS, className)} />;
  },
);

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} {...rest} className={cx(FIELD_CLASS, "resize-y leading-relaxed", className)} />;
});

export function Select({
  className,
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...rest}
      className={cx(FIELD_CLASS, "cursor-pointer appearance-none bg-[#111614]", className)}
    >
      {children}
    </select>
  );
}

export function Progress({
  value,
  tone = "accent",
  className,
}: {
  value: number;
  tone?: "accent" | "danger" | "warn";
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const color = tone === "danger" ? "bg-danger" : tone === "warn" ? "bg-warn" : "bg-accent";
  return (
    <div className={cx("h-1 w-full overflow-hidden rounded-full bg-surface", className)}>
      <div
        className={cx("h-full rounded-full transition-[width] duration-500", color)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={cx("animate-spin text-muted", className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-line/80 px-6 py-12 text-center",
        className,
      )}
    >
      {icon ? <div className="mb-3 text-faint">{icon}</div> : null}
      <div className="text-[14px] font-medium text-ink">{title}</div>
      {description ? <div className="mt-1.5 max-w-sm text-[12px] leading-relaxed text-muted">{description}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cx("h-px w-full bg-line/70", className)} />;
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[9px] text-muted">
      {children}
    </span>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  tone = "danger",
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-5">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-black/65 backdrop-blur-sm"
        onClick={onCancel}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="relative w-full max-w-[420px] rounded-xl border border-line bg-panel p-5 shadow-panel"
      >
        <h2 id="confirm-title" className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
          {title}
        </h2>
        {description ? (
          <div className="mt-2 text-[12px] leading-relaxed text-muted">{description}</div>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            size="sm"
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

