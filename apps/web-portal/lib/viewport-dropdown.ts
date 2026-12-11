export type DropdownPosition = {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  upward: boolean;
};

// Keep the panel attached to the input even when filtering makes it shorter.
// Coordinates are relative to the layout viewport; visible bounds account for zoom and keyboards.
export function measureViewportDropdown(anchor: Element, maxPanelHeight = 300, minWidth = 0): DropdownPosition {
  const rect = anchor.getBoundingClientRect();
  const viewport = window.visualViewport;
  const topEdge = viewport?.offsetTop ?? 0;
  const leftEdge = viewport?.offsetLeft ?? 0;
  const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight);
  const rightEdge = leftEdge + (viewport?.width ?? window.innerWidth);
  const gap = 5;
  const margin = 8;
  const below = Math.max(0, bottomEdge - rect.bottom - gap - margin);
  const above = Math.max(0, rect.top - topEdge - gap - margin);
  const upward = below < maxPanelHeight && above > below;
  const width = Math.min(Math.max(rect.width, minWidth), Math.max(0, rightEdge - leftEdge - 2 * margin));
  return {
    ...(upward ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap }),
    left: Math.max(leftEdge + margin, Math.min(rect.left, rightEdge - width - margin)),
    width,
    maxHeight: Math.min(maxPanelHeight, upward ? above : below),
    upward,
  };
}

// Subscribe only while a menu is open. Never scroll the document programmatically.
export function observeDropdownViewport(reposition: () => void) {
  window.addEventListener("resize", reposition);
  window.addEventListener("scroll", reposition, true);
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", reposition);
  viewport?.addEventListener("scroll", reposition);
  return () => {
    window.removeEventListener("resize", reposition);
    window.removeEventListener("scroll", reposition, true);
    viewport?.removeEventListener("resize", reposition);
    viewport?.removeEventListener("scroll", reposition);
  };
}
