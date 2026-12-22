# HOLD — payment reconciliation / 支付人工对账操作单 (2026-12-21)
Production run requires a separate maintenance authorization; this document and the read-only tool do not authorize one. No automatic lock expiry, no new payment, no refund, no webhook replay, no provider writes in this round.

## 1. Identify and freeze
- Match environment (test/live), precise deployment SHA, immutable user ID, Stripe account/customer, and subscription/session/attempt IDs. Verify immutable old image + backup and SQLite integrity. Never open production with schema-changing app code during inspection.
- Pause all Checkout, webhook and deletion writers in the approved maintenance window; confirm *all* app processes sharing the file and any provider request that was in flight have stopped. If multiple deployments use different file systems, this single shared SQLite lock is not sufficient; maintain HOLD until a single authoritative shared DB or distributed lock is designed.
- On a consistent authorized copy, run `node scripts/payment-reconcile-readonly.mjs <db-file>`. It opens read-only, query_only, bounded 100 rows (pagination via approved read-only SQL if necessary); no email, secrets, request JSON or payload data. Keep output access-restricted.
- Cross-check provider's exact Checkout session, metadata attempt ID, client_reference_id, customer, mode, subscription and canonical state, webhook delivery IDs/timestamps and idempotency result. No "not found" on one search is proof of nonexistence. Query must be read-only. Store decision, reviewer, time, source and before row hash to restricted incident ticket, not user-facing logs.

## 2. Decision table
| Observed state | Action |
|---|---|
| Active lock / worker may still run | Stop. Never steal a lock on age. Do not clear/retry. |
| Attempt has no session ID; unknown result | Within 15m and no orphan lock, normal app same-plan/same-key exact retry only. After window, no fresh POST. Always require authoritative provider evidence; otherwise HOLD indefinitely. |
| Known exact open session | Do not clear; allow owner to finish or wait for confirmed expiry; any actual provider expire/cancel requires separate permission. |
| Exact expired session, no linked subscription/charge and no unresolved events | If workers proved stopped and provider identity matches, reviewer may authorize exact compare-and-set removal of lock and attempt in one sqlite transaction. |
| Completed or linked subscription | Bind/confirm canonical subscription; never clear an unpaid/incomplete/active/trialing/past_due/paused subscription. Cancellation only via authorized normal app flow after reconciliation. |
| Orphan delete lock with no attempt and exact confirmed terminal subscription (or verified no subscription/payment) | After stopped workers, support can authorize CAS release of the flag so the account owner can retry password-authorized deletion. Do not directly delete an account. |
| Mismatch/unknown/pending webhook, failed read, identity or deployment uncertain | Do not clear rows. Escalate. |

## 3. Rehearse then authorize each change
Synthetic fixture `node --test server/payment-reconcile-2219.test.mjs`: RO inspection, exact mismatch CAS gives zero, BEGIN IMMEDIATE + rollback restores rows, verified synthetic expired session exact CAS clears, terminal delete flag rollback then clear, unknown session retained, users unchanged, SQLite integrity and FK checks. Never invoke it against production; it constructs a new test DB.

For an approved real operation, run only in maintenance with a backup. Begin immediate, verify *exact* observed lock/user/attempt/session/operation, check affected row count exactly 1 for each expected row; if any field drifts or mismatch, ROLLBACK. First repeat the expected changes and ROLLBACK to validate. Only after independent review repeat same checks and COMMIT. Do not blindly truncate locks or delete attempts. The read-only helper intentionally has no write mode. For rollback after commit, keep writers paused and restore only exact original rows in a transaction if there are no new provider requests/deliveries; otherwise do not blindly restore the entire database (could resurrect deleted customers or undo billing). Reconcile provider/CRM separately. Resume only after a single healthy app build proves same SHA, state/ledger integrity, pending holds reviewed and independent approval.

## 4. CRM impact
Payment receipts and refund ledger retain payment IDs and detached user FK after delete; pending nonfinancial CRM events removed, financial order/refund and withdrawal retained. Never send/replay financial events during reconciliation. Receiver dedup by event ID is not equivalent to business payment ID reconciliation; cumulative refund values must not be summed if historical versions supplied cumulative totals. Compare source authoritative invoice amount and cumulative charge refund with receiver group by source/mode/currency/payment, duplicate order payment groups, event IDs, and receipt/withdraw retention. Missing source or receiver rows are unknown, not zero. Retention/processor policy approval is separate.
