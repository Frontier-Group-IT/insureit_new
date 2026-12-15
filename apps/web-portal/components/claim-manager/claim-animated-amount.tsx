"use client";

import { useEffect, useRef } from "react";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });

export function ClaimAnimatedAmount({ value }: { value: unknown }) {
  const amount = (typeof value === "number" || (typeof value === "string" && value.trim() !== "")) && Number.isFinite(Number(value)) ? Number(value) : null;
  const finalText = amount === null ? "—" : currency.format(amount);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || amount === null || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let start: number | null = null;
    const finish = () => { cancelAnimationFrame(frame); node.textContent = finalText; };
    const tick = (now: number) => {
      start ??= now;
      const progress = Math.min(1, (now - start) / 850);
      node.textContent = progress === 1 ? finalText : currency.format(amount * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    preference.addEventListener("change", finish);
    return () => { finish(); preference.removeEventListener("change", finish); };
  }, [amount, finalText]);
  return <span className="operations-animated-amount" aria-label={finalText}><span aria-hidden="true" className="operations-amount-reserve">{finalText}</span><span ref={ref} aria-hidden="true" className="operations-amount-visible">{finalText}</span></span>;
}
