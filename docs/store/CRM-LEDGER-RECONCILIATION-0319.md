# FIT historical CRM comparison / 历史账本只读对账

Source: exact production main fb0876f operations.mjs: payment_receipts unique invoice; payment_refunds max cumulative charge amount; user_id SET NULL on deletion. Existing 30-day moneyReport is NOT equivalent to lifetime receiver totals. Candidate emits invoice only on first insert and refund increment only, not cumulative values.

Receiver: deployed image d85714c center/crm.mjs and core.mjs: mc_items(app,kind,id,data,ts); dedup by app + kind + hash(mode/event ID), not payment; CRM overview sums cents by mode/currency. Thus historical distinct event IDs for same invoice or cumulative refund messages are not deduplicated by payment. No automatic correction/replay. Confirm actual receiver retention/privacy policy and external processor terms independently.

Run only on authorized consistent source copy and complete receiver aggregate from one consistent snapshot. Verify environment/account/test-mode separately; source has no per-record mode. Do not combine test/live or compare 30-day totals with lifetime totals. Both backups/reports must cover the same history; source collection start from ops_meta is disclosed; gaps and pending delivery are review items, not proven loss. Do not inspect other apps, email, customer identifiers or event bodies. Use an approved read-only connection, one consistent read transaction, aggregate by payment/type/currency/mode. If export is limited or incomplete do not mark complete.

Receiver query (read-only PostgreSQL scoped FIT, substitute verified 'test' or 'live'):
```sql
SELECT data->>'mode' mode,data->>'type' type,upper(data->>'currency') currency,
       data->>'payment' payment,sum((data->>'cents')::bigint) cents,count(*) events
FROM mc_items
WHERE app='fit' AND kind='activity' AND data->>'mode'='live'
  AND data->>'type' IN ('order','refund')
GROUP BY 1,2,3,4 ORDER BY 1,2,3,4;
```
Use controlled JSON {app:"fit",mode:"live",complete:true,rows:[{mode,type,currency,payment,cents,events}]} with numeric integer cents/events; no PII. Compare: `node scripts/crm-reconcile-readonly.mjs <authorized-consistent-source-copy> <receiver.json> live`. Output uses hashed payment keys, amounts/counts only. Rows missing either side show null; differences do not authorize writes. Preserve raw aggregate only in restricted finance/ops location. If read-only source or receiver access unavailable return UNKNOWN/HOLD, never claim zero discrepancy.

Rehearse: `node --test server/crm-reconcile-0319.test.mjs` creates isolated SQLite receipt/refund history and synthetic grouped receiver data. Verifies duplicate order 2000 vs 1000 (+1000 cents), cumulative refund 1800 vs 700 (+1100), source-only and receiver-only unknown, delete detached receipts/refunds, strict test/live split, duplicate groups and read-only write rejection. This is synthetic, not production finance evidence.

## Deployed receiver retention delta (d85714c, code inspected)
- ingest checks environment, hashes mode/event ID, rejects same ID with changed data; same deterministic invoice ID normally does NOT produce two stored rows. A duplicate order group is a hypothesis to count, not proven historical duplication. Old FIT fb0876f emitted again on invoice replay and sent cumulative refund for each observed amount, even when ledger ignored duplicates. Distinct refund keys can overstate totals if previously delivered; receipt delivery/actual counts remain unknown.
- Receiver privacy.erase deletes all activity of the specified customer (no order/refund exemption); retention(activityDays) deletes all activity before a caller-selected cutoff >=30 days (no monetary exemption). In contrast app source SET NULL retains its receipts/refunds, and candidate retains order/refund outbox. Actual execution of erasure/retention, contractual retention and lawful financial-record policy must be confirmed. Do not perform either operation in reconciliation. This is a genuine source-level retention mismatch, not a claim of real rows deleted.
