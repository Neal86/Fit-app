# Studio integration record

Verified against production on 2026-12-10 (America/Los_Angeles). The console is https://admin.okimonkey.com. Administrator credentials are provided separately, never in this repository.

| Application | Collection URL | Scope |
| --- | --- | --- |
| OkiFit | https://okifit.okimonkey.com/api/studio/metrics | Accounts, activity, entitlements, signed Stripe events since collection began |
| OmiMonkey | https://omimonkey.com/api/studio/metrics | Nondeleted accounts, activity, effective Plus rights and purchase/refund cohort |
| ReelGuard | https://reel.okimonkey.com/api/studio/metrics | Game accounts including anonymous accounts and match activity; historic paid amounts unavailable |
| Mugtell | https://mugtell.com/platform/api/studio/metrics | Accounts, sessions, current subscriptions and real top-up orders only |
| FanLumio | https://fanlumio.com/api/studio/metrics | Accounts and feature activity; cross-channel billing not reconciled |
| Giftelvo | https://admin.giftelvo.com/studio/metrics | Customer records including guest checkout and recent-order captured/refunded amounts |
| Lucas | https://lucasmcp.com/api/studio/metrics | Accounts, login/operation activity and effective entitlements; no revenue inference |
| Loopora | https://getloopora.com/api/studio/metrics | Accounts and sessions; advertising expenditure is not revenue |
| Kiwi | https://kiwi.185.211.4.132.sslip.io | Availability only: user data is device-local, no backend account database |
| Okimonkey Studio | https://okimonkey.com | Availability only |
| EasyEC | https://easyec.app | Awaiting repository-mandated per-operation confirmation; no metrics configured |
| Oki Translate | https://oki-translate.185.211.4.132.sslip.io | Adapter implemented and backend race tests passed; image build/deployment confirmation pending |

## Verification result

All eight data integrations above were collected successfully through the authenticated production console. Their websites returned online. New metrics endpoints reject missing credentials with HTTP 401 and no-store caching. Kiwi and the studio website are availability-only; EasyEC and Oki Translate are not configured. The dashboard currently uses about 22 MiB of RAM (384 MiB limit). Seven console tests passed, plus adapter auth/aggregation tests and production builds.

## Pending Oki Translate deployment

Coolify Service UUID: xxzfxl3iy5lkfhif32xotyox. Source: /opt/devops-repos/oki-translate-release/source, base commit 839535411a8c16841aeec3f54cdcb23a84791c28. Added backend/community/studio_metrics.go and its test; server.go registers GET /api/studio/metrics. Changes are saved as a separate integration patch artifact and present in the VPS source tree. All Go backend race tests passed locally using Go 1.26.11.

The previewed build is `docker build -f backend/Dockerfile -t oki-translate-backend:20261211-studio .` from that source directory. Host-shell execution requires separate confirmation. After approval, build the image, add a dedicated STUDIO_METRICS_TOKEN to the existing service's backend environment, update only the backend image reference, and redeploy the existing service. Preserve its workspace-data volume, web image and provider keys. Add the new token under `oki-translate` in CONNECTORS_EXTRA_JSON while retaining all existing entries, then redeploy the console and verify authorized aggregate data plus unauthorized HTTP 401.

## Operations

Original OkiFit/ReelGuard connector secrets remain in CONNECTORS_JSON. New connectors use CONNECTORS_EXTRA_JSON. Each application has a distinct STUDIO_METRICS_TOKEN; no token is embedded in browser JavaScript. Fixed catalog collection URLs prevent user-controlled credential forwarding; redirects with credentials fail closed.

The console stores authentication and snapshots in its existing studio-data volume. Initialization is complete, password login and persisted data after redeployment were verified. Aggregates are cached for 60 seconds with at most three concurrent collectors. Unavailable metrics remain null. Currency totals remain separate and use ISO currency precision; source-specific revenue notes must be retained.

The ALI network's router DNS resolver still returned NXDOMAIN for admin.okimonkey.com during verification; Google public DNS correctly returned 185.211.4.132 and public HTTPS worked. No system-wide DNS settings were changed.
