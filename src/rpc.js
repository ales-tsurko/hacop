import { Rpc } from '@opencode/plugin/rpc'

const sessionID = /** @type {const} */ ({ type: 'string', minLength: 1, maxLength: 128 })
const enabled = /** @type {const} */ ({ type: 'boolean' })
const output = /** @type {const} */ ({
  type: 'object', properties: { enabled }, required: ['enabled'], additionalProperties: false,
})

export const State = Rpc.define(/** @type {const} */ ({
  id: 'hacop',
  methods: {
    status: {
      input: { type: 'object', properties: { sessionID }, required: ['sessionID'], additionalProperties: false },
      output,
    },
    set: {
      input: {
        type: 'object', properties: { sessionID, enabled }, required: ['sessionID'],
        additionalProperties: false,
      },
      output,
    },
  },
  events: {
    changed: {
      schema: { type: 'object', properties: { sessionID, enabled }, required: ['sessionID', 'enabled'],
      additionalProperties: false },
    },
  },
}))
