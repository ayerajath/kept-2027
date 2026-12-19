"use client";

import { useEffect, useState } from "react";

export function cx(...a: (string | false | null | undefined)[]) {
  return a.filter(Boolean).join(" ");
}

const base =
  "inline-flex items-center justify-center gap-2 rounded-full px-5 min-h-11 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
const variants = {
  primary: "bg-terracotta text-white hover:bg-terracotta-dark",
  sage: "bg-sage text-white hover:bg-[#3f5a48]",
  ghost: "border border-line bg-paper text-ink hover:bg-linen",
  quiet: "text-stone hover:text-ink underline underline-offset-4",
} as const;

export function Button({
  variant = "primary",
  className,
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return <button type="button" {...p} className={cx(base, variants[variant], className)} />;
}

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...p}
      className={cx("rounded-2xl border border-line bg-paper p-5 shadow-paper", className)}
    />
  );
}

export function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-semibold uppercase tracking-wider text-stone">
        {label}
      </label>
      {children}
    </div>
  );
}

export const inputCls =
  "w-full min-h-11 rounded-xl border border-line bg-white px-3.5 text-base text-ink placeholder:text-stone/60";

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-terracotta">{children}</p>
  );
}

export function ProgressBar({
  value,
  tone = "sage",
  label,
}: {
  value: number; // 0..100
  tone?: "sage" | "terracotta";
  label: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 w-full overflow-hidden rounded-full bg-line"
    >
      <div
        className={cx("h-full rounded-full transition-all", tone === "sage" ? "bg-sage" : "bg-terracotta")}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

/** Re-renders on an interval so countdowns stay live. */
export function useNow(intervalMs = 30000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-ink/40"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="rise relative max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-linen p-5 sm:max-w-lg sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="display text-2xl font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 px-3 text-sm font-semibold text-stone hover:text-ink"
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
