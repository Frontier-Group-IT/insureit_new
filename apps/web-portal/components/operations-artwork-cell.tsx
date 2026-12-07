import type { ReactNode } from "react";

/** Reserve the same artwork track even when the record has no image. */
export function OperationsArtworkCell({ artwork, children, className = "" }: {
  artwork: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`grid w-full min-w-0 grid-cols-[64px_minmax(0,1fr)] items-center gap-2 text-left ${className}`}>
      <span className="flex h-11 w-16 shrink-0 items-center justify-center bg-transparent">{artwork}</span>
      <div className="min-w-0 text-left">{children}</div>
    </div>
  );
}
