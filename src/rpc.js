import { Rpc } from '@opencode/plugin/rpc'

const sessionID = /** @type {const} */ ({ type: 'string', minLength: 1, maxLength: 128 })
const enabled = /** @type {const} */ ({ type: 'boolean' })
const output = /** @type {const} */ ({
  type: 'object', properties: { enabled }, required: ['enabled'], additionalProperties: false,
})

const telegraphic = /** @type {const} */ ({ type: 'boolean' })
const language = /** @type {const} */ ({
  type: 'string', enum: ['status', 'toggle', 'full', 'telegraphic'],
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
    language: {
      input: {
        type: 'object', properties: { sessionID, language }, required: ['sessionID', 'language'],
        additionalProperties: false,
      },
      output: {
        type: 'object', properties: { telegraphic }, required: ['telegraphic'],
        additionalProperties: false,
      },
    },
  },
  events: {
    languageChanged: {
      schema: { type: 'object', properties: { sessionID }, required: ['sessionID'], additionalProperties: false },
    },
    changed: {
      schema: { type: 'object', properties: { sessionID, enabled }, required: ['sessionID', 'enabled'],
      additionalProperties: false },
    },
  },
}))
