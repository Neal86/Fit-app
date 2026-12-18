import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDatabase } from './db.mjs'
import { push, pull } from './sync.mjs'

function setup() {
  const db = openDatabase(':memory:')
  for (const id of ['a', 'b']) db.prepare('INSERT INTO users (id,email,pass_hash,salt,created_at) VALUES (?,?,?,?,?)').run(id, `${id}@example.invalid`, 'hash', 'salt', 0)
  return db
}

const settings = (name, updatedAt) => ({ data: { profile: { name }, preferences: {}, workouts: [], planSource: 'generated' }, updatedAt })
const food = (id, kcal) => ({ coll: 'foodLog', id, data: { id, kcal } })

test('stale settings push is rejected without overwriting newer settings or dropping records', () => {
  const db = setup()
  try {
    const first = push(db, 'a', { baseRev: 0, settings: settings('new', 1000) })
    assert.equal(first.settingsApplied, true)
    assert.equal(first.settingsUpdatedAt, 1000)
    const stale = push(db, 'a', { baseRev: first.rev, settings: settings('old', 500), records: [food('f', 100)] })
    assert.equal(stale.settingsApplied, false)
    assert.equal(stale.settingsUpdatedAt, 1000)
    const full = pull(db, 'a', 0)
    assert.equal(full.settings.data.profile.name, 'new')
    assert.equal(full.settings.updatedAt, 1000)
    assert.deepEqual(full.records.map((r) => [r.id, r.data.kcal]), [['f', 100]])
  } finally { db.close() }
})

test('legacy clients without baseRev follow the same settings timestamp rule', () => {
  const db = setup()
  try {
    push(db, 'a', { settings: settings('new', 2000) })
    const stale = push(db, 'a', { settings: settings('old', 1000) })
    assert.equal(stale.settingsApplied, false)
    assert.equal(stale.settingsUpdatedAt, 2000)
    assert.equal(pull(db, 'a', 0).settings.data.profile.name, 'new')
  } finally { db.close() }
})

test('settings timestamps more than 10 minutes in the future are clamped to server time', () => {
  const db = setup()
  try {
    const before = Date.now()
    const future = before + 24 * 60 * 60 * 1000
    const applied = push(db, 'a', { baseRev: 0, settings: settings('future', future) })
    const after = Date.now()
    assert.equal(applied.settingsApplied, true)
    assert.ok(applied.settingsUpdatedAt >= before && applied.settingsUpdatedAt <= after)
    assert.equal(pull(db, 'a', 0).settings.updatedAt, applied.settingsUpdatedAt)

    const legacyBefore = Date.now()
    const legacy = push(db, 'b', { settings: settings('legacy-future', legacyBefore + 24 * 60 * 60 * 1000) })
    const legacyAfter = Date.now()
    assert.equal(legacy.settingsApplied, true)
    assert.ok(legacy.settingsUpdatedAt >= legacyBefore && legacy.settingsUpdatedAt <= legacyAfter)
  } finally { db.close() }
})

// Characterization of the legacy (no baseRev) protocol limitation: records carry no
// per-record update timestamp, so the server cannot distinguish a stale legacy write
// from a fresh one. This documents the current behavior; new clients use baseRev and
// receive 409 on the same conflicts.
test('characterization: legacy push without baseRev can overwrite a newer record and resurrect a tombstone', () => {
  const db = setup()
  try {
    push(db, 'a', { records: [food('f', 100)] })
    push(db, 'a', { records: [food('f', 200)] })
    push(db, 'a', { records: [food('f', 100)] })
    assert.equal(pull(db, 'a', 0).records[0].data.kcal, 100)

    const rev = pull(db, 'a', 0).rev
    push(db, 'a', { baseRev: rev, records: [{ coll: 'foodLog', id: 'f', data: null }] })
    assert.equal(pull(db, 'a', 0).records[0].data, null)
    push(db, 'a', { records: [food('f', 300)] })
    assert.equal(pull(db, 'a', 0).records[0].data.kcal, 300)
  } finally { db.close() }
})
