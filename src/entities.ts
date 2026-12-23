import { elementsFor } from './formatting.ts'
import { closeTags, escapeHtml, openTag } from './html.ts'

import type { Formatting, Options } from './formatting.ts'

/** A Telegram message entity. The types of grammY, Telegraf and other Bot API libraries fit it as they are. */
export interface MessageEntity extends Formatting {
  /** Start of the entity, in UTF-16 code units (JavaScript string indexes). */
  offset: number
  /** Length of the entity, in UTF-16 code units. */
  length: number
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
      const elements = elementsFor(entity, covered, options)
      return [{
        start,
        end,
        open: elements.map(openTag).join(''),
        close: closeTags(elements),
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
