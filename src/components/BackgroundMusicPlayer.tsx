'use client'

import { useEffect, useRef, useState } from 'react'

import './BackgroundMusicPlayer.css'

export function BackgroundMusicPlayer({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [volume, setVolume] = useState(0.4)

  // 遵守浏览器策略：绝不自动播放，必须由访客手动点击后才播放
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }
    audio.volume = volume
  }, [volume])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    const onEnded = () => setPlaying(false)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', onEnded)
    return () => {
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onEnded)
    }
  }, [])

  const togglePlay = () => {
    const audio = audioRef.current
    if (!audio) {
      return
    }
    if (audio.paused) {
      void audio.play().catch(() => setPlaying(false))
    } else {
      audio.pause()
    }
  }

  return (
    <div className={`bgm-player${expanded ? ' is-expanded' : ''}`}>
      <audio ref={audioRef} src={src} preload="none" loop />
      <button
        type="button"
        className="bgm-toggle"
        onClick={togglePlay}
        aria-label={playing ? '暂停背景音乐' : '播放背景音乐'}
        title={playing ? '暂停背景音乐' : '播放背景音乐'}
      >
        {playing ? '❚❚' : '♪'}
      </button>

      {expanded && (
        <div className="bgm-panel">
          <label className="bgm-volume">
            <span>音量</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              onChange={(e) => {
                const next = Number(e.target.value) / 100
                setVolume(next)
                if (audioRef.current) {
                  audioRef.current.volume = next
                }
              }}
              aria-label="背景音乐音量"
            />
          </label>
          <button
            type="button"
            className="bgm-collapse"
            onClick={() => setExpanded(false)}
            aria-label="收起播放器"
          >
            ×
          </button>
        </div>
      )}

      {!expanded && (
        <button
          type="button"
          className="bgm-expand"
          onClick={() => setExpanded(true)}
          aria-label="展开背景音乐设置"
          title="展开背景音乐设置"
        >
          ⚙
        </button>
      )}
    </div>
  )
}
