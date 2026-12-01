import { readFileSync, writeFileSync } from 'node:fs'

const canonical = readFileSync(new URL('../INSTRUCTIONS.md', import.meta.url), 'utf8')
const frontmatter = `---
name: hacop
description: Use Human–Agent Communication Protocol when the user asks to enable hacop or requests a hacop reply. Format user-facing updates, answers, and completion reports as compact semantic trees.
license: MIT
---

`
const compact = canonical.replace(/^\| Token .*?\n\n/ms, (table) => table.trim().split('\n').slice(2)
  .map((row) => row.slice(2, -2).split(' | ').map((field) => field.replace('\\|', '|')).join(' '))
  .join('\n') + '\n\n')

if ([...compact.trimEnd()].length >= 5000) throw new Error('ChatGPT instructions must be under 5,000 characters.')

for (const [path, content] of [
  ['../skills/hacop/SKILL.md', frontmatter + canonical],
  ['../CHATGPT.md', compact],
]) {
  const target = new URL(path, import.meta.url)
  if (process.argv.includes('--check')) {
    if (readFileSync(target, 'utf8') !== content) throw new Error(`${path} is out of date.`)
  } else {
    writeFileSync(target, content)
  }
}
