import type { PlatformAsset } from '../data/releases'

interface PlatformIconProps {
  platform: PlatformAsset['id']
  size?: number
}

export function PlatformIcon({ platform, size = 18 }: PlatformIconProps) {
  if (platform === 'windows') {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="currentColor"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="8.2" height="8.2" rx="1" />
        <rect x="12.8" y="3" width="8.2" height="8.2" rx="1" />
        <rect x="3" y="12.8" width="8.2" height="8.2" rx="1" />
        <rect x="12.8" y="12.8" width="8.2" height="8.2" rx="1" />
      </svg>
    )
  }

  if (platform === 'linux') {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M12 2.2c-2.2 0-3.7 1.7-3.7 4.7 0 1.4-.6 2.5-1.5 4.2-.8 1.4-1.5 3-1.2 4.3.2.9 1.1 1.1 1.8.4l.7-.8c.2 1.8 1.2 3.4 3.2 3.8l-1.5.5c-.8.3-.7 1.3.2 1.3h1.6c.3 0 .4-.2.4-.5 0 .3.1.5.4.5H14c.9 0 1-1 .2-1.3l-1.5-.5c2-.4 3-2 3.2-3.8l.7.8c.7.7 1.6.5 1.8-.4.3-1.3-.4-2.9-1.2-4.3-.9-1.7-1.5-2.8-1.5-4.2C15.7 3.9 14.2 2.2 12 2.2zm-1.4 3.4a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5zm2.8 0a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5zm-1.4 4.3c1.8 0 2.9 2.1 2.9 4.7 0 2.3-1.1 3.6-2.9 3.6s-2.9-1.3-2.9-3.6c0-2.6 1.1-4.7 2.9-4.7z"
        />
        <path d="M10.4 7.7 12 9.1l1.6-1.4L12 7z" />
      </svg>
    )
  }

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        d="M8.1 10.6 5.8 6.4M15.9 10.6 18.2 6.4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        fillRule="evenodd"
        d="M3.5 18a8.5 8.5 0 0 1 17 0H3.5zm4.2-3.8a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zm6.4 0a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0z"
      />
    </svg>
  )
}
