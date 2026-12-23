import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { entitiesToHtml, messageToHtml, richMessageToHtml, richTextToHtml } from '../src/index.ts'

import type { MessageEntity } from '../src/index.ts'
import type * as Telegram from '@grammyjs/types'

type Cases<Node extends { type: string }> = { [Type in Node['type']]: [node: Extract<Node, { type: Type }>, html: string] }

const user = { id: 5, is_bot: false, first_name: 'Ann' }
const file = { file_id: 'f', file_unique_id: 'u' }
const video = { ...file, width: 1, height: 1, duration: 1 }
const caption = { text: 'c', credit: 'me' }
const credit = '<div class="tg-credit"><cite>me</cite></div>'
const figcaption = `<figcaption class="tg-caption">c${credit}</figcaption>`

// A type that Telegram adds breaks the type check here after an update of @grammyjs/types: add it to the library too.
const texts: Cases<Exclude<Telegram.RichText, string | Telegram.RichText[]>> = {
  bold: [{ type: 'bold', text: 'x' }, '<b class="tg-bold">x</b>'],
  italic: [{ type: 'italic', text: 'x' }, '<i class="tg-italic">x</i>'],
  underline: [{ type: 'underline', text: 'x' }, '<u class="tg-underline">x</u>'],
  strikethrough: [{ type: 'strikethrough', text: 'x' }, '<del class="tg-strikethrough">x</del>'],
  spoiler: [{ type: 'spoiler', text: 'x' }, '<span class="tg-spoiler">x</span>'],
  date_time: [{ type: 'date_time', text: 'x', unix_time: 0, date_time_format: 'wDT' }, '<time class="tg-date-time" datetime="1970-01-01T00:00:00.000Z" data-date-time-format="wDT">x</time>'],
  text_mention: [{ type: 'text_mention', text: 'x', user }, '<a class="tg-text-mention" href="tg://user?id=5">x</a>'],
  subscript: [{ type: 'subscript', text: 'x' }, '<sub class="tg-subscript">x</sub>'],
  superscript: [{ type: 'superscript', text: 'x' }, '<sup class="tg-superscript">x</sup>'],
  marked: [{ type: 'marked', text: 'x' }, '<mark class="tg-marked">x</mark>'],
  code: [{ type: 'code', text: 'x' }, '<code class="tg-code">x</code>'],
  custom_emoji: [{ type: 'custom_emoji', custom_emoji_id: '7', alternative_text: '👍' }, '<span class="tg-custom-emoji" data-custom-emoji-id="7">👍</span>'],
  mathematical_expression: [{ type: 'mathematical_expression', expression: 'a<b' }, '<code class="tg-math">a&lt;b</code>'],
  url: [{ type: 'url', text: 'x', url: 'a.co' }, '<a class="tg-text-link" href="http://a.co">x</a>'],
  email_address: [{ type: 'email_address', text: 'x', email_address: 'user@example.com' }, '<a class="tg-email" href="mailto:user@example.com">x</a>'],
  phone_number: [{ type: 'phone_number', text: 'x', phone_number: '+1 2' }, '<a class="tg-phone-number" href="tel:+12">x</a>'],
  bank_card_number: [{ type: 'bank_card_number', text: 'x', bank_card_number: '1' }, '<span class="tg-bank-card-number">x</span>'],
  ton_address: [{ type: 'ton_address', text: 'x', address: 'a' }, '<span class="tg-ton-address">x</span>'],
  mention: [{ type: 'mention', text: 'x', username: 'durov' }, '<a class="tg-mention" href="https://t.me/durov">x</a>'],
  hashtag: [{ type: 'hashtag', text: '#x', hashtag: 'x' }, '<span class="tg-hashtag">#x</span>'],
  cashtag: [{ type: 'cashtag', text: '$X', cashtag: 'X' }, '<span class="tg-cashtag">$X</span>'],
  bot_command: [{ type: 'bot_command', text: '/x', bot_command: 'x' }, '<span class="tg-bot-command">/x</span>'],
  button: [{ type: 'button', button: { text: 'x', url: 'https://a.co' } }, '<a class="tg-button" href="https://a.co">x</a>'],
  anchor: [{ type: 'anchor', name: 'n' }, '<a class="tg-anchor" id="tg-anchor-n"></a>'],
  anchor_link: [{ type: 'anchor_link', text: 'x', anchor_name: 'n' }, '<a class="tg-anchor-link" href="#tg-anchor-n">x</a>'],
  reference: [{ type: 'reference', text: 'x', name: 'n' }, '<span class="tg-reference" id="tg-reference-n">x</span>'],
  reference_link: [{ type: 'reference_link', text: 'x', reference_name: 'n' }, '<a class="tg-reference-link" href="#tg-reference-n">x</a>'],
}

