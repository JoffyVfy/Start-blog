import { isGfmTableStart, parseGfmTableAt } from '@/lib/gfm-table'
import {
  applyImageLayoutToUrl,
  clampImageWidth,
  normalizeImageAlign,
  parseImageLayoutFromUrl,
} from '@/lib/image-layout'

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function inlineMdToHtml(text: string): string {
  const tokenRe =
    /(`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|\/|#)[^)\s]+\)|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*\n]+\*)/g
  let out = ''
  let lastIdx = 0
  let m: RegExpExecArray | null

  while ((m = tokenRe.exec(text)) !== null) {
    if (m.index > lastIdx) {
      out += escapeHtml(text.slice(lastIdx, m.index))
    }
    const tok = m[0]
    if (tok.startsWith('`') && tok.endsWith('`')) {
      out += `<code>${escapeHtml(tok.slice(1, -1))}</code>`
    } else if (tok.startsWith('**') && tok.endsWith('**')) {
      out += `<strong>${escapeHtml(tok.slice(2, -2))}</strong>`
    } else if (tok.startsWith('~~') && tok.endsWith('~~')) {
      out += `<del>${escapeHtml(tok.slice(2, -2))}</del>`
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      out += `<em>${escapeHtml(tok.slice(1, -1))}</em>`
    } else if (tok.startsWith('[')) {
      const lm = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (lm) {
        out += `<a href="${escapeHtml(lm[2])}">${escapeHtml(lm[1])}</a>`
      } else {
        out += escapeHtml(tok)
      }
    }
    lastIdx = m.index + tok.length
  }
  if (lastIdx < text.length) {
    out += escapeHtml(text.slice(lastIdx))
  }
  return out || '<br>'
}

export function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const htmlParts: string[] = []
  let i = 0

  while (i < lines.length) {
    const trimmed = lines[i].trim()
    if (!trimmed) {
      i += 1
      continue
    }

    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim()
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      if (i < lines.length) i += 1
      const langAttr = lang ? ` data-lang="${escapeHtml(lang)}"` : ''
      htmlParts.push(`<pre${langAttr}><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`)
      continue
    }

    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/)
    if (imgMatch) {
      const [, alt, src] = imgMatch
      const layout = parseImageLayoutFromUrl(src)
      const widthAttr = layout.width !== null ? ` data-width="${layout.width}"` : ''
      const widthStyle = layout.width !== null ? ` style="width:${layout.width}%"` : ''
      htmlParts.push(
        `<p data-img-block="1"><img src="${escapeHtml(layout.cleanUrl)}" alt="${escapeHtml(alt || '图片')}" data-align="${layout.align}"${widthAttr}${widthStyle}></p>`,
      )
      i += 1
      continue
    }

    // GFM Table
    const tableParsed = parseGfmTableAt(lines, i)
    if (tableParsed) {
      const { table, nextIndex } = tableParsed
      const thHtml = table.headers
        .map((h, idx) => {
          const align = table.alignments[idx]
          const styleAttr = align ? ` style="text-align:${align}"` : ''
          return `<th${styleAttr}>${inlineMdToHtml(h)}</th>`
        })
        .join('')
      const bodyHtml = table.rows
        .map((row) => {
          const tds = row
            .map((cell, idx) => {
              const align = table.alignments[idx]
              const styleAttr = align ? ` style="text-align:${align}"` : ''
              return `<td${styleAttr}>${inlineMdToHtml(cell)}</td>`
            })
            .join('')
          return `<tr>${tds}</tr>`
        })
        .join('')
      htmlParts.push(`<table><thead><tr>${thHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`)
      i = nextIndex
      continue
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      htmlParts.push('<hr>')
      i += 1
      continue
    }

    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (hMatch) {
      const level = hMatch[1].length
      htmlParts.push(`<h${level}>${inlineMdToHtml(hMatch[2])}</h${level}>`)
      i += 1
      continue
    }

    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i += 1
      }
      htmlParts.push(
        `<blockquote>${quoteLines.map((ql) => inlineMdToHtml(ql)).join('<br>')}</blockquote>`,
      )
      continue
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(`<li>${inlineMdToHtml(lines[i].trim().replace(/^[-*+]\s+/, ''))}</li>`)
        i += 1
      }
      htmlParts.push(`<ul>${items.join('')}</ul>`)
      continue
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${inlineMdToHtml(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`)
        i += 1
      }
      htmlParts.push(`<ol>${items.join('')}</ol>`)
      continue
    }

    const pLines: string[] = [trimmed]
    i += 1
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(```|#{1,4}\s+|>|[-*+]\s+|\d+\.\s+|-{3,}$|\*{3,}$|!\[[^\]]*\]\([^)\s]+\)$)/.test(
        lines[i].trim(),
      ) &&
      !isGfmTableStart(lines, i)
    ) {
      pLines.push(lines[i].trim())
      i += 1
    }
    htmlParts.push(`<p>${pLines.map((pl) => inlineMdToHtml(pl)).join('<br>')}</p>`)
  }

  return htmlParts.join('')
}

function serializeInlineDom(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\u00a0/g, ' ')
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  const el = node as HTMLElement
  const tag = el.tagName.toLowerCase()

  if (tag === 'br') return '\n'
  if (tag === 'img') {
    const rawSrc = el.getAttribute('src') || ''
    if (!rawSrc) return ''
    const alt = (el.getAttribute('alt') || '图片').replace(/[\[\]]/g, '')
    const parsed = parseImageLayoutFromUrl(rawSrc)
    const alignAttr = el.getAttribute('data-align')
    const hasWidthAttr = el.hasAttribute('data-width')
    const align = alignAttr ? normalizeImageAlign(alignAttr) : parsed.align
    const width = hasWidthAttr ? clampImageWidth(el.getAttribute('data-width')) : parsed.width
    const finalUrl = applyImageLayoutToUrl(parsed.cleanUrl, { align, width })
    return `![${alt}](${finalUrl})`
  }

  const inner = Array.from(el.childNodes).map(serializeInlineDom).join('')
  if (!inner && tag !== 'a') return ''

  if (tag === 'code') return `\`${inner.replace(/`/g, '')}\``
  if (tag === 'strong' || tag === 'b') {
    return inner.trim() ? `**${inner.trim()}**` : ''
  }
  if (tag === 'em' || tag === 'i') {
    return inner.trim() ? `*${inner.trim()}*` : ''
  }
  if (tag === 'del' || tag === 's' || tag === 'strike') {
    return inner.trim() ? `~~${inner.trim()}~~` : ''
  }
  if (tag === 'a') {
    const href = el.getAttribute('href') || ''
    return href ? `[${inner.trim() || href}](${href})` : inner
  }
  return inner
}

