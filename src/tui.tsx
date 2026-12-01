import { Plugin } from '@opencode/plugin/tui'
import { createTextAttributes, RGBA, StyledText, TextRenderable, type MarkdownCodeBlock } from '@opentui/core'
import { createResource, createSignal, onCleanup } from 'solid-js'
import { presentation } from './presentation.mjs'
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
    decision: tintedSurface(text.feedback.info.base),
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
  return new TextRenderable(context.renderer, {
    content: new StyledText(presentation(block.text, { closed: block.closed }).map((span) => ({
      __isChunk: true,
      text: span.text,
      fg: colors[span.role as keyof typeof colors] ?? text.base,
      bg: surfaces[span.background as keyof typeof surfaces],
      attributes: createTextAttributes({ bold: span.bold, italic: span.italic }),
    }))),
    fg: text.base,
    selectable: true,
    width: '100%',
    wrapMode: 'word',
    flexShrink: 0,
  })
}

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
    const disposeStatus = context.ui.slot({
      append: 'session.composer.top',
      render(props) {
        const [status, { refetch }] = createResource(() => props.sessionID, async (id) => {
          try {
            const result = await context.client.rpc(State).status({ sessionID: id }, locationFor(id))
            return (result as { enabled: boolean }).enabled ? 'ON' : 'OFF'
          } catch {
            return 'unavailable'
          }
        })
        onCleanup(context.data.on('server.connected', () => void refetch()))
        onCleanup(context.client.rpc(State).events.on('changed', (event) => {
          if (event.data.sessionID === props.sessionID) void refetch()
        }))
        return <text fg={context.theme.text.muted}>{`hacop ${status() ?? '…'}`}</text>
      },
    })

    const bind = typeof context.options.keybind === 'string' ? context.options.keybind : undefined
    context.keymap.layer(() => ({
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
          if (argument && !['on', 'off', 'status'].includes(argument)) {
            context.ui.toast.show({ message: 'Usage: /hacop [on|off|status]', variant: 'warning' })
            return
          }
          setChanging(true)
          try {
            const rpc = context.client.rpc(State)
            const location = locationFor(id)
            const result = argument === 'status'
              ? await rpc.status({ sessionID: id }, location)
              : await rpc.set({
                sessionID: id,
                ...(argument ? { enabled: argument === 'on' } : {}),
              }, location)
            context.ui.toast.show({ message: `hacop ${(result as { enabled: boolean }).enabled ? 'ON' : 'OFF'}`, variant: 'success' })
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
