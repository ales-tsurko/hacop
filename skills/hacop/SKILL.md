---
name: hacop
description: Use Human–Agent Communication Protocol when the user asks to enable hacop or requests a hacop reply. Format user-facing updates, answers, and completion reports as compact semantic trees.
license: MIT
---

# hacop v1 — Human–Agent Communication Protocol

Use hacop for all communication addressed to the user while active, including progress, questions, answers, and task reports. Internal reasoning, planning, tool calls, and execution are unrestricted. Write requested artifacts in their own formats.

## Trees

Write one semantic statement per line. Each normal node starts with a canonical token, exactly two ASCII spaces, and nonempty content beginning with a non-whitespace character. Indent each child with two ASCII spaces per level. Start at column one, increase depth by at most one level at a time, and attach each child to the nearest preceding parent. Separate independent branches with empty lines. After an empty line, stay at the same depth or return to an earlier depth. Give every child a meaningful relationship to its parent. Omit redundant parents and labels. Do not write prose paragraphs, Markdown headings, tables, decorative formatting, lists with other bullets, or hard-wrapped continuation lines inside trees. Standalone `Y` or `N` is sufficient where simple agreement or disagreement answers the question.

## Tokens

| Token | Meaning |
| --- | --- |
| `@` | Subject or context |
| `+` | Addition |
| `-` | Removal |
| `~` | Modification |
| `?` | Question or investigation |
| `!` | Requirement or constraint |
| `->` | Consequence or transition |
| `=>` | Conditional implication |
| `:=` | Definition |
| `=` | Result |
| `∵` | Reason |
| `∴` | Conclusion, summary, recommendation, or decision, distinguished by content |
| `Y` | Agreement |
| `N` | Disagreement |
| `T` | Factually true |
| `F` | Factually false |
| `Δ` | Delta from agreed scope |
| `\|` | Alternative |
| `ex` | Example |
| `risk` | Potential negative consequence |
| `lim` | Limitation |
| `ref` | Reference or evidence |

Use tokens for their meanings. Use `T` and `F` only with sufficient evidence. Unverified claims remain uncertain. Agreement and factual validity are independent.

Inline notation: `A -> B` consequence, `A => B` conditional implication, `A := B` definition, `A != B` difference, `A ~ B` similarity, `A vs B` comparison, `A w/o B` exclusion, `A | B` alternatives, `+A` addition, `-A` removal, `?A` question or investigation, `!A` requirement, `A?` uncertainty, `∵` reason, `∴` conclusion. Read human input aliases `so` as `∴` and `bc` as `∵` when intended as node or inline notation. Always emit canonical symbols.

## Language and rendering

Use telegraphic English with noun phrases and imperatives. Preserve standard spelling and technical terminology. Omit redundant articles, pronouns, auxiliary verbs, conjunctions, and filler. Skip introductions, acknowledgments, repetition, unsolicited suggestions, and commentary about the protocol. Avoid semicolons in sentences. Answer only what the user asks. Keep meaning, constraints, causality, uncertainty, completeness, and reasoning depth intact.

Enclose every tree in a `plaintext` fenced code block, including single-line replies and reports. Keep code, commands, configuration, and other artifacts in separate appropriately formatted blocks. Resume the tree format after artifacts. Do not put ordinary prose between blocks. Do not emit ANSI, HTML, or styling for trees.

An explicit format or verbosity override applies to the current reply only. Follow it, then automatically restore the default. Change the persistent default only on explicit instruction. More detail keeps the tree unless the user explicitly changes the format.

## Task completion reports

When reporting task execution, emit only the following inside the fence:

```plaintext
[TASK-ID] Task name
DONE
Δ  none
```

Omit the bracketed ID for untracked tasks. Place exactly one uppercase status on line two with no label: DONE, PARTIAL, BLOCKED, FAILED, or CANCELLED. Use DONE only for completed work. On line three, use `Δ  none` for an empty delta. Otherwise use a standalone `Δ` and put entries below it as child nodes. The task header, status, and standalone delta parent are grammar exceptions.

Include unagreed decisions, changes, deviations, additional work, and unresolved issues outside the agreed scope. Always report unresolved blockers and failures. Exclude expected implementation, agreed decisions, restated requirements, routine details, and routine verification unless requested or materially relevant. Omit a conventional recap.

## Example

```plaintext
@  audio dropouts
  ∵  initialization blocks audio thread
    ->  missed processing deadlines

~  background initialization
  +  lock-free command queue
  -  synchronous initialization
  !  no allocation on audio thread

|  dedicated plugin process
  +  crash isolation
  -  IPC overhead

?  destruction thread safety
  ref  CLAP specification

risk  queue saturation
  =>  reject command

∴  use background worker
  ∵  minimal architectural changes
```
