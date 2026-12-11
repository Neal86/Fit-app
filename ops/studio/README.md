# Okimonkey Studio Admin

Independent Node 22+ / SQLite operations console. No npm dependencies and no connection to application databases. Existing OkiFit deployment remains unchanged. Deploy a separate Coolify application from the `studio-admin` branch using `/docker-compose.studio.yml`.

- Set APP_ORIGIN to the HTTPS dashboard origin.
- Set ADMIN_EMAIL to the owner address.
- Generate BOOTSTRAP_TOKEN with at least 32 random characters; deliver the URL `https://<origin>/#setup=<token>` privately to the owner. The owner sets a password of at least 12 characters. The token is removed from browser history on page load and becomes unusable after initialization. Remove BOOTSTRAP_TOKEN after setup.
- Set CONNECTORS_JSON to an object keyed by catalog app ID: `{"okifit":{"token":"<unique read-only token>"}}`. Additional integrations can be set with CONNECTORS_EXTRA_JSON without replacing existing CONNECTORS_JSON entries. Tokens stay server-side. Only fixed origins in catalog.mjs are queried; redirects with credentials are refused.
- Persistent volume studio-data contains password hashes, expiring sessions, audit events and latest aggregate snapshots. Back up the volume off-server and test restoration. It contains no individual users' health or chat records.
- Docker limit: 384 MB RAM, 0.5 CPU; Node old-space 192 MB. These are caps, not measured usage guarantees. Test under expected load.
- No public registration, third-party assets, or analytics. Cookies are HttpOnly, Secure on HTTPS, SameSite Strict. All mutations require same-origin plus a custom request header. Password changes revoke all prior sessions.

## Integrations

Each application implements its own authenticated GET metrics endpoint, returning aggregate values only. `users` must be a nonnegative integer; `active30d` and `pro` may be null if unavailable. `pro` counts current premium entitlements, not necessarily paid recurring subscriptions. Optional `money.currencies` keeps currencies separate with gross/refunds in minor units and invoice count. Include notes describing time windows, missing history, estimates and refund semantics. Unknown values are never fabricated as zero.

The console shows connection failures and prior snapshot time; stale snapshots are excluded from current totals. Cross-App users are not deduplicated. Normal refresh is cached for 60 seconds, maximum three concurrent app collectors. Per-source timeouts and response-size limits keep failures bounded.

Dedicated management links preserve each application's existing authorization and audit workflow. This first console does not directly issue refunds or modify users across apps.

## Verification

`node --test ops/studio/test.mjs` verifies initial ownership, CSRF defenses, session/password rotation, secret isolation, missing-data semantics and oversized-response rejection. Test mobile/desktop login and overview in a real browser before publishing.
