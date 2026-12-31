import type { GlobalConfig } from 'payload'

import { isStaff, isSuperAdmin } from '@/access/roles'

export const CommentSettings: GlobalConfig = {
  slug: 'comment-settings',
  label: '评论审核全局策略',
  admin: {
    group: '站点配置',
  },
  access: {
    read: isStaff,
    update: isSuperAdmin,
  },
  fields: [
    {
      name: 'autoApproveNormalVisitors',
      type: 'checkbox',
      defaultValue: false,
      required: true,
      label: '普通访客默认免审（一键放审模式）',
      admin: {
        description:
          '开启后，所有普通访客发表评论均直接通过（作者与超级管理员始终默认免审）；关闭后恢复按用户信任等级审核。',
      },
    },
    {
      name: 'openNewUserAccess',
      type: 'checkbox',
      defaultValue: false,
      required: true,
      label: '一键开放新用户权限（发文 + 评论免审）',
      admin: {
        description:
          '开启后，新注册用户将自动获得作者角色（可直接发布文章）与评论免审直发权限；关闭后新注册用户恢复为需审核的普通访客。',
      },
    },
  ],
}
