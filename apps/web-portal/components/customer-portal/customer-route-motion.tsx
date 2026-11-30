"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";

// Keep the persistent layout and every form mounted. Animate only route changes,
// not query updates, data refreshes, keystrokes or submissions.
export function CustomerRouteMotion({ children, className }: { children: ReactNode; className: string }) {
  const pathname = usePathname();
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const content = contentRef.current;
    if (!content || typeof content.animate !== "function") return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches || content.closest('[data-experience-motion="off"],[data-experience-motion="reduced"]')) return;
    // No transform on the layout: fixed dialogs retain their viewport positioning.
    // No fill mode: the animation must not leave a persistent stacking context.
    const animation = content.animate([{ opacity: 0.84 }, { opacity: 1 }], {
      duration: 260,
      easing: "cubic-bezier(.2,.75,.25,1)",
    });
    const onPreference = () => { if (preference.matches) animation.cancel(); };
    preference.addEventListener("change", onPreference);
    const scope = content.closest("[data-experience-motion]");
    const observer = new MutationObserver(() => { if (scope?.getAttribute("data-experience-motion") !== "standard") animation.cancel(); });
    if (scope) observer.observe(scope, { attributes: true, attributeFilter: ["data-experience-motion"] });
    return () => {
      preference.removeEventListener("change", onPreference);
      animation.cancel();
      observer.disconnect();
    };
  }, [pathname]);

  return <div ref={contentRef} className={className}>{children}</div>;
}
