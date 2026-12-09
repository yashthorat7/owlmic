import { useState } from 'react'
import copy from '@shared/design/copy.json'
import closeIcon from '@shared/assets/icons/close.svg?raw'
import {
  LINUX_CURL_CMD,
  LINUX_FORMATS,
  LINUX_WGET_CMD,
  PLATFORM_ASSETS,
  VERSION,
  type PlatformAsset,
} from '../data/releases'
import type { RouteId } from '../routes'
import { PlatformIcon } from './PlatformIcon'
import { SharedIcon } from './SharedIcon'

interface DownloadModalProps {
  initialPlatform?: PlatformAsset['id']
  onClose: () => void
  onNavigate: (route: RouteId) => void
}

const PLATFORM_HINTS: Record<PlatformAsset['id'], string> = {
  windows: 'Run installer on Windows 10 / 11',
  linux: 'Static x86_64 build: AppImage, .deb, .rpm, .tar.gz, or CLI',
  android: 'Sideload APK on Android 8.0+',
}

const SETUP_STEPS = [
  { step: '1. Install', detail: 'Desktop server + Android APK' },
  { step: '2. Pair', detail: 'USB cable or 4-digit Wi-Fi code' },
  { step: '3. Stream', detail: 'Pick Owlmic Mic & Cam in apps' },
] as const

export function DownloadModal({
  initialPlatform,
  onClose,
  onNavigate,
}: DownloadModalProps) {
  const [copiedCmd, setCopiedCmd] = useState<'curl' | 'wget' | null>(null)

  const goTo = (route: RouteId) => {
    onClose()
    onNavigate(route)
  }

  const copyCommand = async (kind: 'curl' | 'wget') => {
    const cmd = kind === 'curl' ? LINUX_CURL_CMD : LINUX_WGET_CMD
    try {
      await navigator.clipboard.writeText(cmd)
      setCopiedCmd(kind)
      window.setTimeout(() => setCopiedCmd(null), 1800)
    } catch {
      setCopiedCmd(null)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card modal-card--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2 id="download-modal-title" className="modal-title">
            Download {copy.names.product}
            <span className="mono modal-version">v{VERSION}</span>
          </h2>
          <button
            type="button"
            className="modal-close"
            aria-label={copy.messages['ui.close']}
            onClick={onClose}
          >
            <SharedIcon src={closeIcon} size={16} />
          </button>
        </div>

        <div className="modal-rows">
          {PLATFORM_ASSETS.map((asset) => (
            <div
              key={asset.id}
              className={`modal-row ${initialPlatform === asset.id ? 'is-highlighted' : ''}`}
            >
              <span className="icon-box">
                <PlatformIcon platform={asset.id} size={18} />
              </span>
              <div className="modal-row-body">
                <div className="modal-row-top">
                  <span className="row-title">{asset.platform}</span>
                  <span className="row-meta mono">{asset.file}</span>
                </div>
                <span className="row-sub">{PLATFORM_HINTS[asset.id]}</span>
              </div>
              <a
                href={asset.href}
                target="_blank"
                rel="noopener noreferrer"
                className="row-action"
              >
                Download
              </a>
            </div>
          ))}
        </div>

        <div
          className="modal-linux-box"
          aria-label="Linux terminal and package options"
        >
          <div className="modal-linux-head">
            <span className="modal-guide-title">
              Linux Quick Install (All Distros)
            </span>
            <div className="modal-linux-formats">
              {LINUX_FORMATS.map((fmt) => (
                <a
                  key={fmt.label}
                  href={fmt.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="modal-format-pill"
                  title={fmt.hint}
                >
                  <span className="mono">{fmt.label}</span>
                  <span className="modal-format-hint">{fmt.hint}</span>
                </a>
              ))}
            </div>
          </div>

          <div className="modal-cli-row">
            <code className="modal-cli-code mono">{LINUX_CURL_CMD}</code>
            <button
              type="button"
              className="modal-copy-btn"
              onClick={() => copyCommand('curl')}
            >
              {copiedCmd === 'curl' ? 'Copied' : 'Copy curl'}
            </button>
            <button
              type="button"
              className="modal-copy-btn"
              onClick={() => copyCommand('wget')}
            >
              {copiedCmd === 'wget' ? 'Copied' : 'Copy wget'}
            </button>
          </div>
        </div>

        <div className="modal-guide" aria-label="Quick setup instructions">
          {SETUP_STEPS.map((item) => (
            <div className="modal-guide-step" key={item.step}>
              <h3 className="modal-guide-title">{item.step}</h3>
              <p className="modal-guide-text">{item.detail}</p>
            </div>
          ))}
        </div>

        <div className="modal-foot">
          <button
            type="button"
            className="modal-naked-btn"
            onClick={() => goTo('versions')}
          >
            Versions
          </button>
          <button
            type="button"
            className="modal-naked-btn"
            onClick={() => goTo('docs')}
          >
            Docs
          </button>
        </div>
      </div>
    </div>
  )
}
