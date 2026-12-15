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

## Human decision center / 人工待办与决策

Open the existing console's **人工待办与决策** navigation after administrator sign-in. A stable project/task/blocker triple is unique; a different payload for that same blocker returns 409 to prevent silently broadening the approval. Requests record a reason, impact, recommendation, optional fixed choices, HTTPS action/evidence links and a verified original GPT conversation URL. Only the signed-in administrator can approve/reject or confirm a personal operation. The result does not itself authorize or execute payment, deployment, advertising, store submission or external contact. Persistent audit events distinguish creation, owner decision and monitor-reported delivery. Previously decided records cannot be silently reopened or changed; a genuinely new blocker needs a new stable key.

Monitor integration (disabled unless a distinct STUDIO_MONITOR_TOKEN of at least 32 characters is configured privately on the server and its authorized monitor; do not use the admin password or connector tokens):
- POST /api/monitor/requests with Bearer token and JSON: project, task, blocker_key, kind (decision or operation), priority (P0/P1/P2), title, detail, impact, recommendation, options (array; empty for operations), action_url, evidence_url, conversation_url. Duplicate identical submission returns the existing request. Never substitute guesses for links. Never submit credentials, passwords, codes or payment information.
- GET /api/monitor/decisions: at most 50 decisions awaiting verified delivery. Read the originating task and supervision log before sending. If no verified original GPT conversation or unavailable sending channel, leave pending; do not invent/duplicate messages.
- POST /api/monitor/ack: id, conversation_url, evidence_url (same original GPT conversation, ideally a message-level link). The monitor must independently observe actual delivery and update/read back the Sheets task and log before acknowledging. Repeated identical acknowledgments are idempotent. This is a monitor-reported delivery record, not independently verified by the Admin server.
- Existing administrator cookie, CSRF and password rules remain in place; monitor token cannot approve or use administrator routes. There is no direct chat sender, scheduled poller or automatic Google Sheets access in this console. Connect the currently authorized monitor separately and validate end-to-end before declaring production acceptance.

Run node --test ops/studio/test.mjs ops/studio/decisions.test.mjs. Use an isolated data directory for QA. Never seed production with test/demo requests. Deploy only with authorized production change approval; preserve studio-data, existing connector settings and previous image for rollback.
