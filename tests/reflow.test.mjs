import assert from 'node:assert/strict'
import test from 'node:test'
import { parseHacop } from '../src/parser.mjs'
import { presentation, presentationRows } from '../src/presentation.mjs'
import { originalSelection, reflowRows } from '../src/reflow.mjs'

const widthOf = (text) => text.replaceAll('\r\n', '\n').length
const joined = (spans) => spans.map(({ text }) => text).join('')

test('a continuation belongs to its node and inherits its content style', () => {
  const source = '@  release\n  risk  duplicate delivery\n        if the request times out\n    ∵  the key changes'
  const parsed = parseHacop(source)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.nodes[1].content, 'duplicate delivery\nif the request times out')
  assert.deepEqual(parsed.continuations, [{ line: 2, offset: 8, token: 'risk' }])
  assert.deepEqual(presentationRows(source).rows[2], {
    prefixLength: 8,
    spans: [
      { text: '        ' },
      { text: 'if the request times out\n', role: 'concern', background: 'risk' },
    ],
  })
  assert.equal(joined(presentation(source)), source)
})

test('old result markers remain readable in history and are outside the canonical grammar', () => {
  const source = '=  previous result\n'
  assert.equal(parseHacop(source).ok, false)
  assert.equal(parseHacop(source, { legacyResult: true }).ok, true)
  assert.deepEqual(presentation(source).find((span) => span.background), {
    text: 'previous result\n', bold: true, background: 'outcome',
  })
  assert.equal(parseHacop('∴  result\n:=  definition').ok, true)
})

test('old conditional markers keep their styling in history', () => {
  const source = 'risk  allocation fails\n  =>  return error\n'
  assert.equal(parseHacop(source).ok, false)
  assert.equal(parseHacop(source, { legacy: true }).ok, true)
  assert.equal(presentation(source).find((span) => span.text === '=>')?.role, 'cyan')
  assert.equal(joined(presentation(source)), source)
  assert.equal(parseHacop(source.replace('=>', '->')).ok, true)
})

test('narrow layouts wrap beneath the content and copy back the authored text', () => {
  const source = '@  release\r\n  risk  duplicate delivery is possible\r\n        after the first request succeeds'
  const { rows } = presentationRows(source)
  const { spans, edits } = reflowRows(rows, 25, widthOf)
  const display = joined(spans)
  assert.equal(display, '@  release\r\n  risk  duplicate\n        delivery is\n        possible\r\n        after the first\n        request succeeds')
  assert.equal(originalSelection(source, display, edits, { start: 0, end: widthOf(display) }, widthOf), source)

  const start = widthOf(display.slice(0, display.indexOf('delivery')))
  const end = widthOf(display.slice(0, display.indexOf('possible') + 'possible'.length))
  assert.equal(originalSelection(source, display, edits, { start, end }, widthOf), 'delivery is possible')
  assert.equal(joined(reflowRows(rows, 80, widthOf).spans), source)
})

test('long literals stay intact in source when broken at display width', () => {
  const source = 'ref  lnabcdefghij'
  const { rows } = presentationRows(source)
  const { spans, edits } = reflowRows(rows, 10, widthOf)
  const display = joined(spans)
  assert.equal(display, 'ref  lnabc\n     defgh\n     ij')
  assert.equal(originalSelection(source, display, edits, { start: 0, end: widthOf(display) }, widthOf), source)
})

test('keeps the final phrase together when a greedy wrap would leave one word', () => {
  const source = 'risk  retry may trigger duplicate downstream delivery'
  const { rows } = presentationRows(source)
  const { spans, edits } = reflowRows(rows, 43, widthOf)
  const display = joined(spans)
  assert.equal(display, 'risk  retry may trigger duplicate\n      downstream delivery')
  assert.equal(originalSelection(source, display, edits, { start: 0, end: widthOf(display) }, widthOf), source)
})
