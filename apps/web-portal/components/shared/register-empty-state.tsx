import type { ReactNode } from "react";

/** One consistent, accessible empty result layout for all Web Portal registers.
 * The illustration is decorative; each page supplies accurate context and optional actions.
 */
export const EMPTY_STATE_ARTWORK = "/assets/3D%20Blue%20Clipboard%20Inspection%20Icon.png";

export function RegisterEmptyState({
  title = "No Result Found",
  description,
  action,
  className = "",
  compact = false,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div role="status" className={`flex w-full min-w-0 flex-col items-center justify-center px-4 text-center ${compact ? "gap-2 py-6" : "gap-3 py-10 sm:py-12"} ${className}`}>
      <img
        src={EMPTY_STATE_ARTWORK}
        alt=""
        aria-hidden="true"
        width={237}
        height={200}
        className={`h-auto max-w-full object-contain ${compact ? "w-[132px] sm:w-[150px]" : "w-[176px] sm:w-[216px]"}`}
      />
      <h3 className="text-[16px] font-bold leading-tight text-[#172C50] sm:text-[18px]">{title}</h3>
      {description ? <p className="max-w-[480px] text-[11px] leading-5 text-[#71819A] sm:text-[12px]">{description}</p> : null}
      {action ? <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{action}</div> : null}
    </div>
  );
}
