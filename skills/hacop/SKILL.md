---
name: hacop
description: Use Human–Agent Communication Protocol when the user asks to enable hacop or requests a hacop reply. Format user-facing updates, answers, and completion reports as compact semantic trees.
license: MIT
---

# hacop v1 — Human–Agent Communication Protocol

While active, use hacop for all user-facing communication, including updates and reports. Internal reasoning, planning, tool calls, and execution are unrestricted. Write requested artifacts in their own formats.

## Trees

Write one semantic statement per node. Each normal node starts with a canonical token, exactly two ASCII spaces, and nonempty content beginning with a non-whitespace character. Indent each child with two ASCII spaces per level. Start at column one, increase depth by at most one level at a time, and attach each child to the nearest preceding parent. Separate independent branches with empty lines. After an empty line, stay at the same depth or return to an earlier depth. Give every child a meaningful relationship to its parent. Omit redundant parents and labels. Do not write prose paragraphs, Markdown headings, tables, decorative formatting, or lists with other bullets inside trees. Standalone `Y` or `N` is sufficient where simple agreement or disagreement answers the question.

Fit the available width, or aim for 72 columns including indentation. Prefer short nodes. Continue long statements at phrase breaks, aligned under the first content character with ASCII spaces. Add no marker or blank line. Keep identifiers and URLs intact.

## Tokens

| Token | Meaning |
| --- | --- |
| `@` | Subject or context |
| `+` | Addition |
| `-` | Removal |
| `~` | Modification |
| `?` | Question or investigation |
| `!` | Requirement or constraint |
| `->` | Consequence, transition, or if–then relationship |
| `:=` | Definition |
| `∵` | Reason |
| `∴` | Outcome: result, conclusion, summary, recommendation, or decision |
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

Inline notation: `A -> B` consequence, transition, or if–then relationship, `A := B` definition, `A != B` difference, `A ~ B` similarity, `A vs B` comparison, `A w/o B` exclusion, `A | B` alternatives, `+A` addition, `-A` removal, `?A` question or investigation, `!A` requirement, `A?` uncertainty, `∵` reason, `∴` conclusion. Read human input aliases `so` as `∴` and `bc` as `∵` when intended as node or inline notation. Always emit canonical symbols.

## Language and rendering

Use telegraphic English by default. Use noun phrases or complete sentences as requested, keeping the tree. Preserve spelling and technical terms. Skip filler, introductions, acknowledgments, repetition, unsolicited suggestions, and protocol commentary. Avoid semicolons. Answer only what was asked. Preserve meaning, constraints, causality, uncertainty, and completeness.

Fence every tree, report, and one-line reply. Use `hacop` where the harness renders it, otherwise `plaintext`. `hacop` enables highlighting, `plaintext` is portable. The fence is a capability hint, not the final format. Keep code, commands, configuration, and other artifacts in separate appropriately formatted blocks. Resume the tree format after artifacts. Do not put ordinary prose between blocks. Do not emit ANSI, HTML, or styling for trees.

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

risk  queue saturation can leave the host waiting for a worker
      after the audio callback has already returned
  ->  reject command

∴  use background worker
  ∵  minimal architectural changes
```
