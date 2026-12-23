import { elementsFor } from './formatting.ts'
import { escapeHtml, openTag, safeUrl, wrap } from './html.ts'

import type { Formatting, Options } from './formatting.ts'
import type { HtmlElement } from './html.ts'

/** Text of a rich message: a string, a formatted piece, or an array of both. */
export type RichText = string | readonly RichText[] | RichTextNode

export interface RichTextNode extends Formatting {
  text?: RichText
  alternative_text?: string
  expression?: string
  email_address?: string
  phone_number?: string
  username?: string
  name?: string
  anchor_name?: string
  reference_name?: string
  button?: RichButton
}

export interface RichButton {
  text: RichText
  url?: string
}

export interface RichCaption {
  text: RichText
  credit?: RichText
}

export interface RichListItem {
  blocks: readonly RichBlock[]
  has_checkbox?: boolean
  is_checked?: boolean
  value?: number
  type?: string
}

export interface RichTableCell {
  text?: RichText
  is_header?: boolean
  colspan?: number
  rowspan?: number
  align?: string
  valign?: string
}

export interface RichFile {
  file_id: string
  file_name?: string
}

/** A block of a rich message. Which fields it has depends on `type`. */
export interface RichBlock {
  type: string
  text?: RichText
  blocks?: readonly RichBlock[]
  credit?: RichText
  /** A `RichText` in a table, a `RichCaption` in other blocks. */
  caption?: RichText | RichCaption
  size?: number
  language?: string
  expression?: string
  name?: string
  items?: readonly RichListItem[]
  cells?: readonly (readonly RichTableCell[])[]
  is_bordered?: boolean
  is_striped?: boolean
  is_compact?: boolean
  summary?: RichText
  is_open?: boolean
  buttons?: readonly RichButton[]
  location?: { latitude: number, longitude: number }
  zoom?: number
  photo?: readonly RichFile[]
  video?: RichFile
  animation?: RichFile
  audio?: RichFile
  voice_note?: RichFile
  document?: RichFile
}

export interface RichMessage {
  blocks: readonly RichBlock[]
  is_rtl?: boolean
}

export interface RichOptions extends Options {
  /**
   * Returns the address of a media block's file, for example one you have downloaded by its `file_id`. Without an address
   * the file is shown as its name or kind: `[photo]`. The address is escaped but its scheme is not checked.
   */
  mediaUrl?: (block: RichBlock) => string | undefined
}

const element = (tag: string, className: string, html: string, attributes: HtmlElement['attributes'] = {}) =>
  wrap([{ tag, attributes: { class: className, ...attributes } }], html)

function plainText(text: RichText | undefined): string {
  if (text === undefined) return ''
  if (typeof text === 'string') return text
  if (isArray(text)) return text.map(plainText).join('')
  return plainText(text.text ?? text.alternative_text ?? text.expression ?? text.button?.text)
}

// Array.isArray does not narrow readonly arrays.
const isArray = (text: RichText): text is readonly RichText[] => Array.isArray(text)

/** The same formatting under the type name message entities have for it. */
function asFormatting(node: RichTextNode): Formatting {
  switch (node.type) {
    case 'url':
      return { ...node, type: 'text_link' }
    case 'email_address':
      return { ...node, type: 'email', address: node.email_address }
    case 'phone_number':
      return { ...node, address: node.phone_number }
    case 'mention':
      return { ...node, address: node.username }
    default:
      return node
  }
}

// Names come from the message: the prefix keeps them from matching ids of the page the HTML is put in.
const anchorId = (name = '') => `tg-anchor-${name}`
const referenceId = (name = '') => `tg-reference-${name}`

function renderButton(button: RichButton, options: RichOptions): string {
  const text = richTextToHtml(button.text, options)
  return button.url === undefined
    ? element('span', 'tg-button', text)
    : element('a', 'tg-button', text, { href: safeUrl(button.url) })
}

