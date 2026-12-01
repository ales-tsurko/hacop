import { measureEditText, TextRenderable, type RenderContext, type StyledText } from '@opentui/core'
import type { presentationRows } from './presentation.mjs'
import { originalSelection, reflowRows } from './reflow.mjs'

type Rows = ReturnType<typeof presentationRows>['rows']
type Span = Rows[number]['spans'][number]

export class ReflowRenderable extends TextRenderable {
  private layout?: ReturnType<typeof reflowRows>
  private display = ''
  private previousWidth = 0
  private previousWidthMethod?: RenderContext['widthMethod']

  constructor(
    renderer: RenderContext,
    private source: string,
    private rows: Rows,
    private style: (spans: Span[]) => StyledText,
  ) {
    super(renderer, {
      content: style(rows.flatMap(({ spans }) => spans)),
      width: '100%',
      wrapMode: 'word',
      flexShrink: 0,
      selectable: true,
    })
  }

  protected override onResize(width: number, height: number) {
    super.onResize(width, height)
    const widthMethod = this.ctx.widthMethod
    if (width <= 0 || (this.previousWidth === width && this.previousWidthMethod === widthMethod)) return
    this.previousWidth = width
    this.previousWidthMethod = widthMethod
    this.layout = reflowRows(this.rows, width, this.measure)
    this.display = this.layout.spans.map((span) => span.text).join('')
    this.content = this.style(this.layout.spans)
  }

  private measure = (value: string) => measureEditText(value, { widthMethod: this.ctx.widthMethod })

  override getSelectedText() {
    const selection = this.getSelection()
    if (!selection || !this.layout?.edits.length) return super.getSelectedText()
    return originalSelection(this.source, this.display, this.layout.edits, selection, this.measure)
  }
}