const paragraph = (text: Telegram.RichText): Telegram.RichBlock => ({ type: 'paragraph', text })
const p = '<p class="tg-paragraph">x</p>'

const blocks: Cases<Telegram.RichBlock> = {
  paragraph: [{ type: 'paragraph', text: ['x', { type: 'bold', text: ['y', { type: 'italic', text: 'z' }] }] }, '<p class="tg-paragraph">x<b class="tg-bold">y<i class="tg-italic">z</i></b></p>'],
  heading: [{ type: 'heading', text: 'x', size: 3 }, '<h3 class="tg-heading">x</h3>'],
  pre: [{ type: 'pre', text: 'x', language: 'js' }, '<pre class="tg-pre-code"><code class="language-js">x</code></pre>'],
  footer: [{ type: 'footer', text: 'x' }, '<footer class="tg-footer">x</footer>'],
  divider: [{ type: 'divider' }, '<hr class="tg-divider">'],
  mathematical_expression: [{ type: 'mathematical_expression', expression: 'a<b' }, '<pre class="tg-math-block">a&lt;b</pre>'],
  anchor: [{ type: 'anchor', name: 'n' }, '<a class="tg-anchor" id="tg-anchor-n"></a>'],
  list: [{ type: 'list', items: [{ label: '•', blocks: [paragraph('x')] }] }, '<ul class="tg-list"><li class="tg-list-item">x</li></ul>'],
  blockquote: [{ type: 'blockquote', blocks: [paragraph('x')], credit: 'me' }, `<blockquote class="tg-blockquote">${p}${credit}</blockquote>`],
  expandable_blockquote: [{ type: 'expandable_blockquote', blocks: [paragraph('x')], credit: 'me' }, `<blockquote class="tg-expandable-blockquote">${p}${credit}</blockquote>`],
  pullquote: [{ type: 'pullquote', text: 'x', credit: 'me' }, `<blockquote class="tg-pullquote">x${credit}</blockquote>`],
  collage: [{ type: 'collage', blocks: [{ type: 'photo', photo: [] }], caption }, `<figure class="tg-collage"><figure class="tg-photo"><span class="tg-file">[photo]</span></figure>${figcaption}</figure>`],
  slideshow: [{ type: 'slideshow', blocks: [], caption }, `<figure class="tg-slideshow">${figcaption}</figure>`],
  table: [{ type: 'table', cells: [[{ text: 'x', align: 'left', valign: 'top' }]] }, '<table class="tg-table"><tbody><tr><td class="tg-table-cell" align="left" valign="top">x</td></tr></tbody></table>'],
  details: [{ type: 'details', summary: 's', blocks: [paragraph('x')] }, `<details class="tg-details"><summary class="tg-summary">s</summary>${p}</details>`],
  map: [{ type: 'map', location: { latitude: 41.9, longitude: 12.5, horizontal_accuracy: 0 }, zoom: 5, width: 1, height: 1, caption }, '<figure class="tg-map"><a class="tg-location" href="https://www.openstreetmap.org/?mlat=41.9&amp;mlon=12.5#map=5/41.9/12.5">'
  + `41.9, 12.5</a>${figcaption}</figure>`],
  photo: [{ type: 'photo', photo: [], caption }, `<figure class="tg-photo"><span class="tg-file">[photo]</span>${figcaption}</figure>`],
  video: [{ type: 'video', video }, '<figure class="tg-video"><span class="tg-file">[video]</span></figure>'],
  animation: [{ type: 'animation', animation: video }, '<figure class="tg-animation"><span class="tg-file">[animation]</span></figure>'],
  audio: [{ type: 'audio', audio: { ...file, duration: 1, file_name: '<a>.mp3' } }, '<figure class="tg-audio"><span class="tg-file">&lt;a&gt;.mp3</span></figure>'],
  voice_note: [{ type: 'voice_note', voice_note: { ...file, duration: 1 } }, '<figure class="tg-voice-note"><span class="tg-file">[voice note]</span></figure>'],
  document: [{ type: 'document', document: { ...file, file_name: 'a.pdf' } }, '<figure class="tg-document"><span class="tg-file">a.pdf</span></figure>'],
  buttons: [{ type: 'buttons', buttons: [{ text: 'x', callback_data: 'd' }, { text: 'y', url: 'https://a.co' }] }, '<p class="tg-buttons"><span class="tg-button">x</span> <a class="tg-button" href="https://a.co">y</a></p>'],
  thinking: [{ type: 'thinking', text: 'x' }, p],
}

