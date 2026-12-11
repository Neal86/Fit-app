# OkiFit 4.7.0 — Operations dashboard

Implemented: user search/pagination and suspend/restore, admin audit events, Stripe invoice/refund collection with deduplication, first-touch UTM registration attribution, referral-to-recorded-payment metrics, launch configuration checks, studio overview and opt-in read-only metrics adapter.

Security: administrator access requires mailbox ownership through password reset, old sessions are revoked; administrator suspension is blocked; disabled email never logs authentication links. Backup download errors are surfaced.

Validation: lint, 52 frontend tests, 23 server tests and production build; real-browser EN/ZH mobile admin flow with actual API, campaign attribution and suspension. Prior goal/share flows remain in the test suite.

External launch blockers: SMTP authentication and delivery; confirmed public legal operator/contact details; RevenueCat/store products, signing and store submissions, physical-device acceptance; actual paid transaction/refund acceptance and off-server backup restore. Configure invoice.paid and charge.refunded on Stripe to populate new finance metrics. Other apps currently have reachability only, not connected business data. Historical payments are not backfilled. No claim of full native launch readiness is made.
