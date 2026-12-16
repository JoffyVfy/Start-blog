/**
 * GitHub / VS Code compatible heading slugifier.
 * Produces deterministic anchor IDs for Markdown TOC links like `[1. 快速开始](#1-快速开始)`.
 */
export function stripMarkdownInline(raw: string): string {
  return raw
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/<[^>]+>/g, '')
    .trim()
}

export function slugifyGithubHeading(text: string): string {
  const plain = stripMarkdownInline(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s\-_]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
  return plain
}

export function createHeadingSlugger() {
  const counts = new Map<string, number>()
  return (text: string, fallbackIndex: number): string => {
    const base = slugifyGithubHeading(text) || `section-${fallbackIndex}`
    const prev = counts.get(base) ?? 0
    counts.set(base, prev + 1)
    return prev === 0 ? base : `${base}-${prev}`
  }
}

function normalizeForLooseMatch(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
}

export function findHeadingByHash(
  container: ParentNode,
  rawHash: string,
): HTMLHeadingElement | null {
  let decoded = rawHash.replace(/^#/, '')
  try {
    decoded = decodeURIComponent(decoded)
  } catch {
    // keep raw hash if malformed percent-encoding
  }
  const targetLower = decoded.trim().toLowerCase()
  if (!targetLower) return null

  const headings = Array.from(
    container.querySelectorAll<HTMLHeadingElement>('h1, h2, h3, h4, h5, h6'),
  )

  // 1. Exact id match
  for (const h of headings) {
    if (h.id === decoded || h.id.toLowerCase() === targetLower) {
      return h
    }
  }

  // 2. GitHub-slugified match against heading text
  for (const h of headings) {
    const slug = slugifyGithubHeading(h.textContent || '')
    if (slug && slug === targetLower) {
      return h
    }
  }

  // 3. Loose alphanumeric/CJK match (handles punctuation differences between VS Code / Typora / GitHub)
  const looseTarget = normalizeForLooseMatch(decoded)
  if (looseTarget) {
    for (const h of headings) {
      if (normalizeForLooseMatch(h.id) === looseTarget) return h
      if (normalizeForLooseMatch(h.textContent || '') === looseTarget) return h
    }
  }

  return null
}
