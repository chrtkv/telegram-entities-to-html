import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { entitiesToHtml, escapeHtml, messageToHtml, safeUrl } from '../src/index.ts'

import type { MessageEntity } from '../src/index.ts'

const entity = (type: string, offset: number, length: number, extra: Partial<MessageEntity> = {}): MessageEntity =>
  ({ type, offset, length, ...extra })

const whole = (type: string, text: string, extra?: Partial<MessageEntity>) =>
  entitiesToHtml(text, [entity(type, 0, text.length, extra)])

describe('entity types', () => {
  const cases: [type: string, text: string, extra: Partial<MessageEntity>, expected: string][] = [
    ['bold', 'x', {}, '<b class="tg-bold">x</b>'],
    ['italic', 'x', {}, '<i class="tg-italic">x</i>'],
    ['underline', 'x', {}, '<span class="tg-underline">x</span>'],
    ['strikethrough', 'x', {}, '<del class="tg-strikethrough">x</del>'],
    ['spoiler', 'x', {}, '<span class="tg-spoiler">x</span>'],
    ['code', 'x', {}, '<code class="tg-code">x</code>'],
    ['pre', 'x\ny', {}, '<pre class="tg-pre">x\ny</pre>'],
    ['pre', 'x', { language: 'c++' }, '<pre class="tg-pre-code"><code class="language-c++">x</code></pre>'],
    ['blockquote', 'x\ny', {}, '<blockquote class="tg-blockquote">x\ny</blockquote>'],
    ['expandable_blockquote', 'x', {}, '<blockquote class="tg-expandable-blockquote">x</blockquote>'],
    ['mention', '@durov', {}, '<a class="tg-mention" href="https://t.me/durov">@durov</a>'],
    ['hashtag', '#tag', {}, '<span class="tg-hashtag">#tag</span>'],
    ['cashtag', '$USD', {}, '<span class="tg-cashtag">$USD</span>'],
    ['bot_command', '/start', {}, '<span class="tg-bot-command">/start</span>'],
    ['email', 'a@b.co', {}, '<a class="tg-email" href="mailto:a@b.co">a@b.co</a>'],
    ['phone_number', '+1 212-555', {}, '<a class="tg-phone-number" href="tel:+1212-555">+1 212-555</a>'],
    ['url', 'https://a.co/?x=1&y=2', {}, '<a class="tg-url" href="https://a.co/?x=1&amp;y=2">https://a.co/?x=1&amp;y=2</a>'],
    ['url', 'a.co', {}, '<a class="tg-url" href="http://a.co">a.co</a>'],
    ['text_link', 'x', { url: 'https://a.co/' }, '<a class="tg-text-link" href="https://a.co/">x</a>'],
    ['text_mention', 'Ann', { user: { id: 5 } }, '<a class="tg-text-mention" href="tg://user?id=5">Ann</a>'],
    ['text_mention', 'Ann', { user: { id: 5, username: 'ann' } }, '<a class="tg-text-mention" href="https://t.me/ann">Ann</a>'],
    ['custom_emoji', '👍', { custom_emoji_id: '77' }, '<span class="tg-custom-emoji" data-custom-emoji-id="77">👍</span>'],
    ['date_time', 'soon', { unix_time: 0 }, '<time class="tg-date-time" datetime="1970-01-01T00:00:00.000Z">soon</time>'],
    ['date_time', 'soon', { unix_time: 1e20 }, '<time class="tg-date-time">soon</time>'],
    ['something_new', 'x', {}, 'x'],
    ['constructor', 'x', {}, 'x'],
  ]
  for (const [type, text, extra, expected] of cases) {
    it(`${type} ${JSON.stringify(text)} ${JSON.stringify(extra)}`, () => {
      assert.equal(whole(type, text, extra), expected)
    })
  }
})

