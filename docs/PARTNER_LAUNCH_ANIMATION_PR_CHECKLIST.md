# Partner launch animation — review checklist

Partner (`agent`) only. The Customer App and shared startup sequence remain unchanged.

## Bundled image assets

These are the exact JPEG blobs uploaded to `main` by the project owner and copied to this branch:
- `apps/mobile-app/assets/partner-intro/blue-suzuki-rear.jpeg` (from `ROAD.jpeg`)
- `apps/mobile-app/assets/partner-intro/road-aerial.jpeg` (from `ROED.jpeg`)

No additional assets need uploading.

## Release acceptance tests

- Partner cold launch shows the car centered while the road scrolls, then dashboard after roughly 2.3 seconds.
- Navigating among Partner tabs does not replay the animation.
- Customer login never shows Partner animation.
- Reduced-motion preference skips the animation.
- Existing login, account recovery, role permissions and data unchanged.
- Mobile CI, Android/iOS device QA and explicit approval are required before merge or OTA.

No database changes, merge or deployment authorized.
