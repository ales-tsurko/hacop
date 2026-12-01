# hacop

List responses are back!

**Human–Agent Communication Protocol** turns agent messages into typed bullet
points. It combines familiar nested lists with **semantic** bullets and
telegraphic English.

The goal is to spend less time reading and reorienting agent responses. For
example, you can scan for `?` to find open questions, `risk` to find downsides,
or `=` to find results. Shorter messages are a by-product.

![OpenCode showing a nested review of Beacon’s webhook retry pull request, with test evidence and the causes and impacts of a merge blocker](docs/images/opencode-hacop.png)

*A mock review for Beacon, a fictional webhook service. Captured in OpenCode
with hacop ON and DeepSeek V4.1 Flash.*




## Before/After examples

**Before**

> The test where the first request timed out and the second succeeded now
> passes and the retry sends the same payload. We can still deliver the same
> event twice if the receiver processes the first request before Beacon times
> out. Does the receiver already deduplicate by idempotency key?

**With hacop**

```plaintext
=  timeout followed by a successful retry passes in staging
  ref  retry sent the original payload

risk  duplicate event delivery
  =>  receiver processes first request before Beacon times out
    ->  Beacon retries an event the receiver already handled

?  does the receiver deduplicate by idempotency key
```

**Before**

> The retry sends the same event without its original idempotency key. The
> receiver uses that key to detect duplicates, so it may process the retry as
> a new delivery. Keep the key stable across attempts and log an attempt
> number separately.

**With hacop**

```plaintext
@  retry after an acknowledgment timeout
  risk  duplicate processing at the receiver
    ∵  retry omits the original idempotency key
      ->  receiver cannot match it to the first attempt

~  send the same idempotency key on every attempt
  !  log attempt number separately
```

**Before**

> The three-attempt cap passed in staging. We still haven't tested the case
> where the receiver processes a request but Beacon times out before getting
> the acknowledgment. Keep retries disabled in production until that test
> passes.

**With hacop**

```plaintext
@  enable Beacon retries in production
  =  three-attempt cap verified in staging
  lim  lost-acknowledgment case untested
    ref  receiver processes request before Beacon times out
  !  keep production retries disabled until that test passes
```




## Notation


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
| `∴` | Conclusion, summary, recommendation, or decision |
| `Δ` | Delta from agreed scope |
| `\|` | Alternative |
| `ex` | Example |
| `risk` | Potential negative consequence |
| `lim` | Limitation |
| `ref` | Reference or evidence |
| `Y` | Agreement |
| `N` | Disagreement |
| `T` | Factually true |
| `F` | Factually false |

