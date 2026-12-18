# Data retention

This document describes what the server code does today. It is not a legal
compliance statement and does not promise any particular regulatory outcome.

All retention cleanup is **off by default**. Each cleanup runs only when its
environment variable is set to a positive number of days.

## Environment variables

| Variable | Default | Effect when enabled |
| --- | --- | --- |
| `BACKUP_KEEP` | `14` | Existing behavior: keep the newest N daily snapshots in `DATA_DIR/backups`. |
| `BACKUP_MAX_AGE_DAYS` | empty (off) | Delete snapshot files older than N days by file modification time. The newest snapshot is never deleted, even if it is older than N days. |
| `RETENTION_LEDGER_ANONYMIZE_DAYS` | empty (off) | For payment ledger rows of deleted accounts, clear personal identifiers once N days have passed since account deletion. |

An empty value or `0` disables that cleanup. Invalid negative or non-numeric
values are ignored (treated as disabled) and logged to stderr. The values are
read from `process.env`; `BACKUP_KEEP` is documented as default 14.

The active configuration (not data) is returned by the existing admin
configuration check `GET /api/admin/launch` under `retention` and in the
`Data retention` check entry:

```json
{
  "backupKeep": 14,
  "backupMaxAgeDays": null,
  "ledgerAnonymizeDays": null,
  "enabled": false
}
```

## Schedule and logging

The server runs retention cleanup on startup and once every 24 hours. It writes
one log line with counts only, for example:

```
[retention] cleanup: backupsRemoved=2 ledgerRowsAnonymized=1
```

No email addresses, names, customer identifiers or row contents are logged.
The existing backup writer also keeps the newest `BACKUP_KEEP` snapshots and
uses the same age policy when `BACKUP_MAX_AGE_DAYS` is set.

## Backups

- Directory: `DATA_DIR/backups`.
- Files matched: `fitflow-YYYY-MM-DD.db` (the daily `VACUUM INTO` snapshots).
- `BACKUP_KEEP` (default 14): files beyond the newest N are removed.
- `BACKUP_MAX_AGE_DAYS`: if set, files whose modification time is older than
  N days are removed, except the newest snapshot by filename, which is always
  kept.
- Older snapshots still contain the data as it was when the snapshot was
  written; a deleted account only disappears from a snapshot when that snapshot
  ages out or is deleted.

## Payment ledger anonymization

Actual schema in `server/operations.mjs`:

- `payment_receipts(invoice_id PRIMARY KEY, user_id, customer_id, amount, currency, paid_at, deleted_at)`
- `payment_refunds(charge_id PRIMARY KEY, user_id, customer_id, amount, currency, updated_at, deleted_at)`

`user_id` is a foreign key to `users(id)` with `ON DELETE SET NULL`.

### Columns treated as personal identifiers

- `user_id` — account link. It is set to `NULL` immediately when the account is
  deleted by the foreign key, and anonymization also clears any remaining
  `user_id` that points at a user which no longer exists.
- `customer_id` — Stripe customer reference. It is cleared (set to an empty
  string) after `RETENTION_LEDGER_ANONYMIZE_DAYS` from account deletion.

There are no email, name or free-text columns in these two tables.

### Columns retained for reconciliation

- `invoice_id` / `charge_id` — provider primary key for the payment event.
- `amount`, `currency`.
- `paid_at` / `updated_at` — payment/refund timestamps.
- `deleted_at` — timestamp recorded by account deletion; it exists only to
  measure the retention period and is retained afterwards.

### Eligibility and age

- Rows are considered to belong to a deleted account when `user_id` is `NULL`
  (the normal post-deletion state) or when `user_id` references a user that no
  longer exists (legacy/dangling rows).
- The age is measured from `deleted_at`, which `deleteAccountData` sets when an
  account is deleted. For legacy rows where `deleted_at` is `NULL`, the code
  falls back to `paid_at` (receipts) or `updated_at` (refunds).
- Only rows whose age is at least the configured number of days are changed.
  Rows for active accounts are never modified.

## Other account deletion behavior

`deleteAccountData` deletes live account data in one transaction and relies on
the schema foreign keys for cascade deletes. It also:

- deletes `family_members` rows keyed by the deleted email;
- clears `actor_id`, `target_id` and `detail` on related `admin_audit` rows
  while keeping the event type and timestamp;
- records `deleted_at` on the account's `payment_receipts` and
  `payment_refunds` rows before deleting the user.

## Operational notes

- Enabling a retention variable affects the next startup or daily cleanup.
- Backup deletion is irreversible; snapshots are the recovery path for the
  database, so `BACKUP_MAX_AGE_DAYS` should exceed the operational recovery
  window the operator needs.
- This code does not enforce a maximum retention period for active accounts or
  for backup snapshots unless the corresponding env vars are explicitly set.
