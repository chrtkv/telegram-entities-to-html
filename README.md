# telegram-entities-to-html

Converts [Telegram message entities](https://core.telegram.org/bots/api#messageentity) to HTML that is safe to show in
a help desk, a CRM or a web page.

- **Safe.** All text and attribute values are escaped. Links keep only known schemes, so `javascript:` never gets into
  an `href`.
- **Correct.** Nested and overlapping entities become properly nested tags; no text is lost or repeated.
- **Small.** No dependencies, one file, works in Node.js and browsers.

## Install

Until the first npm release, install the package attached to a
[GitHub release](https://github.com/chrtkv/telegram-entities-to-html/releases):

```bash
npm install https://github.com/chrtkv/telegram-entities-to-html/releases/download/v0.1.0/telegram-entities-to-html-0.1.0.tgz
```

## Usage

```ts
import { messageToHtml } from 'telegram-entities-to-html'

bot.on('message', (ctx) => {
  const html = messageToHtml(ctx.message)
})
```

```ts
messageToHtml({
  text: 'Hello, world <3',
  entities: [{ type: 'bold', offset: 7, length: 5 }],
})
// Hello, <b class="tg-bold">world</b> &lt;3
```

### API

- `messageToHtml(message, options?)` reads `text` with `entities`, or `caption` with `caption_entities` if the message
  has no text. Returns an empty string if it has neither.
- `entitiesToHtml(text, entities?, options?)` does the same for any text and list of entities.
- `escapeHtml(text)` escapes text for HTML content and quoted attributes.
- `safeUrl(url)` returns the URL, or `undefined` if its scheme is not `http`, `https`, `ftp`, `mailto`, `tel`, `tg`,
  `ton` or `tonsite`. An address without a scheme gets `http://`.

Line breaks stay `\n`. Show them with `white-space: pre-wrap`, or replace them with `<br>`.

### Output

| Entity | HTML |
|---|---|
| `bold` | `<b class="tg-bold">` |
| `italic` | `<i class="tg-italic">` |
| `underline` | `<span class="tg-underline">` |
| `strikethrough` | `<del class="tg-strikethrough">` |
| `spoiler` | `<span class="tg-spoiler">` |
| `code` | `<code class="tg-code">` |
| `pre` | `<pre class="tg-pre">` |
| `pre` with a language | `<pre class="tg-pre-code"><code class="language-…">` |
| `blockquote` | `<blockquote class="tg-blockquote">` |
| `expandable_blockquote` | `<blockquote class="tg-expandable-blockquote">` |
| `text_link` | `<a class="tg-text-link" href="…">` |
| `url` | `<a class="tg-url" href="…">` |
| `email` | `<a class="tg-email" href="mailto:…">` |
| `phone_number` | `<a class="tg-phone-number" href="tel:…">` |
| `mention` | `<a class="tg-mention" href="https://t.me/…">` |
| `text_mention` | `<a class="tg-text-mention" href="tg://user?id=…">`, or `https://t.me/…` if the user has a username |
| `custom_emoji` | `<span class="tg-custom-emoji" data-custom-emoji-id="…">` |
| `date_time` | `<time class="tg-date-time" datetime="…">` |
| `hashtag`, `cashtag`, `bot_command` | `<span class="tg-hashtag">`, `tg-cashtag`, `tg-bot-command` |

An unknown entity type leaves its text without a tag. A link with an unsafe address keeps its text and loses its `href`.

### Your own tags

`elements` chooses what an entity is wrapped in, outermost first. Return `defaults` to keep the standard elements, or an
empty array for plain text. Attribute values are escaped for you.

```ts
messageToHtml(message, {
  elements: (entity, text, defaults) => {
    if (entity.type === 'underline') return [{ tag: 'u' }]
    if (entity.type === 'hashtag') return []
    return defaults
  },
})
```

Tag and attribute names are written as they are: never take them from the message. Pass a URL from the message through
`safeUrl`.

## Moving from @qz/telegram-entities-parser

`new EntitiesParser().parse({ message })` becomes `messageToHtml(message)`. Tags and class names are the same. What
differs:

- text after the last entity and attribute values are escaped;
- an entity inside another one, or crossing its end, no longer repeats text;
- links with an unsafe scheme lose their `href`, and an address without a scheme gets `http://`;
- spaces are removed from `tel:` addresses;
- `date_time` is supported;
- a message without text gives an empty string instead of an error;
- the `elements` option replaces renderer classes.

## Development

The tests are TypeScript that Node.js runs as is, so they need Node.js 22.18 or later.

```bash
pnpm install
pnpm check
```

## License

[MIT](LICENSE). The output format comes from
[telegram-entities-parser](https://github.com/quadratz/telegram-entities-parser) by Quadratz.
