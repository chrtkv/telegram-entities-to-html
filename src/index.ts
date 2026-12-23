import { entitiesToHtml } from './entities.ts'
import { richMessageToHtml } from './rich.ts'

import type { MessageEntity } from './entities.ts'
import type { RichMessage, RichOptions } from './rich.ts'

export { entitiesToHtml } from './entities.ts'
export { escapeHtml, safeUrl } from './html.ts'
export { richMessageToHtml, richTextToHtml } from './rich.ts'

export type { MessageEntity } from './entities.ts'
export type { Formatting, Options } from './formatting.ts'
export type { HtmlElement } from './html.ts'
export type {
  RichBlock,
  RichButton,
  RichCaption,
  RichFile,
  RichListItem,
  RichMessage,
  RichOptions,
  RichTableCell,
  RichText,
  RichTextNode,
} from './rich.ts'

/** The parts of a Telegram message that hold its text. */
export interface Message {
  text?: string
  entities?: readonly MessageEntity[]
  caption?: string
  caption_entities?: readonly MessageEntity[]
  rich_message?: RichMessage
}

/**
 * Converts a message to HTML: its rich content, its text or its caption, whichever it has. Returns an empty string if it
 * has none.
 */
export function messageToHtml(message: Message, options?: RichOptions): string {
  if (message.rich_message) return richMessageToHtml(message.rich_message, options)
  return message.text === undefined
    ? entitiesToHtml(message.caption ?? '', message.caption_entities, options)
    : entitiesToHtml(message.text, message.entities, options)
}
