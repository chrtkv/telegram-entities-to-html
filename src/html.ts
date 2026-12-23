export interface HtmlElement {
  tag: string
  /** Values are escaped by the library; an attribute with an `undefined` value is left out. */
  attributes?: Record<string, string | undefined>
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

export function openTag({ tag, attributes = {} }: HtmlElement): string {
  const rendered = Object.entries(attributes)
    .map(([name, value]) => value === undefined ? '' : ` ${name}="${escapeHtml(String(value))}"`)
  return `<${tag}${rendered.join('')}>`
}

/** Wraps HTML in elements, the first one outermost. */
export function wrap(elements: HtmlElement[], html: string): string {
  return elements.map(openTag).join('') + html + closeTags(elements)
}

export function closeTags(elements: HtmlElement[]): string {
  return elements.map(({ tag }) => `</${tag}>`).reverse().join('')
}
