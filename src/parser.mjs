export const TOKENS = Object.freeze([
  '@', '+', '-', '~', '?', '!', '->', '=>', ':=', '=', '∵', '∴',
  'Y', 'N', 'T', 'F', 'Δ', '|', 'ex', 'risk', 'lim', 'ref',
])
export const STATUSES = Object.freeze(['DONE', 'PARTIAL', 'BLOCKED', 'FAILED', 'CANCELLED'])

const tokens = new Set(TOKENS)
const statuses = new Set(STATUSES)
const nodePattern = /^( *)(\S+) {2}(\S.*)$/u
const controlCharacters = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u

function node(line, index) {
  const match = nodePattern.exec(line)
  if (!match || match[1].length % 2 !== 0 || !tokens.has(match[2])) return
  const [, indentation, token, content] = match
  return { line: index, depth: indentation.length / 2, offset: indentation.length, token, content }
}

function collectNodes(lines, start, depthBefore, allowBlank) {
  const nodes = []
  let previousDepth = depthBefore
  let afterBlank = false
  for (let index = start; index < lines.length; index += 1) {
    if (allowBlank && lines[index] === '') {
      afterBlank = true
      continue
    }
    const current = node(lines[index], index)
    if (!current) return { ok: false, line: index + 1, reason: 'Invalid node' }
    const maxDepth = afterBlank ? previousDepth : previousDepth + 1
    if (current.depth > maxDepth || current.depth <= depthBefore) {
      return { ok: false, line: index + 1, reason: 'Invalid indentation' }
    }
    nodes.push(current)
    previousDepth = current.depth
    afterBlank = false
  }
  return { ok: true, nodes }
}

/** Validate the body of a fence. Offsets refer to its original lines. */
export function parseHacop(source) {
  const lines = source.split(/\r?\n/u)
  if (lines.at(-1) === '') lines.pop()

  const controlLine = lines.findIndex((line) => controlCharacters.test(line))
  if (controlLine !== -1) return { ok: false, line: controlLine + 1, reason: 'Control character' }
  if (lines.length === 0 || !lines[0] || lines.at(-1) === '') {
    return { ok: false, line: 1, reason: 'Empty body or outer blank line' }
  }
  if (lines.length === 1 && (lines[0] === 'Y' || lines[0] === 'N')) {
    return { ok: true, kind: 'answer', nodes: [{ line: 0, offset: 0, token: lines[0] }] }
  }
  if (statuses.has(lines[1])) {
    const title = lines[0].startsWith('[')
      ? /^\[[^\s\[\]]+\] \S.*$/u
      : /^(?!`|~~~)\S.*$/u
    if (!title.test(lines[0]) || node(lines[0], 0) || statuses.has(lines[0])) {
      return { ok: false, line: 1, reason: 'Invalid task header' }
    }
    const report = [
      { line: 1, offset: 0, token: lines[1] },
      { line: 2, offset: 0, token: 'Δ' },
    ]
    if (lines[2] === 'Δ  none' && lines.length === 3) {
      return { ok: true, kind: 'report', nodes: report }
    }
    if (lines[2] !== 'Δ' || lines.length < 4) {
      return { ok: false, line: 3, reason: 'Invalid completion delta' }
    }
    const delta = collectNodes(lines, 3, 0, false)
    if (!delta.ok) return delta
    return { ok: true, kind: 'report', nodes: report.concat(delta.nodes) }
  }
  const tree = collectNodes(lines, 0, -1, true)
  if (!tree.ok) return tree
  return { ok: true, kind: 'tree', nodes: tree.nodes }
}