describe('escaping', () => {
  const evil = '<img src=x onerror="a()">&\''
  const escaped = '&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;&#x27;'

  it('escapes text before, inside, between and after entities, and without any', () => {
    const n = evil.length
    assert.equal(
      entitiesToHtml(evil.repeat(5), [entity('bold', n, n), entity('italic', 3 * n, n)]),
      `${escaped}<b class="tg-bold">${escaped}</b>${escaped}<i class="tg-italic">${escaped}</i>${escaped}`,
    )
    assert.equal(entitiesToHtml(evil), escaped)
    assert.equal(escapeHtml(evil), escaped)
  })

  it('escapes every attribute value taken from the message', () => {
    const breakout = '"><img src=x>'
    const outputs = [
      whole('pre', 'x', { language: breakout }),
      whole('text_link', 'x', { url: `https://a.co/${breakout}` }),
      whole('text_mention', 'x', { user: { id: 1, username: breakout } }),
      whole('text_mention', 'x', { user: { id: breakout as unknown as number } }),
      whole('custom_emoji', 'x', { custom_emoji_id: breakout }),
      ...['url', 'email', 'phone_number', 'mention'].map(type => whole(type, `a${breakout}`)),
    ]
    for (const output of outputs) assert.doesNotMatch(output, /<img|""/)
  })

  it('does not let a code language add class names', () => {
    assert.equal(
      whole('pre', 'x', { language: 'js admin\tpanel' }),
      '<pre class="tg-pre-code"><code class="language-js-admin-panel">x</code></pre>',
    )
  })

  it('keeps the text of a link with an unsafe address and drops the address', () => {
    assert.equal(whole('text_link', 'x', { url: 'javascript:alert(1)' }), '<a class="tg-text-link">x</a>')
    assert.equal(whole('text_link', 'x'), '<a class="tg-text-link">x</a>')
    assert.equal(whole('url', 'data:text/html,x'), '<a class="tg-url">data:text/html,x</a>')
  })
})

describe('safeUrl', () => {
  it('keeps known schemes', () => {
    for (const url of ['http://a.co', 'HTTPS://a.co', 'tg://resolve?domain=x', 'ton://transfer/x', 'mailto:a@b.co', 'tel:+1', 'ftp://a.co', 'tonsite://a.ton'])
      assert.equal(safeUrl(url), url)
  })

  it('refuses schemes that run code or are unknown, however they are disguised', () => {
    for (const url of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' \u0001javascript:alert(1)', 'java\nscript:alert(1)', 'java\tscript:alert(1)', 'javascript\n:alert(1)', 'data:text/html,x', 'vbscript:x', 'blob:x', 'file:///etc/passwd', '', ' '])
      assert.equal(safeUrl(url), undefined, JSON.stringify(url))
  })

  it('adds http:// to an address without a scheme', () => {
    assert.equal(safeUrl('a.co/x?y=a:b'), 'http://a.co/x?y=a:b')
    assert.equal(safeUrl('a.co:8080/x'), 'http://a.co:8080/x')
    assert.equal(safeUrl('//a.co'), 'http://a.co')
    assert.equal(safeUrl(' a.co '), 'http://a.co')
    assert.equal(safeUrl('пример.рф'), 'http://пример.рф')
  })
})

