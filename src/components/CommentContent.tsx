import type { ReactNode } from 'react'

import { type InlineNode, parseCommentBlocks } from '@/lib/comment-format'
import './CommentContent.css'

function renderInline(nodes: InlineNode[], keyPrefix: string): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`
    switch (node.type) {
      case 'text':
        return <span key={key}>{node.text}</span>
      case 'code':
        return (
          <code key={key} className="comment-inline-code">
            {node.text}
          </code>
        )
      case 'bold':
        return <strong key={key}>{renderInline(node.children, key)}</strong>
      case 'italic':
        return <em key={key}>{renderInline(node.children, key)}</em>
      case 'underline':
        return (
          <u key={key} className="comment-underline">
            {renderInline(node.children, key)}
          </u>
        )
      case 'strike':
        return <del key={key}>{renderInline(node.children, key)}</del>
    }
  })
}

export function CommentContent({ content }: { content: string }) {
  const blocks = parseCommentBlocks(content)

  if (blocks.length === 0) {
    return null
  }

  return (
    <div className="comment-body-rich">
      {blocks.map((block, index) => {
        if (block.type === 'code') {
          return (
            <pre key={`b-${index}`} className="comment-code-block">
              <code data-language={block.language || undefined}>{block.code}</code>
            </pre>
          )
        }
        return (
          <p key={`b-${index}`} className="comment-paragraph">
            {renderInline(block.inline, `p-${index}`)}
          </p>
        )
      })}
    </div>
  )
}
