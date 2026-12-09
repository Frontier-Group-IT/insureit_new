"use client";

import { useCallback, useEffect, useState } from "react";
import { Check } from "lucide-react";

export function CustomerVehicleSavedDialog() {
  const [open, setOpen] = useState(true);

  const dismiss = useCallback(() => {
    setOpen(false);
    // Consume the one-time success flag without triggering another route navigation.
    const url = new URL(window.location.href);
    if (url.searchParams.get("added") === "1") {
      url.searchParams.delete("added");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(dismiss, 1000);
    return () => window.clearTimeout(timeout);
  }, [dismiss]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 px-4" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="vehicle-added-heading"
        aria-describedby="vehicle-added-description"
        className="w-full max-w-[360px] rounded-[22px] bg-white px-5 pb-5 pt-6 text-center shadow-2xl"
      >
        <div className="mx-auto flex h-[66px] w-[66px] items-center justify-center rounded-full bg-[#F3F9F1]">
          <Check aria-hidden="true" className="h-8 w-8 text-[#23A243]" strokeWidth={2.2} />
        </div>
        <h2 id="vehicle-added-heading" className="mt-4 text-[19px] font-extrabold leading-tight text-[#151821]">
          Vehicle Added Successfully!
        </h2>
        <p id="vehicle-added-description" className="mt-3 text-[13px] leading-5 text-[#697282]">
          Your vehicle has been saved.
        </p>
        <div className="mt-5 border-t border-[#E5E7EB] pt-4">
          <button type="button" onClick={dismiss} className="min-h-[44px] w-full rounded-[10px] bg-[#4334B4] px-4 text-sm font-bold text-white transition-colors hover:bg-[#352795] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4334B4]">
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
