"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { createPortal } from "react-dom";

export function UnclassifiedDocumentsDialog({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const visible = open && count > 0;
  useEffect(() => {
    if (!visible) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      // A nested delete confirmation or error dialog owns keyboard interaction.
      if (document.querySelector('[role="alertdialog"][aria-modal="true"]')) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
      }
      if (event.key === "Tab") {
        const elements = dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href],button:not([disabled]),select:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])'
        );
        if (!elements?.length) return;
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    dialogRef.current?.querySelector<HTMLElement>("button")?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      triggerRef.current?.focus();
    };
  }, [visible]);

  if (!count) return null;
  return <>
    <button
      ref={triggerRef}
      type="button"
      data-operations-multiple-documents="true"
      onClick={() => setOpen(true)}
      aria-haspopup="dialog"
      className="motion-safe:animate-pulse inline-flex min-h-8 items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-semibold text-red-600 ring-1 ring-red-300 shadow-[0_0_12px_rgba(239,68,68,0.28)] transition hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
    >
      <span>Unclassified Documents</span>
      <span className="rounded-full bg-red-100 px-2 py-0.5 tabular-nums">{count}</span>
    </button>
    {visible && typeof document !== "undefined" ? createPortal(<div
      className="fixed inset-0 z-[150] grid place-items-center overflow-hidden bg-[#071D49]/60 p-3 sm:p-6"
      onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}
    >
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="unclassified-documents-title"
        className="flex w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-[#D9E3F0] bg-white shadow-2xl max-h-[calc(100dvh-24px)] sm:max-h-[calc(100dvh-48px)]">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E6EDF7] px-4 py-3 sm:px-5">
          <div>
            <h2 id="unclassified-documents-title" className="text-[17px] font-bold text-[#071D49]">Unclassified Documents</h2>
            <p className="mt-1 text-[12px] text-[#64748B]">Assign each uploaded file to its verification category before verifying it.</p>
            <span className="mt-1 inline-block text-[11px] font-semibold text-amber-800">{count} file{count === 1 ? "" : "s"} to classify</span>
          </div>
          <button type="button" aria-label="Close unclassified documents" onClick={() => setOpen(false)}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#D9E3F0] text-[#395476] hover:bg-[#F3F7FD]"><X size={18}/></button>
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3 sm:p-4">{children}</div>
      </div>
    </div>, document.body) : null}
  </>;
}
