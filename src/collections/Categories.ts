import type { CollectionConfig } from 'payload'

import { isStaff } from '@/access/roles'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: {
    singular: '分类',
    plural: '分类',
  },
  admin: {
    group: '分类与导航',
    useAsTitle: 'name',
    description: '按大领域划分的日常分类（例如：技术笔记、随笔、读书），每篇文章选一个主分类。',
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
      label: '分类名称',
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      label: '网址别名',
      admin: {
        description: '用于网址的英文短名，例如 frontend，创建后不要随意修改',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: '简介',
    },
  ],
}
