/** A Telegram message entity. The types of grammY, Telegraf and other Bot API libraries fit it as they are. */
export interface MessageEntity {
  type: string
  /** Start of the entity, in UTF-16 code units (JavaScript string indexes). */
  offset: number
  /** Length of the entity, in UTF-16 code units. */
  length: number
  /** `text_link` only. */
  url?: string
  /** `pre` only. */
  language?: string
  /** `text_mention` only. */
  user?: { id: number, username?: string }
  /** `custom_emoji` only. */
  custom_emoji_id?: string
  /** `date_time` only. */
  unix_time?: number
}

/** The part of a Telegram message that holds its text. */
export interface Message {
  text?: string
  entities?: readonly MessageEntity[]
  caption?: string
  caption_entities?: readonly MessageEntity[]
}

export interface HtmlElement {
  tag: string
  /** Values are escaped by the library; an attribute with an `undefined` value is left out. */
  attributes?: Record<string, string | undefined>
}

export interface Options {
  /**
   * Chooses the elements an entity is wrapped in, outermost first. Return `defaults` to keep the standard ones or an
   * empty array for plain text. Tag and attribute names are written as they are, so never take them from the message;
   * pass a URL from the message through `safeUrl`.
   */
  elements?: (entity: MessageEntity, text: string, defaults: HtmlElement[]) => HtmlElement[]
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  '\'': '&#x27;',
}

/** Escapes text for use in HTML content and in quoted attribute values. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, char => ESCAPES[char] as string)
}

const SAFE_SCHEMES = new Set(['http', 'https', 'ftp', 'mailto', 'tel', 'tg', 'ton', 'tonsite'])

/**
 * Returns the URL if a browser may follow it, `undefined` if its scheme can run code or is unknown (`javascript:`,
 * `data:`). An address without a scheme (`example.com/page`) gets `http://`, as Telegram itself opens it.
 */