const entities = {
  bank_card_number: '<span class="tg-bank-card-number">x</span>',
  ton_address: '<span class="tg-ton-address">x</span>',
}

const known: Record<Telegram.MessageEntity['type'], true> = {
  mention: true,
  hashtag: true,
  cashtag: true,
  bot_command: true,
  url: true,
  email: true,
  phone_number: true,
  bank_card_number: true,
  ton_address: true,
  bold: true,
  italic: true,
  underline: true,
  strikethrough: true,
  spoiler: true,
  blockquote: true,
  expandable_blockquote: true,
  code: true,
  pre: true,
  text_link: true,
  text_mention: true,
  custom_emoji: true,
  date_time: true,
}

const render = (block: Telegram.RichBlock) => richMessageToHtml({ blocks: [block] })

describe('rich messages', () => {
  for (const [type, [node, html]] of Object.entries(texts))
    it(`text ${type}`, () => assert.equal(richTextToHtml(node), html))

  for (const [type, [block, html]] of Object.entries(blocks))
    it(`block ${type}`, () => assert.equal(render(block), html))

  it('joins blocks and marks right-to-left messages', () => {
    const message = { blocks: [paragraph('x'), paragraph('x')] }
    assert.equal(richMessageToHtml(message), p + p)
    assert.equal(richMessageToHtml({ ...message, is_rtl: true }), `<div dir="rtl">${p}${p}</div>`)
    assert.equal(messageToHtml({ rich_message: message }), p + p)
  })

  it('renders ordered lists', () => {
    const item = { label: '', blocks: [paragraph('x')] }
    assert.equal(
      render({ type: 'list', items: [{ ...item, value: 3, type: 'a' }, { ...item, value: 4, type: 'a' }, { ...item, value: 5, type: 'I' }] }),
      '<ol class="tg-list" type="a"><li class="tg-list-item" value="3">x</li><li class="tg-list-item" value="4">x</li>'
      + '<li class="tg-list-item" value="5" type="I">x</li></ol>',
    )
  })

  it('keeps the first paragraph of a list item on the line of its checkbox', () => {
    const nested: Telegram.RichBlock = { type: 'list', items: [{ label: '', blocks: [paragraph('y')] }] }
    assert.equal(
      render({ type: 'list', items: [
        { label: '', blocks: [paragraph('x'), paragraph('x'), nested], has_checkbox: true, is_checked: true },
        { label: '', blocks: [nested, paragraph('x')], has_checkbox: true },
        { label: '', blocks: [] },
      ] }),
      `<ul class="tg-list"><li class="tg-list-item">☑ x${p}<ul class="tg-list"><li class="tg-list-item">y</li></ul></li>`
      + `<li class="tg-list-item">☐ <ul class="tg-list"><li class="tg-list-item">y</li></ul>${p}</li><li class="tg-list-item"></li></ul>`,
    )
  })

  it('turns line breaks into <br>, except in code blocks and formulas', () => {
    assert.equal(render(paragraph(['a\nb', { type: 'bold', text: 'c\nd' }])), '<p class="tg-paragraph">a<br>b<b class="tg-bold">c<br>d</b></p>')
    assert.equal(render({ type: 'pre', text: ['a\n', { type: 'bold', text: 'b\nc' }] }), '<pre class="tg-pre">a\n<b class="tg-bold">b\nc</b></pre>')
    assert.equal(render({ type: 'mathematical_expression', expression: 'a\nb' }), '<pre class="tg-math-block">a\nb</pre>')
    assert.equal(richTextToHtml({ type: 'mathematical_expression', expression: 'a\nb' }), '<code class="tg-math">a\nb</code>')
  })

  it('renders table headers, spans, styles and the caption', () => {
    assert.equal(
      render({
        type: 'table',
        cells: [[{ text: 'x', is_header: true, colspan: 2, rowspan: 3, align: 'center', valign: 'middle' }], [{ align: 'left', valign: 'top' }]],
        is_bordered: true,
        is_striped: true,
        is_compact: true,
        caption: { type: 'bold', text: 'c' },
      }),
      '<table class="tg-table tg-table-bordered tg-table-striped tg-table-compact" border="1"><caption class="tg-caption"><b class="tg-bold">c</b></caption>'
      + '<tbody><tr><th class="tg-table-cell" colspan="2" rowspan="3" align="center" valign="middle">x</th></tr>'
      + '<tr><td class="tg-table-cell" align="left" valign="top"></td></tr></tbody></table>',
    )
  })

  it('opens details that are open and links an empty anchor to the top', () => {
    assert.match(render({ type: 'details', summary: 's', blocks: [], is_open: true }), /^<details class="tg-details" open="">/)
    assert.equal(richTextToHtml({ type: 'anchor_link', text: 'x', anchor_name: '' }), '<a class="tg-anchor-link" href="#">x</a>')
  })

  it('uses the addresses mediaUrl returns', () => {
    const urls = (block: Telegram.RichBlock) => richMessageToHtml({ blocks: [block] }, { mediaUrl: ({ type }) => `/f?a&${type}` })
    assert.equal(urls({ type: 'photo', photo: [] }), '<figure class="tg-photo"><img src="/f?a&amp;photo" alt=""></figure>')
    assert.equal(urls({ type: 'video', video }), '<figure class="tg-video"><video src="/f?a&amp;video" controls=""></video></figure>')
    assert.equal(urls({ type: 'animation', animation: video }), '<figure class="tg-animation"><video src="/f?a&amp;animation" controls=""></video></figure>')
    assert.equal(urls({ type: 'audio', audio: { ...file, duration: 1 } }), '<figure class="tg-audio"><audio src="/f?a&amp;audio" controls=""></audio></figure>')
    assert.equal(urls({ type: 'voice_note', voice_note: { ...file, duration: 1 } }), '<figure class="tg-voice-note"><audio src="/f?a&amp;voice_note" controls=""></audio></figure>')
    assert.equal(urls({ type: 'document', document: { ...file, file_name: 'a.pdf' } }), '<figure class="tg-document"><a class="tg-file" href="/f?a&amp;document">a.pdf</a></figure>')
  })

  it('applies the elements option to formatted text at any depth', () => {
    const elements = () => [{ tag: 'u' }]
    const bold: Telegram.RichText = { type: 'bold', text: 'x' }
    const nested: Telegram.RichBlock[] = [
      paragraph(bold),
      { type: 'blockquote', blocks: [paragraph(bold)], credit: bold },
      { type: 'list', items: [{ label: '', blocks: [paragraph(bold)] }] },
      { type: 'table', cells: [[{ text: bold, align: 'left', valign: 'top' }]], caption: bold },
      { type: 'details', summary: bold, blocks: [paragraph(bold)] },
      { type: 'photo', photo: [], caption: { text: bold, credit: bold } },
      { type: 'buttons', buttons: [{ text: bold, callback_data: 'd' }] },
      { type: 'pre', text: bold },
    ]
    for (const block of nested) {
      const html = messageToHtml({ rich_message: { blocks: [block] } }, { elements })
      assert.match(html, /<u>x<\/u>/, block.type)
      assert.doesNotMatch(html, /<b /, block.type)
    }
  })

  it('passes the elements option the text a reader sees', () => {
    const seen: string[] = []
    const nodes: Telegram.RichText[] = [
      { type: 'hashtag', text: ['#', { type: 'bold', text: 'x' }], hashtag: 'x' },
      { type: 'mention', text: '@durov', username: 'durov' },
      { type: 'email_address', text: 'write', email_address: 'user@example.com' },
      { type: 'phone_number', text: 'call', phone_number: '+1' },
      { type: 'marked', text: [
        { type: 'custom_emoji', custom_emoji_id: '7', alternative_text: '👍' },
        { type: 'mathematical_expression', expression: 'a^2' },
        { type: 'button', button: { text: 'b', callback_data: 'd' } },
      ] },
    ]
    richTextToHtml(nodes, { elements: ({ type }, text, defaults) => (seen.push(`${type} ${text}`), defaults) })
    for (const expected of ['hashtag #x', 'mention @durov', 'email write', 'phone_number call', 'marked 👍a^2b'])
      assert.ok(seen.includes(expected), `${expected}: ${seen.join(', ')}`)
  })

  it('shows the text of blocks and texts newer than this version', () => {
    assert.equal(richMessageToHtml({ blocks: [{ type: 'new', text: '<', blocks: [paragraph('x')] }] }), `<p class="tg-paragraph">&lt;</p>${p}`)
    assert.equal(richTextToHtml({ type: 'new', text: ['x', { type: 'bold', text: 'y' }] }), 'x<b class="tg-bold">y</b>')
  })

  it('escapes every string of the message and drops unsafe addresses', () => {
    const evil = '"><img src=x onerror=a()>'
    // Every string except the type names becomes the attack; addresses are checked separately.
    const poison = (value: unknown, key = ''): unknown => {
      if (typeof value === 'string') return key === 'type' ? value : evil
      if (Array.isArray(value)) return value.map(item => poison(item))
      if (typeof value !== 'object' || value === null) return value
      return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, poison(item, name)]))
    }
    for (const [node] of Object.values(texts)) assert.doesNotMatch(richTextToHtml(poison(node) as Telegram.RichText), /<img|""/, node.type)
    for (const [block] of Object.values(blocks)) assert.doesNotMatch(render(poison(block) as Telegram.RichBlock), /<img|""/, block.type)
    const listItem = { label: '', blocks: [], value: 1, type: evil as '1' }
    assert.doesNotMatch(render({ type: 'list', items: [listItem] }), /<img|""/)

    const url = 'javascript:alert(1)'
    assert.equal(richTextToHtml({ type: 'url', text: 'x', url }), '<a class="tg-text-link">x</a>')
    assert.equal(richTextToHtml({ type: 'button', button: { text: 'x', url } }), '<a class="tg-button">x</a>')
  })

  it('keeps heading levels between 1 and 6', () => {
    for (const [size, tag] of [[0, 'h1'], [9, 'h6'], ['1 onclick=a()', 'h1']] as const)
      assert.equal(richMessageToHtml({ blocks: [{ type: 'heading', text: 'x', size: size as number }] }), `<${tag} class="tg-heading">x</${tag}>`)
  })
})

describe('message entities', () => {
  it('has a tag for every type of the Bot API', () => {
    for (const type of Object.keys(known)) {
      const entity: MessageEntity = { type, offset: 0, length: 1 }
      assert.match(entitiesToHtml('x', [entity]), /^<.*x.*>$/, type)
    }
    for (const [type, html] of Object.entries(entities)) assert.equal(entitiesToHtml('x', [{ type, offset: 0, length: 1 }]), html)
  })

  it('accepts messages typed by grammY', () => {
    const message: Pick<Telegram.Message, 'text' | 'entities' | 'rich_message'> = { text: 'x', entities: [{ type: 'bold', offset: 0, length: 1 }] }
    assert.equal(messageToHtml(message), '<b class="tg-bold">x</b>')
  })
})
