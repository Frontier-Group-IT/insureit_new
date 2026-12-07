type AnchorRect = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

export function employeeManagePlacement(anchor: AnchorRect, viewportWidth: number, viewportHeight: number, contentHeight = 460) {
  const margin = 12;
  const gap = 8;
  const width = Math.max(0, Math.min(680, viewportWidth - margin * 2));
  const left = Math.max(margin, Math.min(anchor.right - width, viewportWidth - margin - width));
  const below = Math.max(0, viewportHeight - anchor.bottom - gap - margin);
  const above = Math.max(0, anchor.top - gap - margin);
  const opensAbove = below < contentHeight && above > below;
  const maxHeight = Math.min(viewportHeight - margin * 2, opensAbove ? above : below);
  // Use bottom anchoring above the trigger so content growth cannot overlap it.
  return opensAbove
    ? { left, width, bottom: viewportHeight - anchor.top + gap, maxHeight: Math.max(0, maxHeight) }
    : { left, width, top: anchor.bottom + gap, maxHeight: Math.max(0, maxHeight) };
}
