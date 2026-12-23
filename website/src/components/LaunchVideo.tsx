import { useEffect, useRef, useState } from 'react'

export function LaunchVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)

  const stoppedByHand = useRef(false)

  // Plays only while it can be seen, and never against the visitor's wishes.
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) video.pause()
        else if (!stoppedByHand.current) void video.play().catch(() => {})
      },
      { threshold: 0.45 },
    )
    watcher.observe(video)
    return () => watcher.disconnect()
  }, [])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    stoppedByHand.current = !video.paused
    if (video.paused) {
      void video.play().catch(() => {})
    } else {
      video.pause()
    }
  }

  const handleTimeUpdate = () => {
    const video = videoRef.current
    if (!video || !video.duration) return
    setProgress((video.currentTime / video.duration) * 100)
  }

  const handleSeek = (value: string) => {
    const video = videoRef.current
    if (!video || !video.duration) return
    const pct = Number(value)
    video.currentTime = (pct / 100) * video.duration
    setProgress(pct)
  }

  return (
    <div
      className={`video-frame ${playing ? 'is-playing' : 'is-paused'}`}
      aria-label="Owlmic launch video player"
    >
      <video
        ref={videoRef}
        className="video-media"
        src="/owlmic-video.mp4"
        muted
        loop
        playsInline
        preload="metadata"
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={handleTimeUpdate}
      />

      <div className="video-controls" role="group" aria-label="Video controls">
        <button
          type="button"
          className="video-toggle-btn"
          aria-label={playing ? 'Pause video' : 'Play video'}
          onClick={togglePlay}
        >
          {playing ? (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              <rect x="2" y="1.5" width="2.8" height="9" rx="0.8" />
              <rect x="7.2" y="1.5" width="2.8" height="9" rx="0.8" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              <polygon points="2.5,1.5 10.5,6 2.5,10.5" />
            </svg>
          )}
        </button>

        <div className="video-progress-wrap">
          <div className="video-progress-track">
            <div
              className="video-progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
          <input
            type="range"
            className="video-progress-input"
            min={0}
            max={100}
            step={0.1}
            value={progress}
            aria-label="Seek video"
            onChange={(e) => handleSeek(e.target.value)}
          />
        </div>
      </div>
    </div>
  )
}
