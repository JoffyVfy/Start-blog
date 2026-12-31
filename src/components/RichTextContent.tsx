import type { DefaultNodeTypes, SerializedBlockNode } from '@payloadcms/richtext-lexical'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import {
  type JSXConvertersFunction,
  RichText,
} from '@payloadcms/richtext-lexical/react'
import React from 'react'

type CodeBlockProps = {
  blockType: 'code'
  language?: string | null
  code?: string | null
}

type NodeTypes = DefaultNodeTypes | SerializedBlockNode<CodeBlockProps>

const LANG_LABELS: Record<string, string> = {
  plaintext: 'TEXT',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  cpp: 'C++',
  c: 'C',
  python: 'Python',
  java: 'Java',
  bash: 'Shell',
  powershell: 'PowerShell',
  json: 'JSON',
  html: 'HTML',
  css: 'CSS',
  sql: 'SQL',
  markdown: 'Markdown',
  yaml: 'YAML',
}

const jsxConverters: JSXConvertersFunction<NodeTypes> = ({ defaultConverters }) => ({
  ...defaultConverters,
  table: ({ node, nodesToJSX }) => {
    const rawRows = Array.isArray((node as { children?: unknown[] }).children)
      ? ((node as { children: Array<{ children?: Array<{ headerState?: number }> }> }).children)
      : []
    const isHeaderRow = (row: { children?: Array<{ headerState?: number }> }) =>
      Array.isArray(row.children) && row.children.some((c) => Boolean(c?.headerState && c.headerState > 0))
    const hasHeader = rawRows.length > 0 && isHeaderRow(rawRows[0])
    const renderedRows = nodesToJSX({
      nodes: rawRows as Parameters<typeof nodesToJSX>[0]['nodes'],
    })

    return (
      <div className="post-table-wrap">
        <table className="post-table">
          {hasHeader ? (
            <>
              <thead>{renderedRows[0]}</thead>
              <tbody>{renderedRows.slice(1)}</tbody>
            </>
          ) : (
            <tbody>{renderedRows}</tbody>
          )}
        </table>
      </div>
    )
  },
  tablerow: ({ node, nodesToJSX }) => {
    const children = nodesToJSX({
      nodes: ((node as { children?: unknown[] }).children ?? []) as Parameters<typeof nodesToJSX>[0]['nodes'],
    })
    return <tr>{children}</tr>
  },
  tablecell: ({ node, nodesToJSX }) => {
    const cellNode = node as {
      headerState?: number
      colSpan?: number
      rowSpan?: number
      backgroundColor?: string | null
      children?: Array<{ format?: string | number }>
    }
    const isHeader = Boolean(cellNode.headerState && cellNode.headerState > 0)
    const firstFormat = cellNode.children?.[0]?.format
    const textAlign =
      firstFormat === 'left' || firstFormat === 'center' || firstFormat === 'right'
        ? firstFormat
        : undefined
    const style: React.CSSProperties = {}
    if (textAlign) style.textAlign = textAlign
    if (cellNode.backgroundColor) style.backgroundColor = cellNode.backgroundColor
    const children = nodesToJSX({
      nodes: (cellNode.children ?? []) as Parameters<typeof nodesToJSX>[0]['nodes'],
    })
    if (isHeader) {
      return (
        <th
          colSpan={cellNode.colSpan && cellNode.colSpan > 1 ? cellNode.colSpan : undefined}
          rowSpan={cellNode.rowSpan && cellNode.rowSpan > 1 ? cellNode.rowSpan : undefined}
          style={Object.keys(style).length ? style : undefined}
        >
          {children}
        </th>
      )
    }
    return (
      <td
        colSpan={cellNode.colSpan && cellNode.colSpan > 1 ? cellNode.colSpan : undefined}
        rowSpan={cellNode.rowSpan && cellNode.rowSpan > 1 ? cellNode.rowSpan : undefined}
        style={Object.keys(style).length ? style : undefined}
      >
        {children}
      </td>
    )
  },
  blocks: {
    code: ({ node }) => {
      const code = node.fields?.code ?? ''
      const rawLang = (node.fields?.language || 'plaintext').toLowerCase()
      const langLabel = LANG_LABELS[rawLang] || rawLang.toUpperCase()
      return (
        <div className="post-code-frame">
          <div className="post-code-bar">
            <span className="post-code-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <div className="post-code-bar-right">
              <span className="post-code-lang">{langLabel}</span>
            </div>
          </div>
          <pre className="post-code-block" data-lang={rawLang}>
            <code>{code}</code>
          </pre>
        </div>
      )
    },
  },
})

export function RichTextContent({ data }: { data: SerializedEditorState }) {
  return <RichText data={data} converters={jsxConverters} />
}
