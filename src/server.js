import { readFileSync } from 'node:fs'
import { Plugin } from '@opencode/plugin'
import { State } from './rpc.js'
import { injectInstructions, sessionSettings } from './session.mjs'

const canonical = readFileSync(new URL('../INSTRUCTIONS.md', import.meta.url), 'utf8')
const instructions = canonical.replaceAll('`plaintext` fenced code block', '`hacop` fenced code block')
  .replaceAll('```plaintext\n', '```hacop\n')

export default Plugin.define({
  id: 'hacop',
  async setup(context) {
    const settings = sessionSettings(context.storage, context.options.defaultEnabled)
    const registration = await context.rpc.register(State, {
      status: async ({ sessionID }) => ({ enabled: await settings.enabled(sessionID) }),
      set: async ({ sessionID, enabled }) => {
        const result = await settings.set(sessionID, enabled)
        await registration.events.emit('changed', { sessionID, enabled: result.enabled })
        return result
      },
    })
    await context.session.hook('context', injectInstructions(settings, instructions))
  },
})
