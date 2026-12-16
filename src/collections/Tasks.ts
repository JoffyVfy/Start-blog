import type { CollectionConfig } from 'payload'

import { isStaff, isStaffUser } from '@/access/roles'

export const Tasks: CollectionConfig = {
  slug: 'tasks',
  labels: {
    singular: '便签与清单',
    plural: '便签与清单',
  },
  admin: {
    group: '内容创作',
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'tone', 'visibility', 'updatedAt'],
    description: '记录灵感便签、待写选题与进行中的计划；也可以在前台 /tasks 页面直接新增与勾选。',
  },
  access: {
    read: ({ req: { user } }) => {
      if (isStaffUser(user)) return true
      return { visibility: { equals: 'public' } }
    },
    create: isStaff,
    update: isStaff,
    delete: isStaff,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      maxLength: 120,
      label: '标题 / 待办内容',
    },
    {
      name: 'note',
      type: 'textarea',
      maxLength: 600,
      label: '补充便签（选填）',
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'todo',
      label: '状态',
      options: [
        { label: '进行中', value: 'doing' },
        { label: '待办 / 选题', value: 'todo' },
        { label: '已完成', value: 'done' },
      ],
    },
    {
      name: 'tone',
      type: 'select',
      required: true,
      defaultValue: 'amber',
      label: '便签色',
      options: [
        { label: '暖琥珀', value: 'amber' },
        { label: '淡天蓝', value: 'sky' },
        { label: '薄荷绿', value: 'mint' },
        { label: '薰衣草紫', value: 'violet' },
      ],
    },
    {
      name: 'visibility',
      type: 'select',
      required: true,
      defaultValue: 'public',
      label: '可见范围',
      options: [
        { label: '公开展示', value: 'public' },
        { label: '仅管理员可见', value: 'private' },
      ],
    },
    {
      name: 'completedAt',
      type: 'date',
      label: '完成时间',
      admin: {
        position: 'sidebar',
      },
    },
  ],
}
