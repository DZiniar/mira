import { useEffect, useRef } from 'react'
import { Box, Link } from '@mui/material'
import type { Element, Root, Text } from 'hast'
import Markdown, { type Components } from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import remarkGfm from 'remark-gfm'
import type { Plugin } from 'unified'
import { radii } from '../../theme'

/**
 * A bubble may sit on the primary fill (user) or on a muted surface
 * (assistant), so rules and code washes are derived from the inherited text
 * colour instead of a fixed palette role.
 */
const currentColorMix = (percent: number) =>
  `color-mix(in srgb, currentColor ${percent}%, transparent)`

const monoFont =
  'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace'

const markdownSx = {
  typography: 'body2',
  // Replies are untrusted text: long links and code must wrap or scroll
  // instead of widening the bubble.
  overflowWrap: 'anywhere',
  '& > *': { margin: 0 },
  '& > * + *': { mt: 1.25 },
  // Headings get a little more air than a paragraph would.
  '& > * + h1, & > * + h2, & > * + h3, & > * + h4, & > * + h5, & > * + h6':
    { mt: 2 },
  '& h1, & h2, & h3, & h4, & h5, & h6': {
    fontSize: '1.0625rem',
    fontWeight: 600,
    lineHeight: 1.35,
    letterSpacing: '-0.01em',
  },
  '& h5, & h6': { fontSize: '0.9375rem' },
  // Keep a heading that follows body text from hugging it.
  '& h1 + *, & h2 + *, & h3 + *, & h4 + *, & h5 + *, & h6 + *': {
    mt: 0.75,
  },
  '& ul, & ol': {
    paddingInlineStart: 2.5,
    '& ul, & ol': { mt: 0.5 },
  },
  '& li + li': { mt: 0.5 },
  '& li > p + *': { mt: 0.5 },
  '& li::marker': { color: 'inherit' },
  '& a': {
    color: 'inherit',
    textDecoration: 'underline',
    textUnderlineOffset: '2px',
    textDecorationThickness: '1px',
  },
  '& blockquote': {
    borderInlineStart: `3px solid ${currentColorMix(28)}`,
    paddingInlineStart: 1.5,
    opacity: 0.85,
    '& > * + *': { mt: 1 },
  },
  '& hr': {
    border: 0,
    borderTop: `1px solid ${currentColorMix(24)}`,
    my: 1.75,
  },
  '& code': {
    fontFamily: monoFont,
    fontSize: '0.875em',
    backgroundColor: currentColorMix(12),
    borderRadius: `${radii.subtle}px`,
    px: 0.5,
    py: 0.125,
  },
  '& pre': {
    p: 1.5,
    borderRadius: `${radii.control}px`,
    backgroundColor: currentColorMix(8),
    overflowX: 'auto',
  },
  '& pre code': {
    backgroundColor: 'transparent',
    borderRadius: 0,
    p: 0,
    fontSize: '0.8125rem',
    lineHeight: 1.6,
  },
  '& table': {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '0.875rem',
  },
  '& th, & td': {
    border: `1px solid ${currentColorMix(22)}`,
    px: 1,
    py: 0.5,
    textAlign: 'start',
    verticalAlign: 'top',
  },
  '& th': {
    fontWeight: 600,
    backgroundColor: currentColorMix(6),
  },
  '& img': {
    maxWidth: '100%',
    height: 'auto',
    borderRadius: `${radii.control}px`,
  },
  // GFM task lists render a disabled checkbox before the label.
  '& input[type="checkbox"]': {
    marginInlineEnd: 0.75,
    verticalAlign: 'middle',
  },
} as const

const components: Components = {
  // Replies come from the agent, so links open beside the conversation
  // instead of replacing it. Only real web links are clickable: a
  // `javascript:` or `data:` target is shown as plain text.
  a: ({ node: _node, href, ...props }) =>
    typeof href === 'string' && /^https?:\/\//i.test(href) ? (
      <Link
        {...props}
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        referrerPolicy="no-referrer"
      />
    ) : (
      <span {...props} />
    ),
  // Never load an image from a reply. `![](...)` would make the browser fetch
  // an attacker-chosen URL, turning injected text into a tracking beacon and
  // an exfiltration channel. The alt text stays, so information is not lost.
  img: ({ node: _node, alt }) => (
    <Box
      component="span"
      title="Remote images are not loaded in replies"
      sx={{ fontStyle: 'italic', opacity: 0.7 }}
    >
      {alt ? `Image omitted: ${alt}` : 'Image omitted'}
    </Box>
  ),
}

/** Source offsets of one streamed chunk in the full reply text. */
type StreamChunk = readonly [start: number, end: number]

