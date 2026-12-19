import assert from 'node:assert/strict'
import test from 'node:test'
import { injectInstructions, sessionSettings } from '../src/session.mjs'
import { readInstructions } from '../src/instructions.mjs'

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

test('child sessions stay off even with a previously saved ON setting', async () => {
  const child = { sessionID: 'ses_child', system: [] }
  const primary = { sessionID: 'ses_primary', system: [] }
  const values = new Map([['session/ses_child', true]])
  const storage = { get: (key) => values.get(key), set: (key, value) => values.set(key, value) }
  const settings = sessionSettings(storage, true, true, async (id) => id !== child.sessionID)
  const inject = injectInstructions(settings, 'hacop canonical instructions')

  assert.equal(await settings.enabled(child.sessionID), false)
  assert.deepEqual(await settings.set(child.sessionID, true), { enabled: false })
  await inject(child)
  await inject(primary)
  assert.deepEqual(child.system, [])
  assert.deepEqual(primary.system, [{ type: 'text', text: 'hacop canonical instructions' }])
})

test('a session missing during optimistic creation still reports and toggles', async () => {
  const values = new Map()
  const storage = {
    get: (key) => values.get(key),
    set: (key, value) => values.set(key, value),
  }
  const settings = sessionSettings(storage, true, true, async () => {
    throw Object.assign(new Error('Session not found'), { _tag: 'SessionNotFoundError' })
  })
  const id = 'ses_new'
  assert.equal(await settings.enabled(id), true)
  assert.deepEqual(await settings.set(id, false), { enabled: false })
  assert.equal(await settings.enabled(id), false)
  const rules = 'hacop canonical instructions'
  const event = { sessionID: id, system: [] }
  await settings.set(id, true)
  await injectInstructions(settings, rules)(event)
  assert.deepEqual(event.system, [{ type: 'text', text: rules }])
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

test('language can change independently of activation and is saved per session', async () => {
  const values = new Map()
  const storage = {
    get: async (key) => values.get(key),
    set: async (key, value) => values.set(key, value),
  }
  const id = 'ses_one'
  const other = 'ses_two'
  const settings = sessionSettings(storage)
  assert.equal(await settings.telegraphic(id), true)
  assert.deepEqual(await settings.setTelegraphic(id), { telegraphic: false })
  assert.equal(await settings.enabled(id), true)
  assert.equal(await settings.telegraphic(other), true)

  await settings.set(id, false)
  const reloaded = sessionSettings(storage, undefined, true)
  assert.equal(await reloaded.telegraphic(id), false)
  assert.equal(await reloaded.enabled(id), false)
  assert.deepEqual(await reloaded.setTelegraphic(id, true), { telegraphic: true })
  assert.equal(await sessionSettings(storage, undefined, false).telegraphic(id), true)
  assert.equal(await sessionSettings(storage, undefined, false).telegraphic(other), false)
})

test('injection changes only the language default and remains idempotent', async () => {
  const values = new Map()
  const settings = sessionSettings({ get: (key) => values.get(key), set: (key, value) => values.set(key, value) })
  const id = 'ses_one'
  const source = readInstructions()
  const inject = injectInstructions(settings, source)
  const event = { sessionID: id, system: [{ type: 'text', text: 'Host instructions' }] }

  await inject(event)
  assert.equal(event.system[1].text, source)
  await settings.setTelegraphic(id, false)
  await inject(event)
  await inject(event)
  assert.equal(event.system.length, 2)
  assert.equal(event.system[1].text, source.replace('Use telegraphic English by default.', 'Use complete sentences by default.'))
  assert.match(event.system[1].text, /Use complete sentences by default\./u)
  assert.match(event.system[1].text, /Use noun phrases or complete sentences as requested, keeping the tree\./u)

  await settings.set(id, false)
  const next = { sessionID: id, system: [] }
  await inject(next)
  assert.deepEqual(next.system, [])
})
