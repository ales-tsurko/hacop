import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { parseHacop, STATUSES, TOKENS } from '../src/parser.mjs'
import { presentation } from '../src/presentation.mjs'

const fixtures = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url)))
const valid = fixtures('valid')
const invalid = fixtures('invalid')
const original = (spans) => spans.map(({ text }) => text).join('')

test('valid fixtures preserve source and style markers', () => {
  for (const [label, source] of valid) {
    assert.equal(parseHacop(source).ok, true, label)
    const spans = presentation(source)
    assert.equal(original(spans), source, label)
    assert.ok(spans.some((span) => span.role), label)
  }
})

test('blank lines keep the hierarchy between nested sibling branches', () => {
  const [, source] = valid.find(([label]) => label === 'nested sibling branches separated by blank lines')
  const parsed = parseHacop(source)
  assert.deepEqual(parsed.nodes.map(({ token, depth }) => [token, depth]), [
    ['@', 0], ['∴', 1], ['ref', 2], ['risk', 1], ['∵', 2], ['->', 2], ['∴', 1],
  ])
})

test('invalid fixtures fall back to literal plaintext', () => {
  for (const [label, source] of invalid) {
    assert.equal(parseHacop(source).ok, false, label)
    assert.deepEqual(presentation(source), [{ text: source }], label)
  }
})

test('canonical token and status vocabulary has a style', () => {
  for (const token of TOKENS) {
    const source = `${token}  content`
    assert.ok(presentation(source).find((span) => span.text === token)?.role, token)
  }
  for (const status of STATUSES) {
    assert.ok(presentation(`Task\n${status}\nΔ  none`).find((span) => span.text === status)?.role, status)
  }
})

test('all prefixes remain plaintext until the closing fence arrives', () => {
  for (const [, source] of valid) {
    for (let length = 0; length <= source.length; length += 1) {
      const prefix = source.slice(0, length)
      assert.deepEqual(presentation(prefix, { closed: false }), [{ text: prefix }])
    }
    assert.equal(original(presentation(source, { closed: true })), source)
  }
})

test('text hierarchy keeps color on markers and spacing intact', () => {
  const source = '@  release\r\n  ref  trace\r\n  !  preserve ordering\r\n:=  checks passed'
  const spans = presentation(source)
  assert.equal(original(spans), source)
  assert.deepEqual(spans, [
    { text: '@', role: 'base', bold: true },
    { text: '  release\r\n', bold: true },
    { text: '  ' },
    { text: 'ref', role: 'blue', bold: false },
    { text: '  trace\r\n', role: 'supporting' },
    { text: '  ' },
    { text: '!', role: 'warning', bold: true },
    { text: '  preserve ordering\r\n', role: 'requirement', bold: true },
    { text: ':=', role: 'blue', bold: false },
    { text: '  checks passed' },
  ])
})

test('questions, cautions, and decisions have distinct content treatments', () => {
  const source = '?  is staging ready\nrisk  queue saturation\n∴  wait\nex  three requests'
  const spans = presentation(source)
  assert.equal(original(spans), source)
  assert.deepEqual(spans, [
    { text: '?', role: 'cyan', bold: false },
    { text: '  is staging ready\n', role: 'question', italic: true },
    { text: 'risk', role: 'negative', bold: true },
    { text: '  ' },
    { text: 'queue saturation\n', role: 'concern', background: 'risk' },
    { text: '∴', role: 'base', bold: true },
    { text: '  ' },
    { text: 'wait\n', bold: true, background: 'outcome' },
    { text: 'ex', role: 'muted', bold: false },
    { text: '  three requests', role: 'supporting', italic: true },
  ])
  assert.deepEqual(presentation('Verify staging\nDONE\nΔ  none')[0], {
    text: 'Verify staging\n',
    bold: true,
  })
})

test('canonical and public examples conform to v1', () => {
  for (const name of ['skills/hacop/SKILL.md', 'CHATGPT.md', 'README.md']) {
    const document = readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')
    for (const [, example] of document.matchAll(/^```plaintext\n([^]*?)^```/gmu)) {
      assert.equal(parseHacop(example).ok, true, `${name}\n${example}`)
    }
  }
})
