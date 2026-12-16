import type { CollectionConfig } from 'payload'

import { getUserId, isAdminAccess, isSuperAdmin, isSuperAdminField } from '@/access/roles'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: '用户',
    plural: '用户',
  },
  admin: {
    group: '互动与用户',
    useAsTitle: 'email',
  },
  auth: {
    // 登录态保持 30 天，避免开发和日常使用期间频繁掉登录
    tokenExpiration: 60 * 60 * 24 * 30,
  },
  access: {
    // 只有管理员与作者可以进入 /admin 管理面板，注册访客一律拦截
    admin: isAdminAccess,
    read: ({ req: { user } }) => {
      if (user?.role === 'super-admin') {
        return true
      }
      const userId = getUserId(user)
      if (userId != null) {
        return { id: { equals: userId } }
      }
      return false
    },
    // 禁止通过公开 REST API 直接注册，注册必须走 /register 服务端校验动作
    create: isSuperAdmin,
    update: ({ req: { user } }) => {
      if (user?.role === 'super-admin') {
        return true
      }
      const userId = getUserId(user)
      if (userId != null) {
        return { id: { equals: userId } }
      }
      return false
    },
    delete: isSuperAdmin,
  },
  fields: [
    // Email added by default
    {
      name: 'name',
      type: 'text',
      label: '显示名称',
      admin: {
        description: '前台展示用的昵称，邮箱不会显示给访客',
      },
    },
    {
      name: 'avatarUrl',
      type: 'text',
      label: '自定义头像',
      admin: {
        description: '留空则默认取显示名称首字作为头像',
      },
    },
    {
      name: 'role',
      type: 'select',
      label: '角色',
      defaultValue: 'visitor',
      required: true,
      options: [
        { label: '超级管理员', value: 'super-admin' },
        { label: '作者', value: 'author' },
        { label: '访客', value: 'visitor' },
      ],
      access: {
        // 只有超级管理员可以设定或变更角色，防止普通用户越权提权
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
      admin: {
        description: '决定登录后进入后台还是前台；访客仅可浏览与互动',
      },
    },
    {
      name: 'trustLevel',
      type: 'select',
      label: '互动权限等级',
      defaultValue: 'normal',
      required: true,
      options: [
        { label: '普通用户（评论需审核）', value: 'normal' },
        { label: '信任用户（评论免审直发）', value: 'trusted' },
      ],
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
      admin: {
        description: '控制发表评论时是否需要管理员或作者审核',
      },
    },
    {
      name: 'privateArticlePassword',
      type: 'text',
      label: '个人私密文章密码摘要',
      access: {
        read: isSuperAdminField,
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
      admin: {
        hidden: true,
      },
    },
    {
      name: 'privatePasswordVersion',
      type: 'text',
      label: '私密密码版本',
      access: {
        read: isSuperAdminField,
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
      admin: {
        hidden: true,
      },
    },
  ],
}
