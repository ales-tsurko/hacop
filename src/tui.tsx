import { Plugin } from '@opencode/plugin/tui'
import { createTextAttributes, RGBA, StyledText, TextRenderable, type MarkdownCodeBlock } from '@opentui/core'
import { createResource, createSignal, onCleanup } from 'solid-js'
import { presentationRows } from './presentation.mjs'
import { ReflowRenderable } from './reflow-renderable.ts'
import { State } from './rpc.js'

function contrastRatio(first: RGBA, second: RGBA) {
  const linear = (value: number) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  const luminance = ({ r, g, b }: RGBA) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
  const a = luminance(first) + 0.05
  const b = luminance(second) + 0.05
  return Math.max(a, b) / Math.min(a, b)
}

function mixForeground(base: RGBA, accent: RGBA, weight: number) {
  return RGBA.fromValues(
    base.r + (accent.r - base.r) * weight,
    base.g + (accent.g - base.g) * weight,
    base.b + (accent.b - base.b) * weight,
  )
}

function renderBlock(context: Plugin.Context, block: MarkdownCodeBlock) {
  const { text, syntax, markdown, background } = context.theme
  const readable = (color: RGBA, surface = background.base) => contrastRatio(color, surface) >= 4.5
  const tintedText = (accent: RGBA, surface = background.base) => {
    const tinted = mixForeground(text.base, accent, 0.4)
    return readable(tinted, surface) ? tinted : text.base
  }
  const tintedSurface = (accent: RGBA) => {
    const tinted = mixForeground(background.base, accent, 0.2)
    return readable(text.base, tinted) ? tinted : undefined
  }
  const surfaces = {
    risk: tintedSurface(text.feedback.error.base),
    outcome: tintedSurface(text.feedback.info.base),
  }
  const supporting = [text.muted, mixForeground(text.base, text.muted, 0.5)]
    .find((color) => readable(color)) ?? text.base
  const colors = {
    base: text.base,
    positive: text.feedback.success.base,
    negative: text.feedback.error.base,
    warning: text.feedback.warning.base,
    muted: text.muted,
    addition: tintedText(text.feedback.success.base),
    removal: tintedText(text.feedback.error.base),
    change: tintedText(syntax.keyword),
    question: tintedText(syntax.operator),
    requirement: tintedText(text.feedback.warning.base),
    concern: tintedText(text.feedback.error.base, surfaces.risk),
    limitation: tintedText(text.feedback.warning.base),
    supporting,
    cyan: syntax.operator,
    blue: markdown.linkText,
    magenta: syntax.keyword,
  }
  const { rows, valid } = presentationRows(block.text, { closed: block.closed })
  type Span = (typeof rows)[number]['spans'][number]
  const style = (spans: Span[]) => new StyledText(spans.map((span) => ({
    __isChunk: true,
    text: span.text,
    fg: colors[span.role as keyof typeof colors] ?? text.base,
    bg: surfaces[span.background as keyof typeof surfaces],
    attributes: createTextAttributes({ bold: span.bold, italic: span.italic }),
  })))
  if (valid) return new ReflowRenderable(context.renderer, block.text, rows, style)
  return new TextRenderable(context.renderer, {
    content: block.text,
    fg: text.base,
    selectable: true,
    width: '100%',
    wrapMode: 'word',
    flexShrink: 0,
  })
}

const languageLabel = (telegraphic: boolean) => telegraphic ? 'telegraphic' : 'full sentences'

export default Plugin.define({
  id: 'hacop.tui',
  setup(context) {
    const unregister = context.markdown.registerCodeBlockRenderer('hacop', (block, render) =>
      block.info === 'hacop' ? renderBlock(context, block) : render.defaultRender())

    const locationFor = (id: string) => {
      const location = context.data.session.get(id)?.location ?? context.location
      return location ? { location } : undefined
    }
    const currentSession = () => {
      const route = context.ui.router.current()
      return route.type === 'session' ? route.sessionID : undefined
    }
    const [changing, setChanging] = createSignal(false)
    const sessionStatus = async (id: string) => {
      const rpc = context.client.rpc(State)
      const location = locationFor(id)
      const [state, language] = await Promise.all([
        rpc.status({ sessionID: id }, location) as Promise<{ enabled: boolean }>,
        rpc.language({ sessionID: id, language: 'status' }, location) as Promise<{ telegraphic: boolean }>,
      ])
      return state.enabled ? `ON · ${languageLabel(language.telegraphic)}` : 'OFF'
    }
    const disposeStatus = context.ui.slot({
      append: 'session.composer.top',
      render(props) {
        const [status, { refetch }] = createResource(() => props.sessionID, async (id) => {
          try {
            return await sessionStatus(id)
          } catch {
            return 'unavailable'
          }
        })
        onCleanup(context.data.on('server.connected', () => void refetch()))
        const refreshSession = (event: { data: Readonly<Record<string, unknown>> }) => {
          if (event.data.sessionID === props.sessionID) void refetch()
        }
        // The composer can mount before the server creates the session.
        onCleanup(context.data.on('session.created', refreshSession))
        const { events } = context.client.rpc(State)
        onCleanup(events.on('changed', refreshSession))
        onCleanup(events.on('languageChanged', refreshSession))
        return <text fg={context.theme.text.muted}>{`hacop ${status() ?? '…'}`}</text>
      },
    })

    const bind = typeof context.options.keybind === 'string' ? context.options.keybind : undefined
    context.keymap.layer(() => ({
      mode: 'global',
      commands: [{
        id: 'hacop.toggle',
        title: 'Toggle hacop',
        group: 'hacop',
        palette: true,
        slash: { name: 'hacop', arguments: true },
        ...(bind ? { bind } : {}),
        enabled: () => Boolean(currentSession()) && !changing(),
        async run(input) {
          const id = currentSession()
          if (!id || changing()) return
          const argument = input?.trim().toLowerCase()
          const usage = 'Usage: /hacop [on|off|status|language|full|telegraphic]'
          if (argument === '') {
            context.ui.toast.show({ message: usage, variant: 'info' })
            return
          }
          const language = argument === 'language' ? 'toggle'
            : argument === 'full' || argument === 'telegraphic' ? argument : undefined
          if (argument && !language && !['on', 'off', 'status'].includes(argument)) {
            context.ui.toast.show({ message: usage, variant: 'warning' })
            return
          }
          setChanging(true)
          try {
            const rpc = context.client.rpc(State)
            const location = locationFor(id)
            let status
            if (language) {
              const result = await rpc.language({ sessionID: id, language }, location) as { telegraphic: boolean }
              status = `language: ${languageLabel(result.telegraphic)}`
            } else if (argument === 'status') {
              status = await sessionStatus(id)
            } else {
              const result = await rpc.set({
                sessionID: id,
                ...(argument ? { enabled: argument === 'on' } : {}),
              }, location) as { enabled: boolean }
              status = result.enabled ? 'ON' : 'OFF'
            }
            context.ui.toast.show({ message: `hacop ${status}`, variant: 'success' })
          } catch (error) {
            context.ui.toast.show({ message: `hacop unavailable: ${String(error)}`, variant: 'error' })
          } finally {
            setChanging(false)
          }
        },
      }],
      bindings: ['hacop.toggle'],
    }))

    return () => {
      unregister()
      disposeStatus()
    }
  },
})
