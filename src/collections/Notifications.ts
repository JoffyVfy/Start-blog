import type { CollectionConfig } from 'payload'

import { getUserId, getUserRole, isSuperAdmin, isSuperAdminField } from '@/access/roles'

export const Notifications: CollectionConfig = {
  slug: 'notifications',
  labels: {
    singular: '站内通知',
    plural: '站内通知',
  },
  admin: {
    group: '互动与用户',
    useAsTitle: 'title',
    defaultColumns: ['title', 'type', 'recipient', 'isRead', 'createdAt'],
  },
  access: {
    read: ({ req: { user } }) => {
      if (getUserRole(user) === 'super-admin') {
        return true
      }
      const userId = getUserId(user)
      if (userId != null) {
        return { recipient: { equals: userId } }
      }
      return false
    },
    create: isSuperAdmin,
    update: ({ req: { user } }) => {
      if (getUserRole(user) === 'super-admin') {
        return true
      }
      const userId = getUserId(user)
      if (userId != null) {
        return { recipient: { equals: userId } }
      }
      return false
    },
    delete: ({ req: { user } }) => {
      if (getUserRole(user) === 'super-admin') {
        return true
      }
      const userId = getUserId(user)
      if (userId != null) {
        return { recipient: { equals: userId } }
      }
      return false
    },
  },
  fields: [
    {
      name: 'recipient',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      label: '接收用户',
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      label: '通知类型',
      options: [
        { label: '评论被回复', value: 'comment_reply' },
        { label: '文章新评论', value: 'article_comment' },
        { label: '全站新评论', value: 'admin_comment' },
        { label: '评论审核通过', value: 'comment_approved' },
        { label: '评论未通过 / 下架', value: 'comment_rejected' },
      ],
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
    },
    {
      name: 'title',
      type: 'text',
      required: true,
      label: '通知标题',
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
    },
    {
      name: 'message',
      type: 'textarea',
      required: true,
      label: '通知内容',
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
    },
    {
      name: 'link',
      type: 'text',
      label: '跳转链接',
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
    },
    {
      name: 'article',
      type: 'relationship',
      relationTo: 'articles',
      label: '关联文章',
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
    },
    {
      name: 'comment',
      type: 'relationship',
      relationTo: 'comments',
      label: '关联评论',
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
    },
    {
      name: 'isRead',
      type: 'checkbox',
      defaultValue: false,
      required: true,
      index: true,
      label: '已读',
    },
    {
      name: 'dedupeKey',
      type: 'text',
      index: true,
      label: '防重标识',
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
      admin: {
        readOnly: true,
      },
    },
  ],
  timestamps: true,
}