/** Converts the text of a rich message, for example a quote from one (`quote.rich_texts`), to HTML. */
export function richTextToHtml(text: RichText | undefined, options: RichOptions = {}): string {
  return textToHtml(text, options, '<br>')
}

function textToHtml(text: RichText | undefined, options: RichOptions, lineBreak: string): string {
  if (text === undefined) return ''
  if (typeof text === 'string') return escapeHtml(text).replaceAll('\n', lineBreak)
  if (isArray(text)) return text.map(part => textToHtml(part, options, lineBreak)).join('')

  const content = text.expression === undefined
    ? textToHtml(text.text ?? text.alternative_text, options, lineBreak)
    : escapeHtml(text.expression)
  switch (text.type) {
    case 'anchor':
      return element('a', 'tg-anchor', '', { id: anchorId(text.name) })
    case 'anchor_link':
      return element('a', 'tg-anchor-link', content, { href: text.anchor_name ? `#${anchorId(text.anchor_name)}` : '#' })
    case 'reference':
      return element('span', 'tg-reference', content, { id: referenceId(text.name) })
    case 'reference_link':
      return element('a', 'tg-reference-link', content, { href: `#${referenceId(text.reference_name)}` })
    case 'button':
      return text.button ? renderButton(text.button, options) : content
    default:
      return wrap(elementsFor(asFormatting(text), plainText(text), options), content)
  }
}

const creditToHtml = (credit: RichText | undefined, options: RichOptions) =>
  credit === undefined ? '' : element('div', 'tg-credit', `<cite>${richTextToHtml(credit, options)}</cite>`)

function captionToHtml(block: RichBlock, options: RichOptions): string {
  if (block.caption === undefined) return ''
  const { text, credit } = block.caption as RichCaption
  return element('figcaption', 'tg-caption', richTextToHtml(text, options) + creditToHtml(credit, options))
}

function listToHtml(items: readonly RichListItem[], options: RichOptions): string {
  const listType = items[0]?.type
  const html = items.map(({ blocks, has_checkbox, is_checked, value, type }) => {
    const checkbox = has_checkbox ? (is_checked ? '☑ ' : '☐ ') : ''
    // A `<p>` would push the text to the line after the checkbox.
    const [first, ...rest] = blocks
    const content = first?.type === 'paragraph'
      ? richTextToHtml(first.text, options) + blocksToHtml(rest, options)
      : blocksToHtml(blocks, options)
    return element('li', 'tg-list-item', checkbox + content, {
      value: value?.toString(),
      type: type === listType ? undefined : type,
    })
  })
  return element(items.some(({ value }) => value !== undefined) ? 'ol' : 'ul', 'tg-list', html.join(''), { type: listType })
}

const span = (count: number | undefined) => count !== undefined && count > 1 ? String(count) : undefined

function tableToHtml(block: RichBlock, options: RichOptions): string {
  const rows = (block.cells ?? []).map((row) => {
    const cells = row.map(cell =>
      element(cell.is_header ? 'th' : 'td', 'tg-table-cell', richTextToHtml(cell.text, options), {
        colspan: span(cell.colspan),
        rowspan: span(cell.rowspan),
        align: cell.align,
        valign: cell.valign,
      }))
    return `<tr>${cells.join('')}</tr>`
  })
  const className = [
    'tg-table',
    block.is_bordered && 'tg-table-bordered',
    block.is_striped && 'tg-table-striped',
    block.is_compact && 'tg-table-compact',
  ].filter(Boolean).join(' ')
  const caption = block.caption === undefined
    ? ''
    : element('caption', 'tg-caption', richTextToHtml(block.caption as RichText, options))
  return element('table', className, `${caption}<tbody>${rows.join('')}</tbody>`, {
    border: block.is_bordered ? '1' : undefined,
  })
}

const MEDIA_TAGS: Record<string, string> = { video: 'video', animation: 'video', audio: 'audio', voice_note: 'audio' }

