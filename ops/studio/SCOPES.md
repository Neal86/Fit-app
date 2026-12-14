# Studio read access and monitoring

Candidate only. No production change. Run npm test from ops/studio with Node 22.16+.
The owner keeps the existing cookie-based console. Each approved read-only integration can be given a separate random 32-byte hex bearer credential. Set STUDIO_READERS_SHA256_JSON to a JSON object mapping the approved app ID to the lowercase SHA-256 hex digest of that credential. Keep the raw credential outside source and distinct from upstream metrics secrets. Empty configuration disables all scoped readers. Duplicate or overlapping credentials disable scoped access. Rotate by replacing the digest and restarting the console.

GET /api/apps, /api/apps/:id and /api/alerts return only the requesting reader's app. A mismatched app selector is forbidden. Scoped tokens cannot read the audit log. Browser UI remains owner-only. No live scoped credentials were created.

While reading the dashboard, each app is collected at most once per minute. A changed issue set is recorded in SQLite per app with the most recent 100 transitions retained. Empty issue sets indicate full recovery. The latest 10 transitions are visible in the detail panel. No scheduled worker, email, messaging integration or push notification is enabled.

Optional aggregate ads input is ads: {source, windowDays:30, since, impressions, clicks}. Supported sources are AdMob, AdSense or direct. since is a Unix millisecond window start. Counts must be nonnegative integers. Unknown or missing input is unavailable. No ad earnings are inferred from clicks. Source labels document expected aggregates, not transaction-level proof.
