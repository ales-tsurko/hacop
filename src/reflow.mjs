const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

// At a soft break the display replaces the break space with a newline and hanging indent.
// Store that edit so terminal selections can be mapped back to the original source.
function lineBreaks(text, prefixLength, width, measure) {
  const end = text.length - (text.match(/\r?\n$/u)?.[0].length ?? 0)
  const indent = measure(text.slice(0, prefixLength))
  const available = width - indent
  if (available < 2 || measure(text.slice(0, end)) <= width) return []

  const breaks = []
  let used = 0
  let previousEnd = prefixLength
  let previousWord
  let lastWord
  for (const word of text.slice(prefixLength, end).matchAll(/[^ ]+/gu)) {
    const start = prefixLength + word.index
    const wordWidth = measure(word[0])
    const gap = start - previousEnd
    previousWord = lastWord
    lastWord = { start, gapStart: previousEnd }
    if (used && used + gap + wordWidth > available) {
      breaks.push({ start: previousEnd, end: start, indent })
      used = 0
    } else {
      used += gap
    }

    if (wordWidth <= available - used) {
      used += wordWidth
    } else {
      // Break unusually long literals only at grapheme boundaries.
      for (const { segment, index } of graphemes.segment(word[0])) {
        const cells = measure(segment)
        if (used && used + cells > available) {
          breaks.push({ start: start + index, end: start + index, indent })
          used = 0
        }
        used += cells
      }
    }
    previousEnd = start + word[0].length
  }
  // Keep the last phrase together when a greedy wrap leaves one word by itself.
  const finalBreak = breaks.at(-1)
  const priorLineStart = breaks.at(-2)?.end ?? prefixLength
  if (previousWord && finalBreak && finalBreak.end === lastWord.start
    && finalBreak.start < finalBreak.end && previousWord.gapStart > priorLineStart
    && measure(text.slice(previousWord.start, end)) <= available
    && measure(text.slice(priorLineStart, previousWord.gapStart)) >= available / 2) {
    finalBreak.start = previousWord.gapStart
    finalBreak.end = previousWord.start
  }
  return breaks
}

function spansInRange(spans, start, end) {
  const result = []
  let offset = 0
  for (const span of spans) {
    const next = offset + span.text.length
    if (next > start && offset < end) {
      result.push({ ...span, text: span.text.slice(Math.max(start - offset, 0), end - offset) })
    }
    offset = next
  }
  return result
}

export function reflowRows(rows, width, measure) {
  const spans = []
  const edits = []
  let sourceOffset = 0
  let displayOffset = 0
  for (const row of rows) {
    const text = row.spans.map((span) => span.text).join('')
    const breaks = lineBreaks(text, row.prefixLength ?? 0, width, measure)
    let offset = 0
    for (const { start, end, indent } of breaks) {
      const insert = '\n' + ' '.repeat(indent)
      spans.push(...spansInRange(row.spans, offset, start), { text: insert })
      displayOffset += start - offset
      edits.push({ viewStart: displayOffset, viewEnd: displayOffset + insert.length,
        sourceStart: sourceOffset + start, sourceEnd: sourceOffset + end })
      displayOffset += insert.length
      offset = end
    }

    spans.push(...(breaks.length ? spansInRange(row.spans, offset, text.length) : row.spans))
    displayOffset += text.length - offset
    sourceOffset += text.length
  }
  return { spans, edits }
}

function characterOffset(text, cells, measure) {
  let column = 0
  for (const { segment, index } of graphemes.segment(text)) {
    if (column >= cells) return index
    column += measure(segment)
  }
  return text.length
}

function sourceOffset(viewOffset, edits) {
  let difference = 0
  for (const edit of edits) {
    if (viewOffset < edit.viewStart) break
    if (viewOffset < edit.viewEnd) return edit.sourceStart
    difference = edit.sourceEnd - edit.viewEnd
  }
  return viewOffset + difference
}

export function originalSelection(source, display, edits, selection, measure) {
  const start = sourceOffset(characterOffset(display, selection.start, measure), edits)
  const end = sourceOffset(characterOffset(display, selection.end, measure), edits)
  return source.slice(start, end)
}
