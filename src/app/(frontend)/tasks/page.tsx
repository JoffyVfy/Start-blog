import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'

import { isStaffUser } from '@/access/roles'
import { BlogNav } from '@/components/BlogNav'
import config from '@/payload.config'
import { TasksBoard, type TaskItemView } from './TasksBoard'
import './tasks.css'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '便签',
}

export default async function TasksPage() {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })
  const canManage = isStaffUser(user)

  let tasks: TaskItemView[] = []
  try {
    const res = await payload.find({
      collection: 'tasks',
      overrideAccess: false,
      user: user ?? undefined,
      pagination: false,
      sort: ['-createdAt', '-id'],
      limit: 100,
    })
    tasks = res.docs.map((doc) => ({
      id: doc.id,
      title: doc.title,
      note: doc.note,
      status: doc.status,
      tone: doc.tone,
      visibility: doc.visibility,
      createdAt: doc.createdAt,
    }))
  } catch {
    tasks = []
  }

  return (
    <>
      <BlogNav current="/tasks" />
      <main className="content-shell tasks-page">
        <header className="tasks-header">
          <div>
            <p className="tasks-eyebrow">STICKY NOTES</p>
            <h1 className="tasks-title">便签</h1>
            <p className="tasks-subtitle">
              正在折腾的想法、待写选题和阶段进展，像便签一样随手贴在这里。
            </p>
          </div>
          <span className="tasks-count-pill">共 {tasks.length} 张便签</span>
        </header>

        <TasksBoard tasks={tasks} canManage={canManage} />
      </main>
    </>
  )
}
