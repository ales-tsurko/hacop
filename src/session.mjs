const keyFor = (id) => `session/${id}`

export function sessionSettings(storage, defaultEnabled) {
  const pending = new Map()
  async function enabled(sessionID) {
    const saved = await storage.get(keyFor(sessionID))
    return typeof saved === 'boolean' ? saved : defaultEnabled !== false
  }

  return {
    enabled,
    async set(sessionID, value) {
      const update = (pending.get(sessionID) ?? Promise.resolve()).catch(() => {}).then(async () => {
        const next = value ?? !await enabled(sessionID)
        await storage.set(keyFor(sessionID), next)
        return { enabled: next }
      })
      pending.set(sessionID, update)
      try {
        return await update
      } finally {
        if (pending.get(sessionID) === update) pending.delete(sessionID)
      }
    },
  }
}

export function injectInstructions(settings, instructions) {
  return async ({ sessionID, system }) => {
    if (!await settings.enabled(sessionID)) return
    if (!system.some((part) => part.type === 'text' && part.text.includes(instructions))) {
      system.push({ type: 'text', text: instructions })
    }
  }
}
