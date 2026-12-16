export type TaxonomyTone = 'sky' | 'violet' | 'indigo' | 'amber' | 'emerald' | 'rose'

const TONES: TaxonomyTone[] = ['sky', 'violet', 'indigo', 'amber', 'emerald', 'rose']

const FIXED_CATEGORY_TONES: Record<string, TaxonomyTone> = {
  语言: 'sky',
  language: 'sky',
  算法: 'violet',
  'suan-fa': 'violet',
  计算机网络: 'indigo',
  'ji-suan-ji-wang-luo': 'indigo',
  小技巧: 'amber',
  'xiao-ji-qiao': 'amber',
  实用技巧: 'amber',
  闲言碎语: 'emerald',
  'xian-yan-sui-yu': 'emerald',
  随笔: 'emerald',
  随笔杂谈: 'emerald',
}

export function getTaxonomyTone(nameOrSlug?: string | null): TaxonomyTone {
  const key = (nameOrSlug || '').trim().toLowerCase()
  if (!key) return 'emerald'
  if (FIXED_CATEGORY_TONES[key]) return FIXED_CATEGORY_TONES[key]
  if (nameOrSlug && FIXED_CATEGORY_TONES[nameOrSlug.trim()]) {
    return FIXED_CATEGORY_TONES[nameOrSlug.trim()]
  }
  let hash = 0
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0
  }
  return TONES[hash % TONES.length]
}
