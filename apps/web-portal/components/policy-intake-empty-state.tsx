/** Decorative illustration and concise messaging for zero matching Policy Intake rows.
 * Presentation only: no buttons, filter mutations, network reads or workflow actions.
 */
export function PolicyIntakeEmptyState() {
  return (
    <div role="status" className="flex w-full min-w-0 flex-col items-center justify-center px-5 py-10 text-center sm:px-8 sm:py-12">
      <svg aria-hidden="true" focusable="false" width="216" height="174" viewBox="0 0 216 174" fill="none" className="mb-4 h-auto w-[176px] max-w-full sm:w-[216px]">
        <ellipse cx="110" cy="157" rx="82" ry="6" fill="#EEF2F8" />
        <ellipse cx="50" cy="107" rx="33" ry="30" fill="#F1F5FB" />
        <ellipse cx="176" cy="107" rx="27" ry="31" fill="#F1F5FB" />
        <path d="M22 62v14m-7-7h14M191 29v14m-7-7h14M25 139l3-7 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" stroke="#A6B4C9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="61" y="24" width="100" height="126" rx="14" fill="white" stroke="#93A4BB" strokeWidth="2.2" />
        <rect x="88" y="18" width="47" height="15" rx="7.5" fill="#8795A8" />
        <rect x="98" y="21" width="27" height="4" rx="2" fill="#F5F7FB" />
        <path d="M111 47l15 6v11c0 12-8 21-15 24-8-4-15-12-15-24V53l15-6Z" fill="#F0F5FB" stroke="#93A4BB" strokeWidth="2" strokeLinejoin="round" />
        <path d="m104 65 5 5 10-12" stroke="#7389A7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="78" y="99" width="12" height="12" rx="2" stroke="#92A4BC" strokeWidth="2" />
        <path d="m81 104 3 3 7-8" stroke="#7389A7" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M98 102h35M98 109h25" stroke="#BCC8D8" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="78" y="119" width="12" height="12" rx="2" stroke="#92A4BC" strokeWidth="2" />
        <path d="m81 124 3 3 7-8" stroke="#7389A7" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M98 122h35M98 129h25" stroke="#BCC8D8" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="158" cy="118" r="24" fill="#fff" stroke="#8899B1" strokeWidth="5" />
        <path d="m175 135 23 23" stroke="#8899B1" strokeWidth="7" strokeLinecap="round" />
      </svg>
      <h3 className="text-[17px] font-bold text-[#172C50] sm:text-[19px]">No policy intakes found</h3>
      <p className="mt-2 max-w-[480px] text-[11px] leading-5 text-[#71819A] sm:text-[12px]">
        There are no records for the selected filters. Try changing the search, lead source, detail status, date range, or status view.
      </p>
    </div>
  );
}