`Y` or `N` can be a whole reply. `T` and `F` require evidence. Use `lim` or an
uncertainty marker for a claim that remains unverified. For inline notation see
the [canonical instructions](INSTRUCTIONS.md#tokens). 

For completion reports, use the task title, exact status, and a scope delta.

```plaintext
[BEA-214] Verify retry deduplication
PARTIAL
Δ
  lim  lost-acknowledgment case unverified
    ∵  staging receiver cannot drop a response after processing
```




## Install and activate

Choose one route for a given harness.


### Agent Skill for on-demand use

Install hacop with the Skills CLI and select the agents that should receive it.

```sh
npx skills add ales-tsurko/hacop --skill hacop
```

For manual installation, place the [hacop skill directory](skills/hacop) in the
agent's skill directory. [Skills CLI
reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md#skills-add).

Select hacop through your agent's skill interface or ask it to use hacop. Ask to
turn it off to deactivate it in the current chat. To uninstall, use the same
project or global scope as the installation.

```sh
npx skills remove hacop
```


### Permanent agent instructions

Use [INSTRUCTIONS.md](INSTRUCTIONS.md) in the instruction file your agent reads
at startup. The managed installer requires Node.js 20 or newer.

```sh
git clone https://github.com/ales-tsurko/hacop.git
cd hacop
node scripts/install.mjs install --file /path/to/your/agent/instructions.md
```

Start a fresh session after changing persistent instructions. To update the
managed block, rerun `install` from the updated source. To remove it, rerun the
command with `uninstall` and the same `--file`. The installer preserves other
instructions, refuses to overwrite an edited or malformed managed block, and
requires the real file path when the target is normally accessed through a
symlink.


### ChatGPT

Paste [CHATGPT.md](CHATGPT.md) into a chat or a supported instruction field. The
first route applies to the chat. The second follows the field's scope and
character limit. Deactivate by asking to turn off hacop in the chat or by
removing the saved instructions and starting a fresh chat. Ask for a different
format in one reply to override the active default temporarily.


### OpenCode v2

Install the bundled plugin globally from its published Git repository:

```sh
opencode plugin add github:ales-tsurko/hacop
```

For a project-specific install, add `"github:ales-tsurko/hacop"` to the
project's `plugins` array in `opencode.json` or `opencode.jsonc`. Restart
OpenCode after editing the config.

OpenCode loads the server and TUI entries from the same package. Use the plugin
alone for hacop in OpenCode so its OFF state can govern injection. Remove any
hacop `AGENTS.md` block or equivalent persistent instruction that also reaches
that server.

Sessions without a saved choice start ON by default. To start them OFF, use an
entry with options in the server configuration:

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

To add an optional keyboard shortcut, add the same plugin target with an options
object in OpenCode's `cli.json` or `cli.jsonc`. In v2.4.3, the server plugin
inventory loads the TUI entry but carries no options. The CLI entry supplies the
options to that TUI instance.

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

- In an open session, use `/hacop` to toggle, `/hacop on` or `/hacop off` to
  set, or `/hacop status` to check. The command palette and optional keybinding
  also expose the toggle. 
- The server saves explicit ON and OFF choices per session. Turning OFF stops
  future instruction injection. Previous messages remain in context and their
  `hacop` fences retain styling.
- An explicit format request such as “Use paragraphs for this reply” takes
  precedence for that reply. The saved setting still applies to subsequent
  replies. The model interprets these requests.
- To uninstall a global CLI installation, run `opencode plugin remove
  github:ales-tsurko/hacop`. Remove any entries you added to project config or
  `cli.json(c)` and restart OpenCode.

[OpenCode packaging](https://opencode.ai/docs/build/plugins/) · [TUI API](https://opencode.ai/docs/build/plugins/cli/) · [Server context hook](https://opencode.ai/docs/build/plugins/server/#model-requests) · [Plugin RPC](https://opencode.ai/docs/build/plugins/rpc/).




## Integrating hacop

The [v1.0 specification](SPEC.md) defines syntax and semantics.
[INSTRUCTIONS.md](INSTRUCTIONS.md) is the instruction source for the installer,
the generated deliverables, and the server. Regenerate the skill and ChatGPT
variants with `npm run build:instructions`.

1. Inject the canonical instructions only where you want user-facing hacop. Use
   `plaintext` fences unless a renderer explicitly claims `hacop`.
2. Run `parseHacop(body)` on the contents of the explicitly tagged fence. The
   pure parser is available from `hacop/parser` or
   [src/parser.mjs](src/parser.mjs). It returns marker locations or the first
   lexical error.
3. Render text literally. Reserve semantic colors for validated markers and
   report statuses. Use regular foreground for most content and indentation.
   OpenCode uses bold subjects and requirements, italic questions, and softer
   theme tints for selected kinds of text. Risks and decisions have distinct
   tinted backgrounds behind their text. Reasons and references use a readable
   secondary foreground. Pass unfinished or invalid bodies through as plain
   text. Preserve the transcript source and leave unrelated Markdown and code
   fences to the host.

OpenCode injects into the primary agent context, including continuations after
tool calls. The TUI renderer registers independently of session state. The TUI
and server communicate using plugin RPC with server-owned storage. Rendering is
scoped to the exact `hacop` fence info string. This extension targets the
OpenCode v2.4.3 TypeScript TUI and server APIs. Other frontends can read the
original fenced messages. Filtering, collapsing, and renderers for other
harnesses are future work.

Run `npm test` for parser, streaming, session, and installer checks. The
integration was also exercised with the installed OpenCode v2.4.3 server and TUI
in an isolated profile using a loopback model fixture. That verifies request
injection and terminal behavior. Adherence to natural-language overrides depends
on the selected model.




## Related projects

- Caveman uses terse agent replies and telegraphic language.
  [Caveman](https://github.com/JuliusBrussee/caveman).
- `compact` uses logic notation and telegraphic tokens for token efficiency.
  [compact](https://github.com/endlevell/compact).
- Argdown uses simple markup to represent claims and their argumentative
  relationships. [Argdown](https://argdown.org/).
- Issue-Based Information Systems (IBIS) organize deliberation around issues,
  positions, and arguments. [Kunz and Rittel,
  1970](https://www.escholarship.org/content/qt5cj786v8/qt5cj786v8.pdf).
- Conventional Comments prefix feedback with a label that conveys intent.
  [Conventional Comments](https://conventionalcomments.org/).




## License

[MIT](LICENSE).
