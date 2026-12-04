# Policy Register category artwork

The **12 user-approved, background-free category PNGs** have been combined into a transparent 4-column by 3-row **44px-per-icon display atlas**, embedded at `components/policy-category-image.tsx`.

Atlas cell order (left-to-right, top-to-bottom):

1. Life
2. Health
3. Personal Accident
4. Fire & Property
5. Employee Compensation
6. Burglary
7. Travel
8. Marine
9. Engineering
10. Liability
11. Package Policy
12. Other

This is a *table-sized palette-optimized derivative* of the approved original PNG ZIP, not a replacement for the original high-resolution assets. It avoids 12 separate image requests and keeps transparent pixels in light and dark modes. The full-resolution PNG ZIP remains the source for any future larger use.

The category mapping is in `lib/policy-category-artwork.ts`. Only explicit Life/Health/Non-Motor classifications receive category art. Motor keeps `OperationsVehicleArtwork`, and ambiguous external-policy records retain their existing vehicle/missing-vehicle display.
