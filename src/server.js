import { Plugin } from '@opencode/plugin'
import { State } from './rpc.js'
import { readInstructions } from './instructions.mjs'
import { injectInstructions, sessionSettings } from './session.mjs'

const instructions = readInstructions().replaceAll('`plaintext` fenced code block', '`hacop` fenced code block')
  .replaceAll('```plaintext\n', '```hacop\n')

export default Plugin.define({
  id: 'hacop',
  async setup(context) {
    const settings = sessionSettings(
      context.storage, context.options.defaultEnabled, context.options.defaultTelegraphic,
      async (sessionID) => !(await context.session.get({ sessionID })).parentID,
    )
    const registration = await context.rpc.register(State, {
      status: async ({ sessionID }) => ({ enabled: await settings.enabled(sessionID) }),
      language: async ({ sessionID, language }) => {
        if (language === 'status') return { telegraphic: await settings.telegraphic(sessionID) }
        const result = await settings.setTelegraphic(sessionID, language === 'toggle' ? undefined : language === 'telegraphic')
        await registration.events.emit('languageChanged', { sessionID })
        return result
      },
      set: async ({ sessionID, enabled }) => {
        const result = await settings.set(sessionID, enabled)
        await registration.events.emit('changed', { sessionID, enabled: result.enabled })
        return result
      },
    })
    await context.session.hook('context', injectInstructions(settings, instructions))
  },
})
