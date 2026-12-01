import { readFileSync, writeFileSync } from 'node:fs'
import { readInstructions } from '../src/instructions.mjs'

const compact = readInstructions().replace(/^\| Token .*?\n\n/ms, (table) => table.trim().split('\n').slice(2)
  .map((row) => row.slice(2, -2).split(' | ').map((field) => field.replace('\\|', '|')).join(' '))
  .join('\n') + '\n\n')

if ([...compact.trimEnd()].length >= 5000) throw new Error('ChatGPT instructions must be under 5,000 characters.')

const target = new URL('../CHATGPT.md', import.meta.url)
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== compact) throw new Error('CHATGPT.md is out of date.')
} else {
  writeFileSync(target, compact)
}
