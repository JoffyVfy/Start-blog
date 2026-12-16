'use client'

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

export type AmbientScene = 'rain' | 'wind' | 'fire' | 'cafe'

export const AMBIENT_SCENES: {
  id: AmbientScene
  label: string
  desc: string
  tone: 'sky' | 'mint' | 'amber' | 'violet'
  src: string
}[] = [
  { id: 'rain', label: '细雨', desc: '真实绵绵细雨实录', tone: 'sky', src: '/sounds/rain.mp3' },
  { id: 'wind', label: '晚风', desc: '真实林间微风实录', tone: 'mint', src: '/sounds/wind.mp3' },
  { id: 'fire', label: '炉火', desc: '真实篝火木柴噼啪', tone: 'amber', src: '/sounds/fire.mp3' },
  { id: 'cafe', label: '咖啡馆', desc: '真实咖啡馆轻柔氛围', tone: 'violet', src: '/sounds/cafe.mp3' },
]

type AmbientContextValue = {
  playing: boolean
  scene: AmbientScene
  volume: number
  togglePlay: () => void
  selectScene: (next: AmbientScene) => void
  setVolume: (next: number) => void
}

const AmbientContext = createContext<AmbientContextValue | null>(null)

export function useAmbientSound() {
  const ctx = useContext(AmbientContext)
  if (!ctx) {
    throw new Error('useAmbientSound must be used inside AmbientSoundProvider')
  }
  return ctx
}

export function AmbientSoundProvider({ children }: { children: React.ReactNode }) {
  const [playing, setPlaying] = useState(false)
  const [scene, setScene] = useState<AmbientScene>('rain')
  const [volume, setVolumeState] = useState(0.55)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const fadeTimerRef = useRef<number | null>(null)

  const clearFade = () => {
    if (fadeTimerRef.current !== null) {
      window.clearInterval(fadeTimerRef.current)
      fadeTimerRef.current = null
    }
  }

  const fadeTo = useCallback((audio: HTMLAudioElement, targetVol: number, onDone?: () => void) => {
    clearFade()
    const startVol = audio.volume
    const steps = 12
    const stepMs = 24
    let currentStep = 0
    fadeTimerRef.current = window.setInterval(() => {
      currentStep += 1
      const progress = Math.min(1, currentStep / steps)
      audio.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * progress))
      if (progress >= 1) {
        clearFade()
        onDone?.()
      }
    }, stepMs)
  }, [])

  const getOrCreateAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio()
      audio.loop = true
      audio.preload = 'none'
      audio.volume = 0
      audioRef.current = audio
    }
    return audioRef.current
  }, [])

  const playScene = useCallback(
    async (targetScene: AmbientScene, targetVol: number) => {
      const meta = AMBIENT_SCENES.find((s) => s.id === targetScene) ?? AMBIENT_SCENES[0]
      const audio = getOrCreateAudio()
      clearFade()

      if (!audio.src.endsWith(meta.src)) {
        audio.src = meta.src
        audio.load()
      }

      audio.volume = 0
      try {
        await audio.play()
        setPlaying(true)
        fadeTo(audio, targetVol)
      } catch {
        setPlaying(false)
      }
    },
    [fadeTo, getOrCreateAudio],
  )

  const stopPlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio) {
      setPlaying(false)
      return
    }
    setPlaying(false)
    fadeTo(audio, 0, () => {
      audio.pause()
    })
  }, [fadeTo])

  const togglePlay = useCallback(() => {
    if (playing) {
      stopPlay()
    } else {
      void playScene(scene, volume)
    }
  }, [playing, playScene, scene, stopPlay, volume])

  const selectScene = useCallback(
    (next: AmbientScene) => {
      setScene(next)
      void playScene(next, volume)
    },
    [playScene, volume],
  )

  const setVolume = useCallback((next: number) => {
    const clamped = Math.min(1, Math.max(0, next))
    setVolumeState(clamped)
    const audio = audioRef.current
    if (audio && !audio.paused) {
      clearFade()
      audio.volume = clamped
    }
  }, [])

  useEffect(() => {
    return () => {
      clearFade()
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.src = ''
      }
    }
  }, [])

  return (
    <AmbientContext.Provider
      value={{ playing, scene, volume, togglePlay, selectScene, setVolume }}
    >
      {children}
    </AmbientContext.Provider>
  )
}