function mediaToHtml(block: RichBlock, file: RichFile | undefined, options: RichOptions): string {
  const url = options.mediaUrl?.(block)
  const label = escapeHtml(file?.file_name ?? `[${block.type.replace(/_/g, ' ')}]`)
  const tag = MEDIA_TAGS[block.type]

  let html = element('span', 'tg-file', label)
  if (url !== undefined) {
    if (block.type === 'photo') html = openTag({ tag: 'img', attributes: { src: url, alt: '' } })
    else if (tag) html = wrap([{ tag, attributes: { src: url, controls: '' } }], '')
    else html = element('a', 'tg-file', label, { href: url })
  }
  return element('figure', `tg-${block.type.replace(/_/g, '-')}`, html + captionToHtml(block, options))
}

function mapToHtml(block: RichBlock, options: RichOptions): string {
  const { latitude, longitude } = block.location ?? {}
  const place = `${latitude}, ${longitude}`
  const href = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=${block.zoom ?? 14}/${latitude}/${longitude}`
  return element('figure', 'tg-map', element('a', 'tg-location', escapeHtml(place), { href }) + captionToHtml(block, options))
}

function blockToHtml(block: RichBlock, options: RichOptions): string {
  const text = () => richTextToHtml(block.text, options)
  const blocks = () => blocksToHtml(block.blocks ?? [], options)
  const credit = () => creditToHtml(block.credit, options)

  switch (block.type) {
    case 'paragraph':
      return element('p', 'tg-paragraph', text())
    case 'heading':
      return element(`h${Math.min(6, Math.max(1, Math.trunc(Number(block.size)) || 1))}`, 'tg-heading', text())
    case 'pre':
      return wrap(elementsFor({ type: 'pre', language: block.language }, plainText(block.text), options), textToHtml(block.text, options, '\n'))
    case 'footer':
      return element('footer', 'tg-footer', text())
    case 'divider':
      return openTag({ tag: 'hr', attributes: { class: 'tg-divider' } })
    case 'mathematical_expression':
      return element('pre', 'tg-math-block', escapeHtml(block.expression ?? ''))
    case 'anchor':
      return element('a', 'tg-anchor', '', { id: anchorId(block.name) })
    case 'list':
      return listToHtml(block.items ?? [], options)
    case 'blockquote':
      return element('blockquote', 'tg-blockquote', blocks() + credit())
    case 'expandable_blockquote':
      return element('blockquote', 'tg-expandable-blockquote', blocks() + credit())
    case 'pullquote':
      return element('blockquote', 'tg-pullquote', text() + credit())
    case 'collage':
    case 'slideshow':
      return element('figure', `tg-${block.type}`, blocks() + captionToHtml(block, options))
    case 'table':
      return tableToHtml(block, options)
    case 'details':
      return element('details', 'tg-details', element('summary', 'tg-summary', richTextToHtml(block.summary, options)) + blocks(), {
        open: block.is_open ? '' : undefined,
      })
    case 'map':
      return mapToHtml(block, options)
    case 'photo':
      return mediaToHtml(block, undefined, options)
    case 'video':
    case 'animation':
    case 'audio':
    case 'voice_note':
    case 'document':
      return mediaToHtml(block, block[block.type], options)
    case 'buttons':
      return element('p', 'tg-buttons', (block.buttons ?? []).map(button => renderButton(button, options)).join(' '))
    default:
      // A block newer than this version: show the text it has.
      return (block.text === undefined ? '' : element('p', 'tg-paragraph', text())) + blocks()
  }
}

const blocksToHtml = (blocks: readonly RichBlock[], options: RichOptions) =>
  blocks.map(block => blockToHtml(block, options)).join('')

/** Converts a rich message (`message.rich_message`) to HTML. Everything that comes from the message is escaped. */
export function richMessageToHtml(message: RichMessage, options: RichOptions = {}): string {
  const html = blocksToHtml(message.blocks, options)
  return message.is_rtl ? wrap([{ tag: 'div', attributes: { dir: 'rtl' } }], html) : html
}