describe('nesting', () => {
  it('nests entities that start together, whatever order they come in', () => {
    const expected = '<b class="tg-bold"><i class="tg-italic">abc</i>def</b>'
    assert.equal(entitiesToHtml('abcdef', [entity('bold', 0, 6), entity('italic', 0, 3)]), expected)
    assert.equal(entitiesToHtml('abcdef', [entity('italic', 0, 3), entity('bold', 0, 6)]), expected)
  })

  it('keeps the given order for entities over the same text', () => {
    assert.equal(
      entitiesToHtml('x', [entity('italic', 0, 1), entity('bold', 0, 1)]),
      '<i class="tg-italic"><b class="tg-bold">x</b></i>',
    )
  })

  it('nests an entity in the middle of another without repeating its text', () => {
    assert.equal(
      entitiesToHtml('q bold q\nafter', [entity('blockquote', 0, 8), entity('bold', 2, 4)]),
      '<blockquote class="tg-blockquote">q <b class="tg-bold">bold</b> q</blockquote>\nafter',
    )
  })

  it('splits entities that overlap', () => {
    assert.equal(
      entitiesToHtml('abcdef', [entity('bold', 0, 4), entity('italic', 2, 4)]),
      '<b class="tg-bold">ab<i class="tg-italic">cd</i></b><i class="tg-italic">ef</i>',
    )
  })

  it('counts offsets in UTF-16 units', () => {
    assert.equal(entitiesToHtml('👍 aa', [entity('bold', 3, 2)]), '👍 <b class="tg-bold">aa</b>')
  })

  it('ignores the part of an entity outside the text, and empty entities', () => {
    assert.equal(entitiesToHtml('abc', [entity('bold', 2, 9)]), 'ab<b class="tg-bold">c</b>')
    assert.equal(entitiesToHtml('abc', [entity('bold', -1, 2)]), '<b class="tg-bold">a</b>bc')
    assert.equal(entitiesToHtml('abc', [entity('bold', 1, 0), entity('bold', 7, 2), entity('bold', NaN, 1)]), 'abc')
  })

  it('wraps every character in exactly the entities that cover it, for any set of entities', () => {
    const source = 'a<b>&"c\'d 👍 ef'
    const unescaped: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#x27;': '\'', '&amp;': '&' }
    let seed = 1
    const random = (below: number) => (seed = seed * 48271 % 2147483647) % below

    for (let run = 0; run < 3000; run++) {
      const entities = Array.from({ length: random(7) }, (_, index) =>
        entity(`e${index}`, random(source.length), random(source.length + 1)))
      const html = entitiesToHtml(source, entities, { elements: ({ type }) => [{ tag: type }] })
      const context = JSON.stringify({ entities, html })

      const open: string[] = []
      let text = ''
      for (const [token] of html.matchAll(/<[^>]*>|&[^;]*;|[^<&]/g)) {
        if (token.startsWith('</')) {
          assert.equal(open.pop(), token.slice(2, -1), context)
        }
        else if (token.startsWith('<')) {
          open.push(token.slice(1, -1))
        }
        else {
          const covering = entities.filter(({ offset, length }) => offset <= text.length && text.length < offset + length)
          assert.deepEqual([...open].sort(), covering.map(({ type }) => type).sort(), context)
          text += unescaped[token] ?? token
        }
      }
      assert.deepEqual(open, [], context)
      assert.equal(text, source, context)
    }
  })
})

describe('malformed text', () => {
  it('does not throw on half of a surrogate pair', () => {
    for (const type of ['mention', 'url', 'email', 'phone_number', 'bold']) assert.match(whole(type, '@\ud83d'), /@\ud83d/)
  })
})

describe('elements option', () => {
  const elements = { bold: [{ tag: 'strong' }], italic: [], code: [{ tag: 'kbd', attributes: { title: '"<' } }] }

  it('replaces, removes or keeps the standard elements and escapes attributes', () => {
    assert.equal(
      entitiesToHtml('abcd', ['bold', 'italic', 'code', 'spoiler'].map((type, index) => entity(type, index, 1)), {
        elements: (item, _text, defaults) => elements[item.type as keyof typeof elements] ?? defaults,
      }),
      '<strong>a</strong>b<kbd title="&quot;&lt;">c</kbd><span class="tg-spoiler">d</span>',
    )
  })

  it('receives the text the entity covers', () => {
    const seen: string[] = []
    entitiesToHtml('ab cd', [entity('bold', 3, 2), entity('bold', 9, 1)], { elements: (_item, text, defaults) => (seen.push(text), defaults) })
    assert.deepEqual(seen, ['cd'])
  })
})

describe('messageToHtml', () => {
  it('reads the text or the caption with its own entities', () => {
    assert.equal(messageToHtml({ text: 'x', entities: [entity('bold', 0, 1)] }), '<b class="tg-bold">x</b>')
    assert.equal(messageToHtml({ caption: 'x', caption_entities: [entity('bold', 0, 1)] }), '<b class="tg-bold">x</b>')
    assert.equal(messageToHtml({ text: '<' }), '&lt;')
    assert.equal(messageToHtml({}), '')
  })

  it('passes the options on', () => {
    const options = { elements: () => [{ tag: 'u' }] }
    assert.equal(messageToHtml({ text: 'x', entities: [entity('bold', 0, 1)] }, options), '<u>x</u>')
    assert.equal(messageToHtml({ caption: 'x', caption_entities: [entity('bold', 0, 1)] }, options), '<u>x</u>')
  })
})
