import assert from 'node:assert/strict'
import test from 'node:test'
import { injectInstructions, sessionSettings } from '../src/session.mjs'

test('opt-in injection is per-session, idempotent and stops when disabled', async () => {
  const values = new Map()
  const storage = {
    get: (key) => values.get(key),
    set: (key, value) => values.set(key, value),
  }
  const settings = sessionSettings(storage, false)
  const rules = 'hacop canonical instructions'
  const native = { type: 'text', text: 'native system prompt' }
  const first = { sessionID: 'ses_one', system: [native] }
  const other = { sessionID: 'ses_two', system: [native] }
  const inject = injectInstructions(settings, rules)
  await inject(first)
  assert.deepEqual(first.system, [native])

  assert.deepEqual(await settings.set(first.sessionID, true), { enabled: true })
  const reloaded = sessionSettings(storage, false)
  await injectInstructions(reloaded, rules)(first)
  await inject(first)
  await inject(other)
  assert.deepEqual(first.system, [native, { type: 'text', text: rules }])
  assert.deepEqual(other.system, [native])

  const old = first.system.slice()
  assert.deepEqual(await reloaded.set(first.sessionID, false), { enabled: false })
  const next = { ...first, system: [native] }
  await inject(next)
  assert.deepEqual(next.system, [native])
  assert.deepEqual(first.system, old)
})

test('concurrent toggles are serialized within the server instance', async () => {
  const values = new Map()
  const settings = sessionSettings({
    get: async (key) => values.get(key),
    set: async (key, value) => values.set(key, value),
  })
  const id = 'ses_one'
  assert.deepEqual(await Promise.all([settings.set(id), settings.set(id)]), [{ enabled: false }, { enabled: true }])
  assert.equal(await settings.enabled(id), true)
})

test('the shipped default is ON and only applies without a saved choice', async () => {
  const values = new Map()
  const storage = {
    get: (key) => values.get(key),
    set: (key, value) => values.set(key, value),
  }
  const defaults = sessionSettings(storage)
  const overridden = { sessionID: 'ses_override', system: [] }
  const untouched = { sessionID: 'ses_untouched', system: [] }
  const rules = 'hacop canonical instructions'

  assert.equal(await defaults.enabled(overridden.sessionID), true)
  assert.deepEqual(await defaults.set(overridden.sessionID), { enabled: false })
  const reloaded = sessionSettings(storage)
  await injectInstructions(reloaded, rules)(overridden)
  await injectInstructions(reloaded, rules)(untouched)
  assert.deepEqual(overridden.system, [])
  assert.deepEqual(untouched.system, [{ type: 'text', text: rules }])

  assert.deepEqual(await reloaded.set(overridden.sessionID, true), { enabled: true })
  const optsOut = sessionSettings(storage, false)
  assert.equal(await optsOut.enabled(overridden.sessionID), true)
  assert.equal(await optsOut.enabled(untouched.sessionID), false)
})
