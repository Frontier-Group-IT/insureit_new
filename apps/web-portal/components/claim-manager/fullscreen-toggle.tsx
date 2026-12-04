"use client";

import { useEffect, useState } from "react";
import { Maximize, Minimize } from "lucide-react";

export function FullscreenToggle() {
  const [supported, setSupported] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const sync = () => {
      setFullscreen(Boolean(document.fullscreenElement));
      setSupported(Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen));
    };
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  if (!supported) return null;
  const label = fullscreen ? "Exit fullscreen" : "Fullscreen";

  async function toggle() {
    setPending(true);
    setError(false);
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-label={label}
        title={label}
        className="flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-white/55 bg-white/52 px-3 text-xs font-semibold text-[#183456] shadow-[0_8px_24px_rgba(28,39,68,.10)] backdrop-blur-xl hover:border-[#7D91B4] hover:text-[#6759ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6759ff] disabled:opacity-60"
      >
        <span className="sm:hidden" aria-hidden="true">{fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}</span>
        <span className="hidden sm:inline">{label}</span>
      </button>
      {error ? <span role="status" className="absolute right-0 top-full z-50 mt-2 w-48 rounded-lg border border-slate-200 bg-white p-2 text-xs text-[#183456] shadow-md">Fullscreen is unavailable. Please try again.</span> : null}
    </div>
  );
}