export function safeUrl(url: string): string | undefined {
  const cleaned = url.trim()
  if (!cleaned) return undefined

  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(cleaned)?.[1]?.toLowerCase()
  if (scheme && SAFE_SCHEMES.has(scheme)) return cleaned

  // "example.com:8080" has a port; any other colon before the path may be a scheme in disguise ("java\nscript:").
  const hasPort = /^[^/?#:]+:\d+(?:[/?#]|$)/.test(cleaned)
  const beforePath = cleaned.split(/[/?#]/, 1)[0] as string
  if (beforePath.includes(':') && !hasPort) return undefined

  return `http://${cleaned.replace(/^[/\\]+/, '')}`
}

const SIMPLE_ELEMENTS: Record<string, [tag: string, className: string]> = {
  blockquote: ['blockquote', 'tg-blockquote'],
  bold: ['b', 'tg-bold'],
  bot_command: ['span', 'tg-bot-command'],
  cashtag: ['span', 'tg-cashtag'],
  code: ['code', 'tg-code'],
  expandable_blockquote: ['blockquote', 'tg-expandable-blockquote'],
  hashtag: ['span', 'tg-hashtag'],
  italic: ['i', 'tg-italic'],
  spoiler: ['span', 'tg-spoiler'],
  strikethrough: ['del', 'tg-strikethrough'],
  underline: ['span', 'tg-underline'],
}

const link = (className: string, href: string | undefined): HtmlElement[] =>
  [{ tag: 'a', attributes: { class: className, href } }]

const usernameUrl = (username: string) => `https://t.me/${username}`

function isoDate(unixTime: number | undefined): string | undefined {
  const date = new Date((unixTime ?? NaN) * 1000)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

function defaultElements(entity: MessageEntity, text: string): HtmlElement[] {
  switch (entity.type) {
    case 'custom_emoji':
      return [{
        tag: 'span',
        attributes: { 'class': 'tg-custom-emoji', 'data-custom-emoji-id': entity.custom_emoji_id },
      }]
    case 'date_time':
      return [{ tag: 'time', attributes: { class: 'tg-date-time', datetime: isoDate(entity.unix_time) } }]
    case 'email':
      return link('tg-email', `mailto:${text}`)
    case 'mention':
      return link('tg-mention', usernameUrl(text.replace(/^@/, '')))
    case 'phone_number':
      return link('tg-phone-number', `tel:${text.replace(/\s/g, '')}`)
    case 'pre':
      return entity.language
        ? [
            { tag: 'pre', attributes: { class: 'tg-pre-code' } },
            // The sender chooses the language: a space in it must not add class names of their choice.
            { tag: 'code', attributes: { class: `language-${entity.language.trim().replace(/\s+/g, '-')}` } },
          ]
        : [{ tag: 'pre', attributes: { class: 'tg-pre' } }]
    case 'text_link':
      return link('tg-text-link', safeUrl(entity.url ?? ''))
    case 'text_mention':
      return link('tg-text-mention', entity.user?.username
        ? usernameUrl(entity.user.username)
        : entity.user && `tg://user?id=${entity.user.id}`)
    case 'url':
      return link('tg-url', safeUrl(text))
    default: {
      const simple = Object.hasOwn(SIMPLE_ELEMENTS, entity.type) ? SIMPLE_ELEMENTS[entity.type] : undefined
      return simple ? [{ tag: simple[0], attributes: { class: simple[1] } }] : []
    }
  }
}

function openTag({ tag, attributes = {} }: HtmlElement): string {
  const rendered = Object.entries(attributes)
    .map(([name, value]) => value === undefined ? '' : ` ${name}="${escapeHtml(String(value))}"`)
  return `<${tag}${rendered.join('')}>`
}

interface Range {
  start: number
  end: number
  open: string
  close: string
}

/**
 * Converts text with Telegram entities to HTML. Everything that comes from the message is escaped, and the tags are
 * always properly nested: an entity that crosses the end of another one is closed there and opened again.
 */
export function entitiesToHtml(text: string, entities: readonly MessageEntity[] = [], options: Options = {}): string {
  const ranges = entities
    .flatMap((entity): Range[] => {
      const start = Math.max(0, entity.offset)
      const end = Math.min(text.length, entity.offset + entity.length)
      if (!(start < end)) return []
      const covered = text.slice(start, end)
      const defaults = defaultElements(entity, covered)
      const elements = options.elements?.(entity, covered, defaults) ?? defaults
      return [{
        start,
        end,
        open: elements.map(openTag).join(''),
        close: elements.map(({ tag }) => `</${tag}>`).reverse().join(''),
      }]
    })
    // The longer entity goes outside; equal ones keep the order Telegram sent them in (the sort is stable).
    .sort((a, b) => a.start - b.start || b.end - a.end)

  const boundaries = [...new Set(ranges.flatMap(({ start, end }) => [start, end]))].sort((a, b) => a - b)

  let html = ''
  let position = 0
  let next = 0
  const opened: Range[] = []

  for (const boundary of boundaries) {
    html += escapeHtml(text.slice(position, boundary))
    position = boundary

    const firstEnded = opened.findIndex(({ end }) => end === boundary)
    if (firstEnded !== -1) {
      const closed = opened.splice(firstEnded)
      html += closed.map(({ close }) => close).reverse().join('')
      for (const range of closed) {
        if (range.end === boundary) continue
        html += range.open
        opened.push(range)
      }
    }

    for (let range = ranges[next]; range?.start === boundary; range = ranges[++next]) {
      html += range.open
      opened.push(range)
    }
  }

  return html + escapeHtml(text.slice(position))
}

/** Converts a message's text, or its caption if there is no text, to HTML. Returns an empty string if it has neither. */
export function messageToHtml(message: Message, options?: Options): string {
  return message.text === undefined
    ? entitiesToHtml(message.caption ?? '', message.caption_entities, options)
    : entitiesToHtml(message.text, message.entities, options)
}
