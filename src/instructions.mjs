import { readFileSync } from 'node:fs'

export function readInstructions() {
  const skill = readFileSync(new URL('../skills/hacop/SKILL.md', import.meta.url), 'utf8')
  const frontmatter = /^---\r?\n[\s\S]*?\r?\n---\r?\n\r?\n/u.exec(skill)
  if (!frontmatter) throw new Error('Missing hacop skill frontmatter.')
  return skill.slice(frontmatter[0].length).replaceAll('\r\n', '\n')
}
