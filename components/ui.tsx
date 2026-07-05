"use client";

/** Small shared UI primitives — hand-built, no component library. */

import Link from "next/link";
import { type ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-lg border border-line bg-surface shadow-[0_1px_2px_rgba(23,29,54,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}

export function Button({
  children,
  onClick,
  href,
  variant = "primary",
  disabled,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: "primary" | "secondary" | "ghost";
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-md px-4 h-9 text-sm font-medium transition-colors disabled:opacity-45 disabled:cursor-not-allowed";
  const styles = {
    primary: "bg-ultra text-white hover:bg-ultra-deep",
    secondary:
      "border border-line bg-surface text-ink hover:border-ink-3 hover:bg-paper",
    ghost: "text-ink-2 hover:text-ink hover:bg-paper",
  }[variant];
  if (href && !disabled) {
    return (
      <Link href={href} className={`${base} ${styles}`}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${base} ${styles}`}>
      {children}
    </button>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; live?: boolean }> = {
    draft: { label: "Draft", cls: "text-ink-2 border-line bg-paper" },
    pending: { label: "Queued", cls: "text-ink-2 border-line bg-paper" },
    generating: { label: "Generating", cls: "text-live border-live/30 bg-live-wash", live: true },
    running: { label: "Live", cls: "text-live border-live/30 bg-live-wash", live: true },
    ready: { label: "Ready", cls: "text-ok border-ok/30 bg-[#eaf6ef]" },
    complete: { label: "Complete", cls: "text-ok border-ok/30 bg-[#eaf6ef]" },
    failed: { label: "Failed", cls: "text-[#b3261e] border-[#b3261e]/30 bg-[#fbeae9]" },
  };
  const s = map[status] ?? { label: status, cls: "text-ink-2 border-line bg-paper" };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${s.cls}`}
    >
      {s.live && (
        <span className="qm-pulse inline-block h-1.5 w-1.5 rounded-full bg-live" />
      )}
      {s.label}
    </span>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center gap-3 px-8 py-14 text-center">
      <DotsIllustration />
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="max-w-md text-sm text-ink-2">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}

function DotsIllustration() {
  const dots = [];
  const colors = ["var(--line)", "var(--ink-3)", "var(--ultra)"];
  let i = 0;
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 8; x++) {
      dots.push(
        <circle
          key={i}
          cx={8 + x * 14}
          cy={8 + y * 14}
          r={3}
          fill={colors[(x * 7 + y * 3) % 17 === 0 ? 2 : (x + y) % 2 === 0 ? 1 : 0]}
        />,
      );
      i++;
    }
  return (
    <svg width="114" height="44" viewBox="0 0 114 44" aria-hidden="true">
      {dots}
    </svg>
  );
}

export function ErrorNote({
  message,
  hint,
}: {
  message: string;
  hint?: string;
}) {
  return (
    <div
      role="alert"
      className="rounded-md border border-[#b3261e]/30 bg-[#fbeae9] px-4 py-3 text-sm"
    >
      <p className="font-medium text-[#8c1d16]">{message}</p>
      {hint && <p className="mt-1 text-[#8c1d16]/80">{hint}</p>}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-3">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-md border border-line bg-surface px-3 h-9 text-sm text-ink placeholder:text-ink-3 focus:border-ultra";

export function SectionTitle({
  children,
  right,
}: {
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between">
      <h2 className="text-xl font-semibold">{children}</h2>
      {right}
    </div>
  );
}

export function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-ink-3">{label}</div>
      <div className="num mt-0.5 text-xl font-semibold text-ink">{value}</div>
      {sub && <div className="text-xs text-ink-3">{sub}</div>}
    </div>
  );
}
