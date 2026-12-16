'use client'

import { useActionState, useEffect, useRef, useState, useTransition } from 'react'

import {
  createTaskAction,
  deleteTaskAction,
  type TaskActionState,
  updateTaskStatusAction,
} from './actions'

export type TaskItemView = {
  id: number
  title: string
  note?: string | null
  status: 'todo' | 'doing' | 'done'
  tone: 'amber' | 'sky' | 'mint' | 'violet'
  visibility: 'public' | 'private'
  createdAt: string
}

const TONE_OPTIONS: { key: TaskItemView['tone']; label: string }[] = [
  { key: 'amber', label: '暖琥珀' },
  { key: 'sky', label: '淡天蓝' },
  { key: 'mint', label: '薄荷绿' },
  { key: 'violet', label: '薰衣草紫' },
]

const HOLD_DURATION_MS = 620

function formatShortDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    timeZone: 'Asia/Shanghai',
  }).format(d)
}

function HoldToDeleteButton({
  taskId,
  onConfirm,
}: {
  taskId: number
  onConfirm: (id: number) => void
}) {
  const [holding, setHolding] = useState(false)
  const [fired, setFired] = useState(false)
  const timerRef = useRef<number | null>(null)

  const cancelHold = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setHolding(false)
  }

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const startHold = () => {
    if (fired) return
    setHolding(true)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      setHolding(false)
      setFired(true)
      onConfirm(taskId)
    }, HOLD_DURATION_MS)
  }

  return (
    <button
      type="button"
      className={`sticky-op-btn hold-delete-btn${holding ? ' is-holding' : ''}${fired ? ' is-fired' : ''}`}
      title="长按 0.6 秒确认删除"
      aria-label="长按确认删除"
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          e.preventDefault()
          startHold()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          cancelHold()
        }
      }}
    >
      <span className="hold-delete-fill" aria-hidden="true" />
      <span className="hold-delete-label">{fired ? '已删除' : '长按删除'}</span>
    </button>
  )
}

