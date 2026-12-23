import { safeUrl } from './html.ts'

import type { HtmlElement } from './html.ts'

/** What a piece of text is: the fields a message entity and a rich text have in common. */
export interface Formatting {
  type: string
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
  /** `date_time` only. */
  date_time_format?: string
  /** `email`, `phone_number` and `mention` of a rich message: what the link leads to, as the text may differ. */
  address?: string
}

export interface Options {
  /**
   * Chooses the elements a piece of formatted text is wrapped in, outermost first. Return `defaults` to keep the
   * standard ones or an empty array for plain text. Tag and attribute names are written as they are, so never take them
   * from the message; pass a URL from the message through `safeUrl`.
   */
  elements?: (formatting: Formatting, text: string, defaults: HtmlElement[]) => HtmlElement[]
}

const SIMPLE_ELEMENTS: Record<string, [tag: string, className: string]> = {
  bank_card_number: ['span', 'tg-bank-card-number'],
  blockquote: ['blockquote', 'tg-blockquote'],
  bold: ['b', 'tg-bold'],
  bot_command: ['span', 'tg-bot-command'],
  cashtag: ['span', 'tg-cashtag'],
  code: ['code', 'tg-code'],
  expandable_blockquote: ['blockquote', 'tg-expandable-blockquote'],
  hashtag: ['span', 'tg-hashtag'],
  italic: ['i', 'tg-italic'],
  marked: ['mark', 'tg-marked'],
  mathematical_expression: ['code', 'tg-math'],
  spoiler: ['span', 'tg-spoiler'],
  strikethrough: ['del', 'tg-strikethrough'],
  subscript: ['sub', 'tg-subscript'],
  superscript: ['sup', 'tg-superscript'],
  ton_address: ['span', 'tg-ton-address'],
  underline: ['span', 'tg-underline'],
}

const link = (className: string, href: string | undefined): HtmlElement[] =>
  [{ tag: 'a', attributes: { class: className, href } }]

const usernameUrl = (username: string) => `https://t.me/${username}`

function isoDate(unixTime: number | undefined): string | undefined {
  const date = new Date((unixTime ?? NaN) * 1000)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

function defaultElements(entity: Formatting, text: string): HtmlElement[] {
  const address = entity.address ?? text
  switch (entity.type) {
    case 'custom_emoji':
      return [{
        tag: 'span',
        attributes: { 'class': 'tg-custom-emoji', 'data-custom-emoji-id': entity.custom_emoji_id },
      }]
    case 'date_time':
      return [{
        tag: 'time',
        attributes: {
          'class': 'tg-date-time',
          'datetime': isoDate(entity.unix_time),
          'data-date-time-format': entity.date_time_format,
        },
      }]
    case 'email':
      return link('tg-email', `mailto:${address}`)
    case 'mention':
      return link('tg-mention', usernameUrl(address.replace(/^@/, '')))
    case 'phone_number':
      return link('tg-phone-number', `tel:${address.replace(/\s/g, '')}`)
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

/** The elements for a piece of formatted text, after the caller's `elements` option. */
export function elementsFor(formatting: Formatting, text: string, options: Options): HtmlElement[] {
  const defaults = defaultElements(formatting, text)
  return options.elements?.(formatting, text, defaults) ?? defaults
}
