/** Decorative illustration and concise messaging for zero matching Policy Intake rows.
 * Presentation only: no buttons, filter mutations, network reads or workflow actions.
 */
export function PolicyIntakeEmptyState() {
  return (
    <div role="status" className="flex w-full min-w-0 flex-col items-center justify-center px-5 py-10 text-center sm:px-8 sm:py-12">
      <img
        src="/assets/3D%20Blue%20Clipboard%20Inspection%20Icon.png"
        alt=""
        aria-hidden="true"
        width={237}
        height={200}
        className="mb-4 h-auto w-[176px] max-w-full object-contain sm:w-[216px]"
      />
      <h3 className="text-[17px] font-bold text-[#172C50] sm:text-[19px]">No policy intakes found</h3>
      <p className="mt-2 max-w-[480px] text-[11px] leading-5 text-[#71819A] sm:text-[12px]">
        There are no records for the selected filters. Try changing the search, lead source, detail status, date range, or status view.
      </p>
    </div>
  );
}
