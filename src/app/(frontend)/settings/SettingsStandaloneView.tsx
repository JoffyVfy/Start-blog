'use client'

import { useState } from 'react'

import { type SettingsSnapshot, SettingsTabbedBody } from '@/components/SettingsModalProvider'

export function SettingsStandaloneView({ snapshot }: { snapshot: SettingsSnapshot }) {
  const [activeTab, setActiveTab] = useState<'appearance' | 'ambient'>('appearance')

  return (
    <div className="settings-standalone-card">
      <SettingsTabbedBody
        snapshot={snapshot}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />
    </div>
  )
}
