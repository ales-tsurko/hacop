export const TOKENS = Object.freeze([
  '@', '+', '-', '~', '?', '!', '->', ':=', '∵', '∴',
  'Y', 'N', 'T', 'F', 'Δ', '|', 'ex', 'risk', 'lim', 'ref',
])
export const STATUSES = Object.freeze(['DONE', 'PARTIAL', 'BLOCKED', 'FAILED', 'CANCELLED'])

const tokens = new Set(TOKENS)
const historicalTokens = new Set([...TOKENS, '=', '=>'])
const statuses = new Set(STATUSES)
const continuationPattern = /^( +)(\S.*)$/u
const nodePattern = /^( *)(\S+) {2}(\S.*)$/u
const controlCharacters = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u

function node(line, index, acceptedTokens) {
  const match = nodePattern.exec(line)
  if (!match || match[1].length % 2 !== 0 || !acceptedTokens.has(match[2])) return
  const [, indentation, token, content] = match
  return { line: index, depth: indentation.length / 2, offset: indentation.length, token, content }
}

function collectNodes(lines, start, depthBefore, allowBlank, acceptedTokens) {
  const nodes = []
  const continuations = []
  let previousDepth = depthBefore
  let afterBlank = false
  for (let index = start; index < lines.length; index += 1) {
    if (allowBlank && lines[index] === '') {
      afterBlank = true
      continue
    }
    const parent = nodes.at(-1)
    if (!afterBlank && parent) {
      const match = continuationPattern.exec(lines[index])
      const offset = parent.offset + parent.token.length + 2
      if (match?.[1].length === offset && !node(match[2], 0, acceptedTokens)) {
        continuations.push({ line: index, offset, token: parent.token })
        parent.content += `\n${match[2]}`
        continue
      }
    }
    const current = node(lines[index], index, acceptedTokens)
    if (!current) return { ok: false, line: index + 1, reason: 'Invalid node' }
    const maxDepth = afterBlank ? previousDepth : previousDepth + 1
    if (current.depth > maxDepth || current.depth <= depthBefore) {
      return { ok: false, line: index + 1, reason: 'Invalid indentation' }
    }
    nodes.push(current)
    previousDepth = current.depth
    afterBlank = false
  }
  return { ok: true, nodes, continuations }
}

/** Validate the body of a fence. Offsets refer to its original lines. */
export function parseHacop(source, { legacyResult = false, legacy = legacyResult } = {}) {
  const acceptedTokens = legacy ? historicalTokens : tokens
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
      : /^\S.*$/u
    const bareFence = /^(?:`{3,}|~{3,}) *$/u.test(lines[0])
    if (!title.test(lines[0]) || bareFence || node(lines[0], 0, acceptedTokens) || statuses.has(lines[0])) {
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
    const delta = collectNodes(lines, 3, 0, false, acceptedTokens)
    if (!delta.ok) return delta
    return { ok: true, kind: 'report', nodes: report.concat(delta.nodes), continuations: delta.continuations }
  }
  const tree = collectNodes(lines, 0, -1, true, acceptedTokens)
  if (!tree.ok) return tree
  return { ok: true, kind: 'tree', nodes: tree.nodes, continuations: tree.continuations }
}
