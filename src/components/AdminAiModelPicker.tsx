'use client'

import { useForm, useFormFields } from '@payloadcms/ui'
import React, { useState } from 'react'

export function AdminAiModelPicker() {
  const { dispatchFields, setModified } = useForm()
  const apiBaseUrl = useFormFields(([fields]) => fields.aiApiBaseUrl?.value as string | undefined)
  const apiKey = useFormFields(([fields]) => fields.aiApiKey?.value as string | undefined)
  const currentModel = useFormFields(([fields]) => fields.aiModel?.value as string | undefined)

  const [models, setModels] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fetched, setFetched] = useState(false)

  const handleFetchModels = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/ai-models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiBaseUrl: apiBaseUrl || '',
          apiKey: apiKey || '',
        }),
      })
      const data = (await res.json()) as { models?: string[]; error?: string }
      if (!res.ok) {
        setError(data.error || '拉取模型列表失败。')
        return
      }
      setModels(data.models ?? [])
      setFetched(true)
    } catch {
      setError('请求失败，请检查网络或接口地址。')
    } finally {
      setLoading(false)
    }
  }

  const handleSelectModel = (modelId: string) => {
    dispatchFields({
      type: 'UPDATE',
      path: 'aiModel',
      value: modelId,
    })
    setModified(true)
  }

  return (
    <div className="qd-model-picker">
      <div className="qd-model-picker-head">
        <button
          type="button"
          className="qd-md-btn qd-md-btn--ghost"
          disabled={loading}
          onClick={() => void handleFetchModels()}
        >
          {loading ? '正在拉取模型…' : fetched ? '刷新可用模型列表' : '从当前接口拉取可用模型'}
        </button>
        {fetched && !error && (
          <span className="qd-model-count">共发现 {models.length} 个模型，点击下方标签即可选用</span>
        )}
      </div>

      {error && <p className="qd-model-err">{error}</p>}

      {models.length > 0 && (
        <div className="qd-model-chips" role="listbox" aria-label="可用模型列表">
          {models.map((id) => {
            const active = currentModel?.trim() === id
            return (
              <button
                key={id}
                type="button"
                role="option"
                aria-selected={active}
                className={active ? 'qd-model-chip is-active' : 'qd-model-chip'}
                onClick={() => handleSelectModel(id)}
              >
                {id}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