export function TasksBoard({
  tasks,
  canManage,
}: {
  tasks: TaskItemView[]
  canManage: boolean
}) {
  const [tone, setTone] = useState<TaskItemView['tone']>('amber')
  const [status, setStatus] = useState<TaskItemView['status']>('doing')
  const [visibility, setVisibility] = useState<TaskItemView['visibility']>('public')
  const [optimisticDone, setOptimisticDone] = useState<Record<number, boolean>>({})
  const [, startTransition] = useTransition()
  const formRef = useRef<HTMLFormElement>(null)

  const [state, formAction, isPending] = useActionState<TaskActionState, FormData>(
    async (prev, fd) => {
      const res = await createTaskAction(prev, fd)
      if (res.success) {
        formRef.current?.reset()
      }
      return res
    },
    {},
  )

  const handleToggleDone = (item: TaskItemView) => {
    const currentlyDone = optimisticDone[item.id] ?? item.status === 'done'
    const nextDone = !currentlyDone
    setOptimisticDone((prev) => ({ ...prev, [item.id]: nextDone }))

    // Let the stroke checkmark & strikethrough animation breathe before server list re-sorts
    window.setTimeout(() => {
      startTransition(async () => {
        const fd = new FormData()
        fd.set('taskId', String(item.id))
        fd.set('nextStatus', nextDone ? 'done' : 'todo')
        await updateTaskStatusAction(fd)
        setOptimisticDone((prev) => {
          const copy = { ...prev }
          delete copy[item.id]
          return copy
        })
      })
    }, 340)
  }

  const handleSetStatus = (taskId: number, nextStatus: TaskItemView['status']) => {
    startTransition(async () => {
      const fd = new FormData()
      fd.set('taskId', String(taskId))
      fd.set('nextStatus', nextStatus)
      await updateTaskStatusAction(fd)
    })
  }

  const handleDelete = (taskId: number) => {
    startTransition(async () => {
      const fd = new FormData()
      fd.set('taskId', String(taskId))
      await deleteTaskAction(fd)
    })
  }

  const doing = tasks.filter((t) => t.status === 'doing')
  const todo = tasks.filter((t) => t.status === 'todo')
  const done = tasks.filter((t) => t.status === 'done')

  const renderGroup = (
    groupTitle: string,
    groupSub: string,
    items: TaskItemView[],
    emptyText: string,
  ) => (
    <section className="tasks-group">
      <div className="tasks-group-head">
        <h2>{groupTitle}</h2>
        <span>
          {groupSub} · {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="tasks-empty">{emptyText}</p>
      ) : (
        <div className="tasks-sticky-grid">
          {items.map((item) => {
            const isDone = optimisticDone[item.id] ?? item.status === 'done'
            return (
              <article
                key={item.id}
                className={`sticky-note sticky-tone-${item.tone}${isDone ? ' is-done' : ''}`}
              >
                <div className="sticky-top">
                  {canManage ? (
                    <button
                      type="button"
                      className={`sticky-check stroke-check${isDone ? ' is-checked' : ''}`}
                      aria-pressed={isDone}
                      aria-label={isDone ? '恢复为待办' : '标为已完成'}
                      title={isDone ? '恢复为待办' : '标为已完成'}
                      onClick={() => handleToggleDone(item)}
                    >
                      <svg
                        className="stroke-check-svg"
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path className="stroke-check-path" d="M4.5 12.75l5 5 10-10.5" />
                      </svg>
                    </button>
                  ) : (
                    <span
                      className={`sticky-dot sticky-dot-${item.tone}`}
                      aria-hidden="true"
                    />
                  )}

                  <div className="sticky-body">
                    <h3 className="sticky-title">
                      <span className="sticky-title-text">{item.title}</span>
                    </h3>
                    {item.note && <p className="sticky-note-text">{item.note}</p>}
                  </div>
                </div>

                <div className="sticky-foot">
                  <div className="sticky-meta">
                    <time dateTime={item.createdAt}>{formatShortDate(item.createdAt)}</time>
                    {item.visibility === 'private' && (
                      <span className="sticky-private-tag">仅自己可见</span>
                    )}
                  </div>

                  {canManage && (
                    <div className="sticky-ops">
                      {item.status === 'todo' && !isDone && (
                        <button
                          type="button"
                          className="sticky-op-btn"
                          onClick={() => handleSetStatus(item.id, 'doing')}
                        >
                          开始做
                        </button>
                      )}
                      {item.status === 'doing' && !isDone && (
                        <button
                          type="button"
                          className="sticky-op-btn"
                          onClick={() => handleSetStatus(item.id, 'todo')}
                        >
                          转为待办
                        </button>
                      )}
                      <HoldToDeleteButton taskId={item.id} onConfirm={handleDelete} />
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )

  return (
    <div className="tasks-board">
      {canManage && (
        <form ref={formRef} action={formAction} className="tasks-composer">
          <input type="hidden" name="tone" value={tone} />
          <input type="hidden" name="status" value={status} />
          <input type="hidden" name="visibility" value={visibility} />

          <div className="tasks-composer-inputs">
            <input
              name="title"
              type="text"
              required
              maxLength={120}
              placeholder="随手贴一张便签或待办（例如：写一篇关于 Next.js 缓存的文章）…"
              className="tasks-title-input"
            />
            <textarea
              name="note"
              rows={2}
              maxLength={600}
              placeholder="补充想法或细节（选填）"
              className="tasks-note-input"
            />
          </div>

          <div className="tasks-composer-bar">
            <div className="tasks-composer-options">
              <div className="tasks-tone-picker" role="radiogroup" aria-label="选择便签颜色">
                {TONE_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={tone === opt.key}
                    aria-label={opt.label}
                    title={opt.label}
                    className={`tone-swatch tone-swatch-${opt.key}${tone === opt.key ? ' is-selected' : ''}`}
                    onClick={() => setTone(opt.key)}
                  />
                ))}
              </div>

              <div className="tasks-seg">
                <button
                  type="button"
                  className={status === 'doing' ? 'is-active' : ''}
                  onClick={() => setStatus('doing')}
                >
                  进行中
                </button>
                <button
                  type="button"
                  className={status === 'todo' ? 'is-active' : ''}
                  onClick={() => setStatus('todo')}
                >
                  待办
                </button>
              </div>

              <button
                type="button"
                className={`tasks-vis-btn${visibility === 'private' ? ' is-private' : ''}`}
                onClick={() => setVisibility((v) => (v === 'public' ? 'private' : 'public'))}
              >
                {visibility === 'public' ? '公开' : '仅自己可见'}
              </button>
            </div>

            <button type="submit" className="tasks-submit-btn" disabled={isPending}>
              {isPending ? '贴上中…' : '贴上便签'}
            </button>
          </div>

          {state.error && (
            <p className="tasks-feedback tasks-feedback--err" role="alert">
              {state.error}
            </p>
          )}
        </form>
      )}

      {renderGroup('正在折腾', '进行中', doing, '目前没有正在进行的事项。')}
      {renderGroup('待办与选题', '计划中', todo, '清单很清爽，还没有待办事项。')}
      {done.length > 0 && renderGroup('已完成', '归档记录', done, '')}
    </div>
  )
}
