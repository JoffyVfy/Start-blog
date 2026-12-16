import { RichText } from '@payloadcms/richtext-lexical/react'
import Link from 'next/link'
import { notFound } from 'next/navigation.js'
import { getPayload } from 'payload'

import { BlogNav } from '@/components/BlogNav'
import { hasRichTextContent, PageBlocks } from '@/components/PageBlocks'
import { findPublishedPageBySlug } from '@/lib/blog-posts'
import { decodeBlogSlug } from '@/lib/blog-slugs'
import { readPrivateModeState } from '@/lib/site-settings'
import config from '@/payload.config'
import '../../posts/[slug]/post.css'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: segment } = await params
  const slug = decodeBlogSlug(segment)
  const payload = await getPayload({ config })

  const { docs } = await payload.find({
    collection: 'pages',
    overrideAccess: true,
    where: {
      and: [
        { slug: { equals: slug } },
        { status: { equals: 'published' } },
        { deletedAt: { exists: false } },
      ],
    },
    depth: 1,
    limit: 1,
    select: {
      title: true,
      seoTitle: true,
      seoDescription: true,
      socialImage: true,
    },
  })

  const doc = docs[0]
  if (!doc) {
    return { title: '页面不存在', robots: { index: false, follow: false } }
  }

  const title = doc.seoTitle?.trim() || doc.title
  const image = typeof doc.socialImage === 'object' ? doc.socialImage?.url : null

  return {
    title,
    description: doc.seoDescription?.trim() || undefined,
    openGraph: {
      title,
      type: 'website',
      ...(image ? { images: [image] } : {}),
    },
  }
}

export default async function StandalonePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: segment } = await params
  const slug = decodeBlogSlug(segment)
  const payload = await getPayload({ config })
  const privateMode = await readPrivateModeState(payload)

  const pageDoc = await findPublishedPageBySlug(payload, slug, privateMode.unlocked)
  if (!pageDoc) {
    notFound()
  }

  const hideChrome = Boolean(pageDoc.hideChrome)
  const hasMainContent = hasRichTextContent(pageDoc.content)
  const hasBlocks = Array.isArray(pageDoc.blocks) && pageDoc.blocks.length > 0
  const shellClass = hasBlocks ? 'page-shell page-shell-wide' : 'post-wrap'

  return (
    <>
      {!hideChrome && <BlogNav current={`/pages/${encodeURIComponent(pageDoc.slug)}`} />}
      <main
        className="content-shell post-page"
        {...(hideChrome ? { 'data-hide-chrome': 'true' } : {})}
      >
        <div className={shellClass}>
          {!hideChrome && (
            <Link href="/" className="geek-back">
              ← 返回首页
            </Link>
          )}
          {hasMainContent || !hasBlocks ? (
            <article className="post-container">
              <h1 className="post-title">{pageDoc.title}</h1>
              {hasMainContent && pageDoc.content && (
                <div className="post-content">
                  <RichText data={pageDoc.content} />
                </div>
              )}
            </article>
          ) : (
            <header className="page-hero-header">
              <p className="geek-kicker" aria-hidden="true">
                ./pages/{pageDoc.slug}
              </p>
              <h1>{pageDoc.title}</h1>
            </header>
          )}

          {hasBlocks && (
            <PageBlocks blocks={pageDoc.blocks} includePrivate={privateMode.unlocked} />
          )}
        </div>
      </main>
    </>
  )
}
