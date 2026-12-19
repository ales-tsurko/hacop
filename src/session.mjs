const enabledKey = (id) => `session/${id}`
const languageKey = (id) => `language/${id}`

export function sessionSettings(storage, defaultEnabled, defaultTelegraphic, canEnable = () => true) {
  const pending = new Map()

  async function read(key, fallback) {
    const saved = await storage.get(key)
    return typeof saved === 'boolean' ? saved : fallback !== false
  }

  async function allowed(sessionID) {
    try {
      return Boolean(await canEnable(sessionID))
    } catch {
      // OpenCode mounts a new session before the server persists it.
      return true
    }
  }

  async function write(key, value, fallback) {
    const update = (pending.get(key) ?? Promise.resolve()).catch(() => {}).then(async () => {
      const next = value ?? !await read(key, fallback)
      await storage.set(key, next)
      return next
    })
    pending.set(key, update)
    try {
      return await update
    } finally {
      if (pending.get(key) === update) pending.delete(key)
    }
  }

  return {
    async enabled(sessionID) {
      return await allowed(sessionID) && await read(enabledKey(sessionID), defaultEnabled)
    },
    telegraphic: (sessionID) => read(languageKey(sessionID), defaultTelegraphic),
    async set(sessionID, value) {
      return { enabled: await allowed(sessionID) && await write(enabledKey(sessionID), value, defaultEnabled) }
    },
    async setTelegraphic(sessionID, value) {
      return { telegraphic: await write(languageKey(sessionID), value, defaultTelegraphic) }
    },
  }
}

export function injectInstructions(settings, instructions) {
  const full = instructions.replace('Use telegraphic English by default.', 'Use complete sentences by default.')
  return async ({ sessionID, system }) => {
    if (!await settings.enabled(sessionID)) return
    const active = await settings.telegraphic(sessionID) ? instructions : full
    const existing = system.findIndex((part) =>
      part.type === 'text' && (part.text === instructions || part.text === full))
    if (existing >= 0) {
      if (system[existing].text !== active) system[existing] = { type: 'text', text: active }
    } else if (!system.some((part) => part.type === 'text' && part.text.includes(active))) {
      system.push({ type: 'text', text: active })
    }
  }
}
