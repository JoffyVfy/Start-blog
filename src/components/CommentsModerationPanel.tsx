import type { BeforeListTableServerProps } from 'payload'
import React from 'react'

import { extractRelationId, getUserRole } from '@/access/roles'
import { getAutoApproveNormalVisitors } from '@/lib/comment-settings'
import { CommentsModerationClient, type VisitorTrustItem } from './CommentsModerationClient'

export async function CommentsModerationPanel(props: BeforeListTableServerProps) {
  if (getUserRole(props.user) !== 'super-admin') {
    return null
  }

  const { payload } = props

  const [autoApproveNormalVisitors, visitorsRes, pendingRes] = await Promise.all([
    getAutoApproveNormalVisitors(payload),
    payload.find({
      collection: 'users',
      overrideAccess: true,
      where: { role: { equals: 'visitor' } },
      depth: 0,
      pagination: false,
      sort: ['-createdAt', '-id'],
      select: {
        name: true,
        email: true,
        trustLevel: true,
      },
    }),
    payload.find({
      collection: 'comments',
      overrideAccess: true,
      where: { status: { equals: 'pending' } },
      depth: 0,
      pagination: false,
      select: {
        author: true,
      },
    }),
  ])

  const pendingByAuthor = new Map<number, number>()
  for (const doc of pendingRes.docs) {
    const authorId = extractRelationId(doc.author)
    if (authorId != null) {
      pendingByAuthor.set(authorId, (pendingByAuthor.get(authorId) ?? 0) + 1)
    }
  }

  const visitors: VisitorTrustItem[] = visitorsRes.docs.map((u) => ({
    id: u.id,
    name: u.name?.trim() || '未命名访客',
    email: u.email,
    trustLevel: u.trustLevel === 'trusted' ? 'trusted' : 'normal',
    pendingCount: pendingByAuthor.get(u.id) ?? 0,
  }))

  return (
    <CommentsModerationClient
      initialVisitors={visitors}
      initialPendingTotal={pendingRes.docs.length}
      initialAutoApproveAll={autoApproveNormalVisitors}
    />
  )
}
