# Partner launch animation (draft PR)

This change is limited to the Partner (`agent`) dashboard startup. The existing shared Customer App splash, authentication and server-side workflows remain unchanged.

## Required image assets — NOT YET COMMITTED

The accompanying supplied ZIP contains the original approved imagery:
- `apps/mobile-app/assets/partner-intro/blue-suzuki-rear.png`
- `apps/mobile-app/assets/partner-intro/road-aerial.jpg`

The GitHub connector used for this PR cannot transfer local binary assets. **This draft is intentionally blocked until both exact images from the supplied implementation ZIP are committed to this branch. The current code must not merge or deploy without them.**

## Acceptance tests

- Cold launch as Partner: image assets render, road scrolls, car remains centred, Partner dashboard appears after about 2.3 seconds.
- Navigation between Partner tabs does not replay animation.
- Background/resume does not replay; new JS process does.
- Customer login never shows Partner animation.
- Reduced-motion preference skips animation.
- Existing login, auth recovery, role restrictions and business data remain unaffected.
- Android and iOS physical-device review, Mobile CI and user approval required.

No merge, database migration or OTA release is authorized by this change.
