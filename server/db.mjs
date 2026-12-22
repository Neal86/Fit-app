import { nativeSchema } from './native-billing.mjs'
import { DatabaseSync } from 'node:sqlite'

/** Open the database and apply idempotent schema migrations. */
export function openDatabase(path) {
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      pass_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    -- One durable Checkout attempt per account, until the signed subscription
    -- event resolves it or Stripe confirms the session expired.
    CREATE TABLE IF NOT EXISTS stripe_checkout_attempts (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      attempt_id TEXT NOT NULL UNIQUE,
      plan TEXT NOT NULL,
      origin TEXT NOT NULL,
      request_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      session_id TEXT
    );
    -- Durable per-user critical section across app processes sharing this DB.
    -- Deliberately not a lease: an orphaned lock requires verified reconciliation.
    CREATE TABLE IF NOT EXISTS stripe_user_locks (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      lock_id TEXT NOT NULL UNIQUE,
      operation TEXT NOT NULL CHECK(operation IN ('checkout','webhook','delete')),
      acquired_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS stripe_subscription_events (
      event_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subscription_id TEXT NOT NULL,
      created INTEGER NOT NULL,
      terminal INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS stripe_event_order ON stripe_subscription_events(user_id, created);
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
    -- v4.0 whole-document sync (kept for one-time migration to records)
    CREATE TABLE IF NOT EXISTS states (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      data TEXT NOT NULL,
      version INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    -- v4.1 record-level sync
    CREATE TABLE IF NOT EXISTS records (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      coll TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT,
      rev INTEGER NOT NULL,
      deleted INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, coll, id)
    );
    CREATE INDEX IF NOT EXISTS records_rev ON records(user_id, rev);
    CREATE TABLE IF NOT EXISTS tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS client_errors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL,
      message TEXT NOT NULL,
      stack TEXT,
      url TEXT,
      ua TEXT,
      version TEXT
    );
    CREATE TABLE IF NOT EXISTS ai_usage (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      ts INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ai_usage_user ON ai_usage(user_id, ts);
    CREATE TABLE IF NOT EXISTS barcode_cache (
      code TEXT PRIMARY KEY,
      data TEXT,
      fetched_at INTEGER NOT NULL
    );
    -- Nutrition labels typed in by users for barcodes Open Food Facts does not know.
    CREATE TABLE IF NOT EXISTS barcode_contrib (
      code TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      data TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (code, user_id)
    );
    -- Family plan: emails the owner shares Pro with.
    CREATE TABLE IF NOT EXISTS family_members (
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (owner_id, email)
    );
    CREATE INDEX IF NOT EXISTS family_email ON family_members(email);
    CREATE TABLE IF NOT EXISTS ai_tokens (
      day TEXT NOT NULL,
      model TEXT NOT NULL,
      calls INTEGER NOT NULL,
      input INTEGER NOT NULL,
      output INTEGER NOT NULL,
      PRIMARY KEY (day, model)
    );
    CREATE TABLE IF NOT EXISTS daily_events (
      day TEXT NOT NULL,
      name TEXT NOT NULL,
      count INTEGER NOT NULL,
      PRIMARY KEY (day, name)
    );
  `)
  const userCols = new Set(db.prepare('PRAGMA table_info(users)').all().map((c) => c.name))
  const addCol = (name, ddl) => { if (!userCols.has(name)) db.exec(`ALTER TABLE users ADD COLUMN ${ddl}`) }
  // Accounts created before verification existed are treated as verified.
  addCol('verified', 'verified INTEGER NOT NULL DEFAULT 1')
  addCol('checkout_delete_lock', 'checkout_delete_lock INTEGER NOT NULL DEFAULT 0')
  addCol('last_seen', 'last_seen INTEGER')
  addCol('rev', 'rev INTEGER NOT NULL DEFAULT 0')
  addCol('settings', 'settings TEXT')
  addCol('settings_updated', 'settings_updated INTEGER NOT NULL DEFAULT 0')
  addCol('settings_rev', 'settings_rev INTEGER NOT NULL DEFAULT 0')
  // Subscriptions
  addCol('email_confirmed_at', 'email_confirmed_at INTEGER NOT NULL DEFAULT 0')
  addCol('suspended', 'suspended INTEGER NOT NULL DEFAULT 0')
  addCol('stripe_customer_id', 'stripe_customer_id TEXT')
  addCol('sub_id', 'sub_id TEXT')
  addCol('sub_status', 'sub_status TEXT')
  addCol('sub_plan', 'sub_plan TEXT')
  addCol('pro_until', 'pro_until INTEGER NOT NULL DEFAULT 0')
  addCol('cancel_at_period_end', 'cancel_at_period_end INTEGER NOT NULL DEFAULT 0')
  addCol('trial_used', 'trial_used INTEGER NOT NULL DEFAULT 0')
  db.exec('CREATE INDEX IF NOT EXISTS users_customer ON users(stripe_customer_id)')
  nativeSchema(db)
  return db
}

export function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const out = fn()
    db.exec('COMMIT')
    return out
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}
