# telegram-entities-to-html

Converts [Telegram message entities](https://core.telegram.org/bots/api#messageentity) and
[rich messages](https://core.telegram.org/bots/api#richmessage) to HTML that is safe to show in a help desk, a CRM or a
web page.

- **Safe.** All text and attribute values are escaped. Links keep only known schemes, so `javascript:` never gets into
  an `href`.
- **Correct.** Nested and overlapping entities become properly nested tags; no text is lost or repeated.
- **Complete.** Every entity, text and block type of Bot API 10.5 (2026-11-22). A newer type keeps its text.
- **Small.** No dependencies, works in Node.js and browsers.

## Install

```bash
npm install telegram-entities-to-html
```

It is an ES module with its types included. In Node.js it needs version 22 or later.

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

- `messageToHtml(message, options?)` reads `rich_message`, `text` with `entities`, or `caption` with `caption_entities`,
  whichever the message has. Returns an empty string if it has none.
- `entitiesToHtml(text, entities?, options?)` converts any text and list of entities: a poll question
  (`poll.question`, `poll.question_entities`), a checklist task (`task.text`, `task.text_entities`), a quote
  (`quote.text`, `quote.entities`).
- `richMessageToHtml(richMessage, options?)` converts a rich message.
- `richTextToHtml(richText, options?)` converts a piece of its text, such as an item of `quote.rich_texts`.
- `escapeHtml(text)` escapes text for HTML content and quoted attributes.
- `safeUrl(url)` returns the URL, or `undefined` if its scheme is not `http`, `https`, `ftp`, `mailto`, `tel`, `tg`,
  `ton` or `tonsite`. An address without a scheme gets `http://`.

`options` can have [`elements`](#your-own-tags), which changes the tags, and [`mediaUrl`](#blocks), which gives the
files of a rich message an address.

In a text with entities line breaks stay `\n`: show them with `white-space: pre-wrap`, or replace them with `<br>`. In a
rich message they are `<br>` already, except in code blocks and formulas.

### Output

| Entity | HTML |
|---|---|
| `bold` | `<b class="tg-bold">` |
| `italic` | `<i class="tg-italic">` |
| `underline` | `<u class="tg-underline">` |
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
| `date_time` | `<time class="tg-date-time" datetime="…" data-date-time-format="…">` |
| `hashtag`, `cashtag`, `bot_command` | `<span class="tg-hashtag">`, `tg-cashtag`, `tg-bot-command` |
| `bank_card_number`, `ton_address` | `<span class="tg-bank-card-number">`, `tg-ton-address` |

An unknown entity type leaves its text without a tag. A link with an unsafe address keeps its text and loses its `href`.

The tags look right without a style sheet. The exception is `spoiler`: HTML has no tag for it, so hide the text yourself:

```css
.tg-spoiler:not(:hover) { filter: blur(4px); }
```

If the page drops classes, as help desks do, give the spoiler an inline style: see [Your own tags](#your-own-tags).

### Rich messages

#### Text

Text inside a rich message gets the same tags as the entities above: `url` is rendered as `text_link` and
`email_address` as `email`, and the `elements` option sees them under these names. The rest:

| Text | HTML |
|---|---|
| `subscript`, `superscript`, `marked` | `<sub class="tg-subscript">`, `<sup class="tg-superscript">`, `<mark class="tg-marked">` |
| `mathematical_expression` | `<code class="tg-math">` with the LaTeX source |
| `anchor`, `anchor_link` | `<a class="tg-anchor" id="tg-anchor-…">`, `<a class="tg-anchor-link" href="#tg-anchor-…">` |
| `reference`, `reference_link` | `<span class="tg-reference" id="tg-reference-…">`, `<a class="tg-reference-link" href="#tg-reference-…">` |
| `button` | `<a class="tg-button" href="…">` if it opens a URL, otherwise `<span class="tg-button">` |

#### Blocks

A rich message is a list of blocks, and some of them, such as quotes, lists and `details`, hold blocks of their own. A
block of an unknown type becomes a paragraph with its text. A right-to-left message is wrapped in `<div dir="rtl">`.

| Block | HTML |
|---|---|
| `paragraph`, `heading`, `footer` | `<p class="tg-paragraph">`, `<h1 class="tg-heading">` to `<h6>`, `<footer class="tg-footer">` |
| `pre` | the same as the `pre` entity |
| `mathematical_expression` | `<pre class="tg-math-block">` with the LaTeX source |
| `list` | `<ul class="tg-list">` or `<ol type="…">` with `<li class="tg-list-item">`; checkboxes are `☑` and `☐`; the first paragraph of an item has no `<p>` |
| `blockquote`, `expandable_blockquote`, `pullquote` | `<blockquote class="tg-blockquote">`, `tg-expandable-blockquote`, `tg-pullquote` |
| `table` | `<table class="tg-table">`, also `tg-table-bordered` (with `border="1"`), `tg-table-striped`, `tg-table-compact`; cells are `<td class="tg-table-cell">` or `<th>`, the caption is `<caption class="tg-caption">` |
| `details` | `<details class="tg-details"><summary class="tg-summary">` |
| `divider`, `anchor` | `<hr class="tg-divider">`, `<a class="tg-anchor" id="tg-anchor-…">` |
| `buttons` | `<p class="tg-buttons">` |
| `map` | `<figure class="tg-map">` with `<a class="tg-location">`, a link to OpenStreetMap |
| `photo`, `video`, `animation`, `audio`, `voice_note`, `document` | `<figure class="tg-photo">` and so on |
| `collage`, `slideshow` | `<figure class="tg-collage">`, `<figure class="tg-slideshow">` with a figure for each file |

Credits are `<div class="tg-credit"><cite>`, captions of figures `<figcaption class="tg-caption">`.

A message holds a `file_id`, not an address, so a file is shown as its name or kind:
`<span class="tg-file">[photo]</span>`. Return its address from `mediaUrl` to get an `<img>`, `<video>`, `<audio>` or,
for a document, a link. The address is escaped, but its scheme is not checked.

```ts
messageToHtml(message, {
  mediaUrl: (block) => {
    const fileId = block.photo?.at(-1)?.file_id
    return fileId && myUrls.get(fileId)
  },
})
```

### Your own tags

`elements` chooses what a piece of formatted text is wrapped in, outermost first. Return `defaults` to keep the standard
elements, or an empty array for plain text. Attribute values are escaped for you.

```ts
messageToHtml(message, {
  elements: (formatting, text, defaults) => {
    if (formatting.type === 'spoiler') return [{ tag: 'span', attributes: { style: 'background-color: #ccc' } }]
    if (formatting.type === 'hashtag') return []
    return defaults
  },
})
```

It is not called for the blocks of a rich message (except `pre`), its buttons, anchors and references.

Tag and attribute names are written as they are: never take them from the message. Pass a URL from the message through
`safeUrl`.

## Moving from @qz/telegram-entities-parser

`new EntitiesParser().parse({ message })` becomes `messageToHtml(message)`. Class names are the same. What differs:

- `underline` is `<u>`, not `<span>`;
- text after the last entity and attribute values are escaped;
- an entity inside another one, or crossing its end, no longer repeats text;
- links with an unsafe scheme lose their `href`, and an address without a scheme gets `http://`;
- spaces are removed from `tel:` addresses;
- `date_time`, `bank_card_number`, `ton_address` and rich messages are supported;
- a message without text gives an empty string instead of an error;
- the `elements` option replaces renderer classes;
- there is no `textSanitizer`: text is always escaped.

## Development

The tests are TypeScript that Node.js runs as is, so they need Node.js 22.18 or later.

```bash
pnpm install
pnpm check
```

`test/rich.test.ts` lists every type from `@grammyjs/types`. After an update of that package the type check fails if the
Bot API has a type the library does not know.

Telegram's own examples of rich messages are in the bot [@richtextdemobot](https://t.me/richtextdemobot). Forward one to
your bot to see the message as the Bot API delivers it.

To release, raise `version` and publish a GitHub release with the tag `v<version>`: the `publish` workflow sends it to
npm.

## License

[MIT](LICENSE). The output format comes from
[telegram-entities-parser](https://github.com/quadratz/telegram-entities-parser) by Quadratz.
