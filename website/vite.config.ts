import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const SHARED_DIR = path.resolve(import.meta.dirname, '../shared')
const PROTOTYPES_DIR = path.join(SHARED_DIR, 'design/prototypes')

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}

const SHARED_PUBLIC_ASSETS: Record<
  string,
  { filePath: string; contentType: string }
> = {
  '/icon.svg': {
    filePath: path.join(SHARED_DIR, 'assets/brand/icon.svg'),
    contentType: 'image/svg+xml',
  },
  '/icon-badge.svg': {
    filePath: path.join(SHARED_DIR, 'assets/brand/icon-badge.svg'),
    contentType: 'image/svg+xml',
  },
  '/owlmic-wordmark.svg': {
    filePath: path.join(SHARED_DIR, 'assets/brand/owlmic-wordmark.svg'),
    contentType: 'image/svg+xml',
  },
  '/favicon.ico': {
    filePath: path.resolve(
      import.meta.dirname,
      '../scripts/packaging/windows/owlmic.ico',
    ),
    contentType: 'image/x-icon',
  },
}

const SHARED_MOUNT_DIRS: Array<{ prefix: string; dir: string }> = [
  { prefix: '/prototypes/', dir: PROTOTYPES_DIR },
  { prefix: '/assets/brand/', dir: path.join(SHARED_DIR, 'assets/brand') },
  { prefix: '/assets/icons/', dir: path.join(SHARED_DIR, 'assets/icons') },
]

function resolveMountedFile(pathname: string): string | null {
  for (const mount of SHARED_MOUNT_DIRS) {
    if (!pathname.startsWith(mount.prefix)) continue
    const rel = pathname.slice(mount.prefix.length) || 'index.html'
    const candidate = path.resolve(mount.dir, rel)
    if (
      !candidate.startsWith(mount.dir + path.sep) &&
      candidate !== mount.dir
    ) {
      return null
    }
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate
    }
  }
  return null
}

// serves canonical shared assets and prototypes directly without local copies
function sharedPublicAssets(): Plugin {
  return {
    name: 'owlmic-shared-public-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split('?')[0]
        if (!pathname) return next()

        const direct = SHARED_PUBLIC_ASSETS[pathname]
        if (direct) {
          res.setHeader('Content-Type', direct.contentType)
          fs.createReadStream(direct.filePath).pipe(res)
          return
        }

        const mounted = resolveMountedFile(pathname)
        if (mounted) {
          const ext = path.extname(mounted).toLowerCase()
          res.setHeader(
            'Content-Type',
            MIME_TYPES[ext] ?? 'application/octet-stream',
          )
          fs.createReadStream(mounted).pipe(res)
          return
        }

        next()
      })
    },
    generateBundle() {
      for (const [route, entry] of Object.entries(SHARED_PUBLIC_ASSETS)) {
        this.emitFile({
          type: 'asset',
          fileName: route.slice(1),
          source: fs.readFileSync(entry.filePath),
        })
      }
      for (const mount of SHARED_MOUNT_DIRS) {
        for (const entry of fs.readdirSync(mount.dir, {
          withFileTypes: true,
        })) {
          if (!entry.isFile()) continue
          const filePath = path.join(mount.dir, entry.name)
          this.emitFile({
            type: 'asset',
            fileName: `${mount.prefix.slice(1)}${entry.name}`,
            source: fs.readFileSync(filePath),
          })
        }
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), sharedPublicAssets()],
  resolve: {
    alias: {
      '@shared': SHARED_DIR,
    },
  },
  server: {
    fs: {
      allow: ['..'],
    },
  },
})
