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
node(n)    = indent(n), token, SP, SP, content, {EOL, continuation(n, token)} ;
continuation(n, t) = indent(n), (length(t) + 2) repetitions of SP, content ;
indent(n)  = n repetitions of (SP, SP) ;
token      = "@" | "+" | "-" | "~" | "?" | "!" | "->" | ":="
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


- A continuation belongs to the immediately preceding normal node. It starts
  at that node’s first content column, counting each canonical token character
  as one column in the source. It adds text to the same statement and cannot
  begin with a marker and delimiter. A blank line ends the continuation.

## Semantics

Use the token definitions in the [canonical
instructions](skills/hacop/SKILL.md#tokens). The arrow `->` expresses a
consequence, a transition, or what follows if a condition holds. The outcome
token `∴` covers results, conclusions, summaries, recommendations, and
decisions. `:=` defines a term. Each node expresses one semantic statement.
Related information can be nested under the statement it qualifies or supports.
Empty lines can separate independent branches at any depth. Tokens
carry meaning on their own, so use them as written and avoid repeated labels.
Use telegraphic English by default. Complete sentences can use the same tree format. Factual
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

A validator checks structure. Meaning, evidence, and wording are judgments
for the writer. A renderer can reflow text at the display width and align
continuations under the node content. Preserve the authored text and keep it
readable without color. Render an invalid or unfinished body as literal text.
Use the host’s normal rendering for other fences and Markdown.

## Integration

[SKILL.md](skills/hacop/SKILL.md) is the source for agent instructions.
OpenCode reads its body. Run `npm run build:instructions` to regenerate
[CHATGPT.md](CHATGPT.md). The build enforces the 5,000-character limit.

If the former installer added hacop to your startup instructions, replace or
remove the section from `<!-- hacop:begin … -->` through `<!-- hacop:end -->`,
including both markers.

Use `parseHacop(body)` from `hacop/parser` to validate a fence. It returns node
and continuation locations or the first syntax error. Pass `{ legacy: true }`
as the second argument to accept the retired `=` and `=>` markers in stored
replies, as the OpenCode renderer does. Current output uses `∴` and `->`,
respectively.

### OpenCode

The plugin targets OpenCode v2.4.3. The server injects instructions into the
primary agent context and stores the ON or OFF choice per session. Child
sessions stay OFF. The TUI reads the choices using plugin RPC. The renderer
styles only `hacop` fences and still renders older replies when the session is
OFF.

Use `/hacop` for help. Use `/hacop on` or `/hacop off` to toggle hacop. Use
`/hacop language` to switch between telegraphic English and complete
sentences. Use `/hacop full` or `/hacop telegraphic` to set the mode directly.
The server saves the preference per session. Set `defaultTelegraphic` to
false in the server configuration to use complete sentences by default.
Other harnesses can ask the agent to use complete sentences in the tree.

Sessions without a saved choice start ON unless the server configuration sets
`defaultEnabled` to false:

```jsonc
{
  "plugins": [
    {
      "package": "github:ales-tsurko/hacop",
      "options": { "defaultEnabled": false }
    }
  ]
}
```

OpenCode v2.4.3 reads TUI options from `cli.json` or `cli.jsonc`. To bind the
toggle, add the same plugin target to that file:

```jsonc
{
  "plugins": [
    {
      "package": "github:ales-tsurko/hacop",
      "options": { "keybind": "f8" }
    }
  ]
}
```

Use a source directory as the plugin target during local development. Remove
any persistent hacop instructions loaded by OpenCode if you want its toggle to
control future replies. The agent handles explicit format requests for a single
reply. To remove the global plugin, run
`opencode plugin remove github:ales-tsurko/hacop`. Remove any entries you
added to project configuration or `cli.json`.

Run `npm test` to check the generated ChatGPT instructions, parser, renderer
helpers, and session settings.
[OpenCode plugin documentation](https://opencode.ai/docs/build/plugins/).