export function htmlToMarkdown(root: HTMLElement): string {
  const blocks: string[] = []
  let inlineBuffer: string[] = []

  const flushInline = () => {
    const text = inlineBuffer.join('').trim()
    inlineBuffer = []
    if (text) blocks.push(text)
  }

  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      const txt = (child.textContent || '').replace(/\u00a0/g, ' ')
      if (txt.trim()) inlineBuffer.push(txt)
      continue
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue
    const el = child as HTMLElement
    const tag = el.tagName.toLowerCase()

    if (tag === 'br') {
      inlineBuffer.push('\n')
      continue
    }

    if (tag === 'hr') {
      flushInline()
      blocks.push('---')
      continue
    }

    if (tag === 'pre') {
      flushInline()
      const lang = (el.getAttribute('data-lang') || '').trim()
      const codeText = (el.textContent || '').replace(/\u00a0/g, ' ').replace(/\n+$/, '')
      blocks.push(`\`\`\`${lang}\n${codeText}\n\`\`\``)
      continue
    }

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
      flushInline()
      const level = Math.min(4, Math.max(1, Number(tag.slice(1)) || 2))
      const text = serializeInlineDom(el).replace(/\n+/g, ' ').trim()
      if (text) blocks.push(`${'#'.repeat(level)} ${text}`)
      continue
    }

    if (tag === 'blockquote') {
      flushInline()
      const text = Array.from(el.childNodes)
        .map(serializeInlineDom)
        .join('\n')
        .trim()
      if (text) {
        blocks.push(
          text
            .split('\n')
            .map((l) => `> ${l.trim()}`)
            .join('\n'),
        )
      }
      continue
    }

    if (tag === 'ul' || tag === 'ol') {
      flushInline()
      const items = Array.from(el.children)
        .filter((c) => c.tagName.toLowerCase() === 'li')
        .map((li, idx) => {
          const text = serializeInlineDom(li).replace(/\n+/g, ' ').trim()
          if (!text) return ''
          return tag === 'ol' ? `${idx + 1}. ${text}` : `- ${text}`
        })
        .filter(Boolean)
      if (items.length) blocks.push(items.join('\n'))
      continue
    }

    if (tag === 'table') {
      flushInline()
      const trs = Array.from(el.querySelectorAll('tr'))
      if (trs.length > 0) {
        const readRowCells = (tr: HTMLTableRowElement) =>
          Array.from(tr.children)
            .filter((c) => c.tagName.toLowerCase() === 'th' || c.tagName.toLowerCase() === 'td')
            .map((cell) => {
              const cellEl = cell as HTMLElement
              const rawAlign = (
                cellEl.style.textAlign ||
                cellEl.getAttribute('align') ||
                ''
              ).toLowerCase()
              const text = serializeInlineDom(cellEl)
                .replace(/\n+/g, ' ')
                .trim()
                .replace(/\|/g, '\\|')
              return { text, align: rawAlign }
            })
        const headerCells = readRowCells(trs[0])
        const bodyRows = trs.slice(1).map(readRowCells)
        const colCount = Math.max(1, headerCells.length, ...bodyRows.map((r) => r.length))
        const pad = (row: { text: string; align: string }[]) =>
          Array.from({ length: colCount }, (_, idx) => row[idx]?.text ?? '')
        const sep = Array.from({ length: colCount }, (_, idx) => {
          const a = headerCells[idx]?.align || ''
          if (a === 'center') return ':---:'
          if (a === 'right') return '---:'
          if (a === 'left') return ':---'
          return '---'
        })
        blocks.push(
          [
            `| ${pad(headerCells).join(' | ')} |`,
            `| ${sep.join(' | ')} |`,
            ...bodyRows.map((r) => `| ${pad(r).join(' | ')} |`),
          ].join('\n'),
        )
      }
      continue
    }

    if (tag === 'p' || tag === 'div') {
      flushInline()
      const text = Array.from(el.childNodes)
        .map(serializeInlineDom)
        .join('')
        .replace(/\n{2,}/g, '\n')
        .trim()
      if (text) blocks.push(text)
      continue
    }

    inlineBuffer.push(serializeInlineDom(el))
  }

  flushInline()
  return blocks.join('\n\n')
}
