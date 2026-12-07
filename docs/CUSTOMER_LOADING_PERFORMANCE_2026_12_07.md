# Customer loading performance — phase 1

Concurrent account-context reads are coalesced by exact authenticated session token, with completion/error eviction and session recheck. Operational context selection uses one authorized snapshot instead of two RPC calls. Home overlaps independent KYC storage, onboarding and account resolution; generation guards suppress obsolete loads. Timing diagnostics report elapsed milliseconds by stage without customer identifiers. No durable cache, schema, permission, financial calculation or native changes. CI and device measurements pending. Later phases: measured progressive rendering, bounded scoped data reuse, image caching and pagination.

## Phase 2
Render verified fleet, coverage, claims counts and action counts immediately after the primary register batch, before awaiting independent financial rows. Financial amounts show Loading… / Unavailable, never a fabricated zero while pending or failed. Primary query failures fail closed with retry rather than false counts. Group dashboard unchanged. Refresh temporarily uses the existing skeleton after account resolution to prevent cleared data being shown. Added primary-visible timing. Native measurements and later caching/pagination/image phases remain pending.

## Phase 3
Bounded in-memory register snapshots for My Vehicles and My Policies, 15-second expiry, six entries maximum. Cache read requires freshly resolved operational contexts plus matching exact session; scope changes and auth events invalidate snapshots. On cache hit show previously loaded count with refresh indication; do not enable cached record actions until live query completes. Every focus revalidates and failures clear cache and offer retry. No persistent storage, no permission cache, no write-path changes. Full stale-while-revalidate row rendering intentionally deferred until action isolation is verified. Native QA pending.

## Phase 4
Narrow typed database projections for Home, My Vehicles and My Policies. Retain fields used by artwork, vehicle search, compliance, policy status and claim metrics. Remove unused claims query from My Vehicles (five register requests become four). No RLS, query scope, ordering, policy logic or schema changes. Pagination and query-plan/index analysis deferred pending real workload measurements; no arbitrary row caps added. CI and device timing pending.

## Phase 5
Shared bounded server-memory cache of immutable Vehicle Image Master bytes, keyed by active resolved storage path and fit mode, 120s TTL, 64 entries/24 MiB, at most 16 tracked in-flight loads. Authorization, vehicle ownership, active master matching and ambiguous-match failure remain live on every request. No customer records, access decisions, tokens or storage URLs cached. Failed downloads are not cached. Native/HTTP no-store behavior retained; this phase saves repeat storage downloads and Sharp processing on warm server instances, not the mobile HTTP request itself. Cross-instance and device timings pending.

## Phase 6
Vehicle and Policy register artwork starts remote loading only within the measured ScrollView viewport plus 200 logical pixels; outside rows show bundled category art and unmount remote requests. Existing Home carousel and full detail hero remain unchanged. Thumb endpoint uses separate 384px maximum WebP cache variant, no upscale, keeps original if smaller or encoding fails. Existing access checks remain live. Register text/cards still render normally; this is artwork lazy loading, not full list virtualization. Native scroll/layout QA and measured performance pending.

## Phase 7 — release verification
Retry account resolution once after same-user token renewal; reject changed identity. Device acceptance: five cold/warm runs per platform on Wi-Fi and cellular; compare median and slowest dashboard/register timings, scrolling, artwork, claim amounts and account switching against baseline. Test offline/reconnect and logout. Verify backend and exact OTA identity before device smoke tests. No physical device results available yet.
