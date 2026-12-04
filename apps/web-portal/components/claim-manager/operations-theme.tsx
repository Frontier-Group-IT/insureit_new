"use client";

import { useEffect, useState } from "react";
import { Monitor, Sun, Moon } from "lucide-react";

type Theme = "system" | "light" | "dark";
const options = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
] as const;

export function useOperationsTheme(enabled: boolean, userId?: string) {
  const [theme, setTheme] = useState<Theme>("light");
  const key = "insureit:operations-theme:" + (userId ?? "local");
  useEffect(() => {
    if (!enabled) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    let preference: Theme = "light";
    try {
      const saved = localStorage.getItem(key);
      if (saved === "system" || saved === "light" || saved === "dark") preference = saved;
    } catch { /* storage may be unavailable */ }
    const apply = () => {
      document.documentElement.dataset.operationsTheme = preference === "system" ? (media.matches ? "dark" : "light") : preference;
      setTheme(preference);
    };
    const change = (event: Event) => {
      preference = (event as CustomEvent<Theme>).detail;
      apply();
    };
    apply();
    media.addEventListener("change", apply);
    window.addEventListener("insureit-operations-theme", change);
    return () => {
      media.removeEventListener("change", apply);
      window.removeEventListener("insureit-operations-theme", change);
      delete document.documentElement.dataset.operationsTheme;
    };
  }, [enabled, key]);

  function select(value: Theme) {
    try { localStorage.setItem(key, value); } catch { /* session still works */ }
    window.dispatchEvent(new CustomEvent("insureit-operations-theme", { detail: value }));
  }
  return { theme, select };
}

export function OperationsThemeSelector({ theme, select }: { theme: Theme; select: (value: Theme) => void }) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5" role="group" aria-label="Theme">
      <span className="text-sm text-slate-600">Theme</span>
      <div className="flex items-center gap-0.5 rounded-full border border-slate-200 bg-slate-50 p-1">
        {options.map(({ value, label, Icon }) => (
          <button key={value} type="button" title={label} aria-label={label + " theme"} aria-pressed={theme === value}
            onClick={() => select(value)}
            className={`grid h-8 w-8 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6759ff] ${theme === value ? "bg-white text-navy-900 shadow-sm" : "text-slate-500 hover:text-navy-900"}`}>
            <Icon className="h-4 w-4" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
