import type { CollectionConfig } from 'payload'

import { isStaff } from '@/access/roles'

export const Series: CollectionConfig = {
  slug: 'series',
  labels: {
    singular: '连载专题',
    plural: '连载专题',
  },
  admin: {
    group: '分类与导航',
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'updatedAt'],
    description: '仅用于有先后阅读顺序的多篇成套教程或连载；普通单篇文章留空，归入“分类”即可。',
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
      label: '系列名称',
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      label: '网址别名',
      admin: {
        description: '用于网址的短名，例如 nextjs-blog，创建后不要随意修改',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: '简介',
    },
    {
      name: 'coverImage',
      type: 'upload',
      relationTo: 'media',
      label: '封面图',
    },
  ],
}
