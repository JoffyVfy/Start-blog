'use server'

import { revalidatePath } from 'next/cache'
import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'

import { isStaffUser } from '@/access/roles'
import config from '@/payload.config'

export type TaskActionState = {
  error?: string
  success?: string
}

const VALID_STATUS = new Set(['todo', 'doing', 'done'] as const)
const VALID_TONE = new Set(['amber', 'sky', 'mint', 'violet'] as const)
const VALID_VIS = new Set(['public', 'private'] as const)

async function requireStaff() {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })
  if (!isStaffUser(user)) {
    return null
  }
  return { payload, user }
}

export async function createTaskAction(
  _prev: TaskActionState,
  formData: FormData,
): Promise<TaskActionState> {
  const ctx = await requireStaff()
  if (!ctx) return { error: '仅管理员与作者可新增便签。' }

  const title = String(formData.get('title') ?? '').trim()
  const note = String(formData.get('note') ?? '').trim()
  const rawStatus = String(formData.get('status') ?? 'todo')
  const rawTone = String(formData.get('tone') ?? 'amber')
  const rawVis = String(formData.get('visibility') ?? 'public')

  if (!title) return { error: '请填写便签或待办内容。' }
  if (title.length > 120) return { error: '标题最多 120 字。' }

  const status = (VALID_STATUS.has(rawStatus as 'todo' | 'doing' | 'done') ? rawStatus : 'todo') as
    | 'todo'
    | 'doing'
    | 'done'
  const tone = (VALID_TONE.has(rawTone as 'amber' | 'sky' | 'mint' | 'violet')
    ? rawTone
    : 'amber') as 'amber' | 'sky' | 'mint' | 'violet'
  const visibility = (VALID_VIS.has(rawVis as 'public' | 'private') ? rawVis : 'public') as
    | 'public'
    | 'private'

  await ctx.payload.create({
    collection: 'tasks',
    overrideAccess: false,
    user: ctx.user,
    data: {
      title,
      note: note || undefined,
      status,
      tone,
      visibility,
      completedAt: status === 'done' ? new Date().toISOString() : undefined,
    },
  })

  revalidatePath('/tasks')
  return { success: '已添加到便签清单。' }
}

export async function updateTaskStatusAction(formData: FormData) {
  const ctx = await requireStaff()
  if (!ctx) return

  const id = Number(formData.get('taskId'))
  const nextStatus = String(formData.get('nextStatus') ?? 'todo')
  if (!Number.isFinite(id) || !VALID_STATUS.has(nextStatus as 'todo' | 'doing' | 'done')) {
    return
  }

  await ctx.payload.update({
    collection: 'tasks',
    id,
    overrideAccess: false,
    user: ctx.user,
    data: {
      status: nextStatus as 'todo' | 'doing' | 'done',
      completedAt: nextStatus === 'done' ? new Date().toISOString() : null,
    },
  })

  revalidatePath('/tasks')
}

export async function deleteTaskAction(formData: FormData) {
  const ctx = await requireStaff()
  if (!ctx) return

  const id = Number(formData.get('taskId'))
  if (!Number.isFinite(id)) return

  await ctx.payload.delete({
    collection: 'tasks',
    id,
    overrideAccess: false,
    user: ctx.user,
  })

  revalidatePath('/tasks')
}
