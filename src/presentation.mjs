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
  '∴': { bold: true, background: 'decision' },
  ex: { role: 'supporting', italic: true },
  risk: { role: 'concern', background: 'risk' },
  lim: { role: 'limitation' },
  ref: { role: 'supporting' },
}

/** Apply presentation roles without changing the fence body or its whitespace. */
export function presentation(source, { closed = true } = {}) {
  const parsed = closed && parseHacop(source)
  if (!parsed || !parsed.ok) return [{ text: source }]
  const lines = source.split(/(?<=\n)/u)
  const markers = new Map(parsed.nodes.map((node) => [node.line, node]))
  return lines.flatMap((line, index) => {
    const marker = markers.get(index)
    if (!marker) {
      return [{ text: line, ...(parsed.kind === 'report' && index === 0 ? { bold: true } : {}) }]
    }

    const { offset, token } = marker
    const style = contentStyles[token]
    const markerEnd = offset + token.length
    const contentStart = style?.background ? markerEnd + 2 : markerEnd
    return [
      { text: line.slice(0, offset) },
      { text: token, role: roles[token], bold: boldMarkers.has(token) },
      { text: line.slice(markerEnd, contentStart) },
      { text: line.slice(contentStart), ...style },
    ].filter((span) => span.text.length > 0)
  })
}