function chunkElement(value: string): Element {
  return {
    type: 'element',
    tagName: 'span',
    properties: { className: ['mira-stream-chunk'] },
    children: [{ type: 'text', value }],
  }
}

/**
 * Splits a text node into plain text and the parts that arrived in the latest
 * chunks. Wrapping happens after Markdown parsing, so syntax that spans chunks
 * (`**bo` + `ld**`) is already resolved and the document keeps its structure.
 */
function splitTextNode(
  node: Text,
  start: number,
  end: number,
  chunks: readonly StreamChunk[],
): Array<Text | Element> | null {
  const value = node.value
  const parts: Array<Text | Element> = []
  let cursor = start

  // Ranges are sorted and append-only: skip the ones that ended before this
  // node so a long reply does not rescan every old chunk for every text node.
  let first = 0
  let last = chunks.length
  while (first < last) {
    const middle = (first + last) >> 1
    if (chunks[middle][1] <= start) first = middle + 1
    else last = middle
  }

  for (let index = first; index < chunks.length; index += 1) {
    const [chunkStart, chunkEnd] = chunks[index]
    if (chunkStart >= end) break
    const from = Math.max(start, chunkStart)
    const to = Math.min(end, chunkEnd)
    if (to <= from) continue

    if (from > cursor) {
      parts.push({
        type: 'text',
        value: value.slice(cursor - start, from - start),
      })
    }
    parts.push(chunkElement(value.slice(from - start, to - start)))
    cursor = to
  }

  if (parts.length === 0) return null
  if (cursor < end) {
    parts.push({ type: 'text', value: value.slice(cursor - start) })
  }
  return parts
}

/**
 * Marks the text that arrived since the previous render, so CSS can fade it in
 * instead of letting the stream jump a chunk at a time. Runs as a rehype
 * plugin because Markdown parsing happens first; source offsets keep the
 * split on the original characters even when a chunk ends inside formatting.
 */
const rehypeStreamChunks: Plugin<[{ source: string; chunks: readonly StreamChunk[] }], Root> =
  ({ source, chunks }) =>
  (tree) => {
    if (chunks.length === 0) return

    // Code block contents keep no source positions through the Markdown
    // pipeline, so find them in the original text in document order.
    let searchFrom = 0

    const visit = (parent: Root | Element) => {
      for (let index = 0; index < parent.children.length; index += 1) {
        const child = parent.children[index]

        if (child.type === 'element') {
          visit(child)
          continue
        }
        if (child.type !== 'text' || child.value.trim() === '') continue

        const start =
          child.position?.start.offset ??
          source.indexOf(child.value, searchFrom)
        if (start === -1) continue
        const end = child.position?.end.offset ?? start + child.value.length
        searchFrom = Math.max(searchFrom, end)

        const parts = splitTextNode(child, start, end, chunks)
        if (!parts) continue
        parent.children.splice(index, 1, ...parts)
        index += parts.length - 1
      }
    }

    visit(tree)
  }

/**
 * Renders message text as Markdown; raw HTML stays disabled by default.
 * `streaming` fades in each chunk as it arrives, while saved replies render
 * whole and never animate on load.
 */
export function MarkdownText({
  text,
  streaming = false,
}: {
  text: string
  streaming?: boolean
}) {
  // Committed chunks must outlive a render: each one keeps its own span, so a
  // later chunk mounts a new span and only that span starts the fade. Refs are
  // read while rendering on purpose: a render that never commits (a discarded
  // concurrent render) must not move the boundary.
  // oxlint-disable-next-line react/refs
  const committed = useRef(0)
  const chunks = useRef<StreamChunk[]>([])
  // oxlint-disable-next-line react/refs
  const boundary = committed.current
  const pending =
    streaming && text.length > boundary
      ? ([[boundary, text.length]] as const)
      : []
  // oxlint-disable-next-line react/refs
  const previous = chunks.current
  // Saved and finished replies render whole: only a running part animates.
  const ranges = streaming
    ? pending.length > 0
      ? [...previous, ...pending]
      : previous
    : []

  useEffect(() => {
    if (!streaming) {
      chunks.current = []
      committed.current = text.length
      return
    }

    if (text.length < committed.current) {
      chunks.current = []
      committed.current = 0
    }
    if (text.length > committed.current) {
      chunks.current = [
        ...chunks.current,
        [committed.current, text.length] as const,
      ]
      committed.current = text.length
    }
  }, [streaming, text])

  return (
    <Box sx={markdownSx}>
      <Markdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        rehypePlugins={
          ranges.length > 0
            ? [[rehypeStreamChunks, { source: text, chunks: ranges }]]
            : []
        }
        components={components}
      >
        {text}
      </Markdown>
    </Box>
  )
}
