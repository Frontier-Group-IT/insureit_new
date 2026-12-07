# Customer loading performance — phase 1

Concurrent account-context reads are coalesced by exact authenticated session token, with completion/error eviction and session recheck. Operational context selection uses one authorized snapshot instead of two RPC calls. Home overlaps independent KYC storage, onboarding and account resolution; generation guards suppress obsolete loads. Timing diagnostics report elapsed milliseconds by stage without customer identifiers. No durable cache, schema, permission, financial calculation or native changes. CI and device measurements pending. Later phases: measured progressive rendering, bounded scoped data reuse, image caching and pagination.

## Phase 2
Render verified fleet, coverage, claims counts and action counts immediately after the primary register batch, before awaiting independent financial rows. Financial amounts show Loading… / Unavailable, never a fabricated zero while pending or failed. Primary query failures fail closed with retry rather than false counts. Group dashboard unchanged. Refresh temporarily uses the existing skeleton after account resolution to prevent cleared data being shown. Added primary-visible timing. Native measurements and later caching/pagination/image phases remain pending.

## Phase 3
Bounded in-memory register snapshots for My Vehicles and My Policies, 15-second expiry, six entries maximum. Cache read requires freshly resolved operational contexts plus matching exact session; scope changes and auth events invalidate snapshots. On cache hit show previously loaded count with refresh indication; do not enable cached record actions until live query completes. Every focus revalidates and failures clear cache and offer retry. No persistent storage, no permission cache, no write-path changes. Full stale-while-revalidate row rendering intentionally deferred until action isolation is verified. Native QA pending.

## Phase 4
Narrow typed database projections for Home, My Vehicles and My Policies. Retain fields used by artwork, vehicle search, compliance, policy status and claim metrics. Remove unused claims query from My Vehicles (five register requests become four). No RLS, query scope, ordering, policy logic or schema changes. Pagination and query-plan/index analysis deferred pending real workload measurements; no arbitrary row caps added. CI and device timing pending.
