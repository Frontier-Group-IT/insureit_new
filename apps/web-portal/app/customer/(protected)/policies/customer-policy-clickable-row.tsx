"use client";

import { useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";

export function CustomerPolicyClickableRow({ href, children }: { href: string; children: ReactNode }) {
  const router = useRouter();

  function open(event: MouseEvent<HTMLTableRowElement>) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest("a,button,input,select,textarea,[role=button]")) return;
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && selection.anchorNode && event.currentTarget.contains(selection.anchorNode)) return;
    if (event.ctrlKey || event.metaKey) {
      window.open(href, "_blank", "noopener,noreferrer");
      return;
    }
    router.push(href);
  }

  return (
    <tr onClick={open} className="customer-register-row group relative cursor-pointer hover:bg-[#F7FAFE] focus-within:bg-[#F0F7FF]">
      {children}
    </tr>
  );
}
