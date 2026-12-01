# hacop

**hacop (Human–Agent Communication Protocol)** is a format for concise and clear
communication between people and agents. It uses nested lists with **semantic
bullets** that tell you what kind of information follows. Indentation keeps
reasons and evidence with the points they support.

![OpenCode showing a nested review of Beacon’s webhook retry patch with hacop on](docs/images/opencode-hacop.png)




## Format

A hacop message is either a **response** or a **task report**. Responses usually
take the form of nested lists in `plaintext` code blocks. Each item starts with
a marker, then two spaces and a short phrase or full sentence. Each level adds
two spaces of indentation. Blank lines separate independent branches.

| Marker | Meaning |
| --- | --- |
| `@` | Subject or context |
| `+` | Addition |
| `-` | Removal |
| `~` | Modification |
| `?` | Question or investigation |
| `!` | Requirement or constraint |
| `->` | Consequence or transition |
| `=>` | If–then relationship |
| `:=` | Definition |
| `∵` (or `bc`) | Reason |
| `∴` (or `so`) | Outcome (result, conclusion, summary, recommendation, or decision) |
| `Y` | Agreement |
| `N` | Disagreement |
| `T` | Factually true, with evidence |
| `F` | Factually false, with evidence |
| `Δ` | What changed from the agreed scope |
| `\|` | Alternative |
| `ex` | Example |
| `risk` | Possible downside |
| `lim` | Limitation |
| `ref` | Reference or evidence |

**You:** Can I merge Beacon’s webhook retry patch?

```plaintext
∴  hold the merge
  risk  duplicate charge if the first request succeeds
        but Beacon times out waiting for the reply
    ∵  Beacon generates a new idempotency key on retry
      ref  staging logs show a different key on each attempt
      ->  receiver treats the retry as a new event
  !  reuse the key on every attempt

?  can staging drop the reply after the receiver charges the customer
```

A task report starts with the task name (with its ID in brackets if tracked),
followed on separate lines by an uppercase status and a `Δ`. The delta covers
decisions and changes outside the agreed scope and any unresolved blockers or
failures. An empty delta reads `Δ  none`.

```plaintext
[BEA-214] Reuse the idempotency key on webhook retries
DONE
Δ
  +  added the attempt number to retry logs for staging checks
```

[Full specification](SPEC.md), including inline notation and report syntax.




## Install


### Agent Skill

```sh
npx skills add ales-tsurko/hacop --skill hacop
```

The command installs hacop for the current project by default. Add `-g` to
make it available across projects.

To uninstall, run `npx skills remove hacop`. Add `-g` if you installed it
globally.


### OpenCode

```sh
opencode plugin add github:ales-tsurko/hacop
```

Open a new session and hacop is on. Toggle it with `/hacop`. Use `/hacop
language` to switch between terse lines and full sentences. See the [OpenCode
setup](SPEC.md#opencode) for shortcuts, defaults, and removal.


### ChatGPT

You can paste [CHATGPT.md](CHATGPT.md) into a chat on any plan. The full file
fits the 5,000-character Custom Instructions limit on Plus>. On Free and Go, ask
ChatGPT to compress the text to 1,500 characters before saving it in Custom
Instructions. [ChatGPT Custom
Instructions](https://help.openai.com/en/articles/8096356-chatgpt-custom-instructions).


### Permanent instructions

For always-on use, add the text from the `# hacop v1` heading onward in
[SKILL.md](skills/hacop/SKILL.md) to your agent’s startup instructions, such as
`AGENTS.md` or `CLAUDE.md`.




## Related projects

- Short replies for coding agents.
  [Caveman](https://github.com/JuliusBrussee/caveman).
- Symbols and shorthand to cut token use.
  [compact](https://github.com/endlevell/compact).
- Plain-text markup for arguments and their links.
  [Argdown](https://argdown.org/).
- Design discussions organized by issue, position, and argument.
  [IBIS](https://www.escholarship.org/content/qt5cj786v8/qt5cj786v8.pdf).
- Labels that show what kind of feedback a review comment gives. [Conventional
  Comments](https://conventionalcomments.org/).

[MIT license](LICENSE).
