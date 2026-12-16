import type { CollectionConfig } from 'payload'

import { isStaff } from '@/access/roles'

export const Tags: CollectionConfig = {
  slug: 'tags',
  labels: {
    singular: '标签',
    plural: '标签',
  },
  admin: {
    group: '分类与导航',
    useAsTitle: 'name',
    description: '细碎的关键词索引（例如：Next.js、排障），一篇文章可以贴多个标签。',
  },
  access: {
    read: () => true,
    create: isStaff,
    update: isStaff,
    delete: isStaff,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: '标签名称',
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      label: '网址别名',
      admin: {
        description: '用于网址的英文短名，例如 nextjs',
      },
    },
  ],
}
