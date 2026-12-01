import { parseHacop } from './parser.mjs'

const roles = {
  '@': 'base', '+': 'positive', '-': 'negative', '~': 'warning',
  '?': 'cyan', '!': 'warning', '->': 'muted', '=>': 'cyan', ':=': 'blue',
  '=': 'base', '∵': 'muted', '∴': 'base', Y: 'positive', N: 'negative',
  T: 'positive', F: 'negative', 'Δ': 'magenta', '|': 'cyan', ex: 'muted',
  risk: 'negative', lim: 'warning', ref: 'blue',
  DONE: 'positive', PARTIAL: 'warning', BLOCKED: 'warning', FAILED: 'negative',
  CANCELLED: 'muted',
}
const boldMarkers = new Set(['@', '!', '=', '∴', 'risk', 'DONE', 'PARTIAL', 'BLOCKED', 'FAILED'])
const contentStyles = {
  '@': { bold: true },
  '+': { role: 'addition' },
  '-': { role: 'removal' },
  '~': { role: 'change' },
  '?': { role: 'question', italic: true },
  '!': { role: 'requirement', bold: true },
  '∵': { role: 'supporting' },
  '∴': { bold: true, background: 'outcome' },
  '=': { bold: true, background: 'outcome' },
  ex: { role: 'supporting', italic: true },
  risk: { role: 'concern', background: 'risk' },
  lim: { role: 'limitation' },
  ref: { role: 'supporting' },
}

/** Keep authored lines, with the content offset for each hangable row. */
export function presentationRows(source, { closed = true } = {}) {
  const parsed = closed && parseHacop(source, { legacyResult: true })
  if (!parsed || !parsed.ok) return { rows: [{ spans: [{ text: source }] }], valid: false }
  const lines = source.split(/(?<=\n)/u)
  const markers = new Map(parsed.nodes.map((node) => [node.line, node]))
  const continuations = new Map(parsed.continuations?.map((row) => [row.line, row]))
  const rows = lines.map((line, index) => {
    const continuation = continuations.get(index)
    if (continuation) {
      const { offset, token } = continuation
      return { prefixLength: offset, spans: [
        { text: line.slice(0, offset) },
        { text: line.slice(offset), ...contentStyles[token] },
      ] }
    }

    const marker = markers.get(index)
    if (!marker) {
      return { spans: [{ text: line, ...(parsed.kind === 'report' && index === 0 ? { bold: true } : {}) }] }
    }

    const { offset, token } = marker
    const style = contentStyles[token]
    const markerEnd = offset + token.length
    const contentStart = style?.background ? markerEnd + 2 : markerEnd
    return {
      prefixLength: marker.content === undefined ? 0 : markerEnd + 2,
      spans: [
        { text: line.slice(0, offset) },
        { text: token, role: roles[token], bold: boldMarkers.has(token) },
        { text: line.slice(markerEnd, contentStart) },
        { text: line.slice(contentStart), ...style },
      ].filter((span) => span.text.length > 0),
    }
  })
  return { rows, valid: true }
}

/** Apply presentation roles without changing the fence body or its whitespace. */
export function presentation(source, options) {
  return presentationRows(source, options).rows.flatMap(({ spans }) => spans)
}
