import { headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { redirect } from 'next/navigation.js'
import { getPayload } from 'payload'

import { isStaffUser } from '@/access/roles'
import { BlogNav } from '@/components/BlogNav'
import { convertLexicalToMarkdown } from '@/lib/lexical-to-markdown'
import config from '@/payload.config'
import { WriteWorkspace, type InitialEditArticle } from './WriteWorkspace'
import './write.css'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '写作',
}

export default async function WritePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string | string[] }>
}) {
  const [{ edit: editParam }, payload, requestHeaders] = await Promise.all([
    searchParams,
    getPayload({ config }),
    getHeaders(),
  ])
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    redirect('/login?redirect=%2Fwrite')
  }

  if (!isStaffUser(user)) {
    return (
      <>
        <BlogNav current="/write" />
        <main className="content-shell write-page">
          <div className="write-no-perm">
            <h1>仅作者与管理员可进入写作台</h1>
            <p>当前登录账号为普通访客角色，你可以自由浏览文章、点赞和发表评论。</p>
            <Link href="/" className="write-publish-btn">
              返回首页
            </Link>
          </div>
        </main>
      </>
    )
  }

  const rawEditId = typeof editParam === 'string' && /^\d+$/.test(editParam) ? Number(editParam) : null

  const [catsRes, tagsRes, editDoc] = await Promise.all([
    payload.find({
      collection: 'categories',
      overrideAccess: true,
      pagination: false,
      sort: 'name',
      select: { name: true },
    }),
    payload.find({
      collection: 'tags',
      overrideAccess: true,
      pagination: false,
      sort: 'name',
      select: { name: true },
    }),
    rawEditId
      ? payload
          .findByID({
            collection: 'articles',
            id: rawEditId,
            overrideAccess: false,
            user,
            depth: 1,
          })
          .catch(() => null)
      : Promise.resolve(null),
  ])

  const initialEdit: InitialEditArticle | undefined = editDoc
    ? {
        id: editDoc.id,
        slug: editDoc.slug || '',
        title: editDoc.title || '',
        markdown: convertLexicalToMarkdown(editDoc.content),
        categoryId:
          editDoc.category && typeof editDoc.category === 'object'
            ? String(editDoc.category.id)
            : typeof editDoc.category === 'number'
              ? String(editDoc.category)
              : '',
        tagIds: Array.isArray(editDoc.tags)
          ? editDoc.tags
              .map((t) => (typeof t === 'object' && t !== null ? Number(t.id) : Number(t)))
              .filter((n) => Number.isInteger(n) && n > 0)
          : [],
        visibility: editDoc.visibility === 'private' ? 'private' : 'public',
        isPinned: Boolean(editDoc.isPinned),
      }
    : undefined

  return (
    <>
      <BlogNav current="/write" />
      <main className="content-shell write-page">
        <WriteWorkspace
          categories={catsRes.docs.map((c) => ({ id: c.id, name: c.name }))}
          tags={tagsRes.docs.map((t) => ({ id: t.id, name: t.name }))}
          initialEdit={initialEdit}
        />
      </main>
    </>
  )
}
