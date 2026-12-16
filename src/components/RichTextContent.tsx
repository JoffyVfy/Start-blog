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
