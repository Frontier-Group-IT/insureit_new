"use client";

import { useEffect, useRef } from "react";
import { AlertTriangle } from "lucide-react";

export function CustomerErrorDialog({ message, onClose, title = "Check details", compact = false }: {
  message: string | null;
  onClose: () => void;
  title?: string;
  compact?: boolean;
}) {
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!message) return;
    okRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [message, onClose]);

  if (!message) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B3C]/60 px-4 py-6" role="presentation">
      <div role="alertdialog" aria-modal="true" aria-labelledby="customer-error-title" aria-describedby="customer-error-message"
        className={`${compact ? "max-w-[340px] rounded-2xl" : "max-w-[505px] rounded-[22px]"} w-full overflow-hidden bg-white shadow-[0_24px_75px_rgba(8,30,65,0.27)]`}>
        <div className={compact ? "flex flex-col items-center px-4 pb-4 pt-5 text-center" : "flex flex-col items-center px-6 pb-7 pt-7 text-center"}>
          <span className={compact ? "mb-2.5 grid h-9 w-9 place-items-center rounded-full bg-[#FFF1E7] text-[#D86A17]" : "mb-5 grid h-[54px] w-[54px] place-items-center rounded-full bg-[#FFF1E7] text-[#D86A17]"}>
            <AlertTriangle className={compact ? "h-4 w-4" : "h-6 w-6"} aria-hidden="true" />
          </span>
          <h2 id="customer-error-title" className={compact ? "text-[14px] font-bold text-[#142C50]" : "text-[17px] font-bold text-[#142C50]"}>{title}</h2>
          <p id="customer-error-message" className={compact ? "mt-2 text-[11px] leading-[1.55] text-[#75829A]" : "mt-4 text-[13px] leading-6 text-[#75829A]"}>{message}</p>
        </div>
        <div className={compact ? "border-t border-[#E5ECF5] bg-[#F7F9FD] px-4 py-2.5" : "border-t border-[#E5ECF5] bg-[#F7F9FD] px-6 py-4"}>
          <button ref={okRef} type="button" onClick={onClose}
            className={`${compact ? "min-h-9 rounded-lg text-xs" : "min-h-12 rounded-xl text-sm"} w-full bg-[#17365D] font-bold text-white transition hover:bg-[#102B4C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17365D]`}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
