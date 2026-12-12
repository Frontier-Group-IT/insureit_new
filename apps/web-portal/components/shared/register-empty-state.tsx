import type { ReactNode } from "react";

/** One consistent, accessible empty result layout for all Web Portal registers.
 * The illustration is decorative; each page supplies accurate context and optional actions.
 */
export const EMPTY_STATE_ARTWORK = "/assets/3D%20Blue%20Clipboard%20Inspection%20Icon.png";

const REGISTER_ARTWORK = {
  policies: "/assets/Glossy%20Insurance%20Shield%20and%20Protection%20Icons%20%281%29.png",
  vehicles: "/assets/Glossy%20Blue%20Vehicle%20Badge%20Icon.png",
  claims: "/assets/Glossy%203D%20Insurance%20Claims%20Centre.png",
} as const;

export function RegisterEmptyState({
  kind,
  title = "No Result Found",
  description,
  action,
  className = "",
  compact = false,
  prominent = false,
}: {
  kind?: keyof typeof REGISTER_ARTWORK;
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
  prominent?: boolean;
}) {
  return (
    <div role="status" className={`flex w-full min-w-0 flex-col items-center justify-center px-4 text-center ${prominent ? "gap-4 py-6" : compact ? "gap-2 py-6" : "gap-3 py-10 sm:py-12"} ${className}`}>
      <img
        src={kind ? REGISTER_ARTWORK[kind] : EMPTY_STATE_ARTWORK}
        alt=""
        aria-hidden="true"
        width={237}
        height={200}
        className={`h-auto max-w-full object-contain ${prominent ? "w-[180px] sm:w-[210px]" : compact ? "w-[132px] sm:w-[150px]" : "w-[176px] sm:w-[216px]"}`}
      />
      <h3 className={`font-bold leading-tight text-[#172C50] ${prominent ? "mt-1 text-[18px] sm:text-[20px]" : "text-[16px] sm:text-[18px]"}`}>{title}</h3>
      {description ? <p className={`max-w-[480px] leading-5 text-[#71819A] ${prominent ? "-mt-2 text-[12px] sm:text-[13px]" : "text-[11px] sm:text-[12px]"}`}>{description}</p> : null}
      {action ? <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{action}</div> : null}
    </div>
  );
}
