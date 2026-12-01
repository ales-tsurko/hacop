# hacop v1.0

A hacop body is either a tree, a one-token reply, or a task completion report.
This grammar specifies the body of a single fence. The default fence identifier
is `plaintext`. OpenCode uses the reserved identifier `hacop` for protocol
output. A given identifier does not belong to the body.




## Syntax

```ebnf
body       = (tree | answer | report), [EOL] ;
tree       = node(0), {EOL, {EOL}, node(depth)} ;
answer     = "Y" | "N" ;
node(n)    = indent(n), token, SP, SP, content ;
indent(n)  = n repetitions of (SP, SP) ;
token      = "@" | "+" | "-" | "~" | "?" | "!" | "->" | "=>" | ":=" | "="
           | "∵" | "∴" | "Y" | "N" | "T" | "F" | "Δ" | "|" | "ex"
           | "risk" | "lim" | "ref" ;
report     = header, EOL, status, EOL,
             ("Δ", SP, SP, "none" | "Δ", EOL, node(1), {EOL, node(depth)}) ;
header     = ["[", id, "]", SP], task-name ;
status     = "DONE" | "PARTIAL" | "BLOCKED" | "FAILED" | "CANCELLED" ;
SP         = U+0020 ;
EOL        = LF | CR LF ;
```

- A content field starts with a non-whitespace character. Its remaining
  characters are literal text, including internal and trailing spaces. A line
  cannot contain control characters (U+0000–001F, U+007F–009F), U+2028, or
  U+2029. EOL is a separator, outside the line.
- A tree starts at depth zero. A node may be at the preceding node's depth,
  closer to the root, or exactly one level deeper. The parent of an indented
  node is the nearest preceding node at the preceding level. An empty line
  separates branches. The next node may start a sibling branch or return to an
  earlier depth without opening a new child immediately after the gap.
  Space-only lines and leading or trailing blank lines are invalid. An optional
  final EOL just terminates the last line.
- A report's task name starts with a non-whitespace character. A header starting
  with `[` must have a bracketed ID with no whitespace or brackets, one ASCII
  space, and the task name. A header cannot be a normal node, status word, or
  bare code fence. Report deltas start at depth one, may nest by one level per
  line, and have no empty lines or depth-zero entries.
- `Y` and `N` without content are valid as the entire body. Human node aliases
  `so` and `bc` are outside the canonical wire grammar.




## Semantics

Use the token definitions in the [canonical
instructions](INSTRUCTIONS.md#tokens). Nodes express one semantic statement
each. Related information can be nested under the statement it qualifies or
supports. Empty lines can separate independent branches at any depth. Tokens
carry meaning on their own, so use them as written and avoid repeated labels.
Use telegraphic English with the precision and detail the task requires. Factual
claims marked `T` or `F` require evidence. Uncertainty, agreement, and
disagreement each convey different information.

Inline notation is literal content and keeps its meaning without changing the
tree structure. An agent interpreting human text can read `so` as `∴` and `bc`
as `∵` at node or inline level when used as notation. Agent output always uses
canonical tokens. Replace prose semicolons and filler with independent nodes or
meaningful nesting. Keep paragraphs, headings, tables, styling, and artifact
text outside semantic trees.

Report deltas describe unagreed decisions, changes, deviations, additional work,
and unresolved issues outside the agreed scope. Include every unresolved blocker
and failure. Omit expected changes and routine details. The report stands alone.
Its status reflects actual execution.

A validator can check structure but cannot infer meaningful hierarchy, truth, or
appropriate wording from syntax. A renderer may emphasize markers, status words,
and content with typographic roles. It must preserve the body and leave content
readable without color. Render an invalid or unfinished body as literal text.
Other fences and Markdown follow the host's normal rendering.
