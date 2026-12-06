import { defineConfig, type Plugin } from 'vite'
import preact from '@preact/preset-vite'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { resolve, normalize } from 'node:path'

// Dev only: serve story files and private packs from private/ (never part of a build).
// /local/stories/<file> -> private/stories/<file>, /local/packs/... -> private/packs/...
function privateFiles(): Plugin {
  const root = resolve('private')
  return {
    name: 'mif-private-files',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/local', (req, res, next) => {
        const p = normalize(resolve(root, '.' + decodeURIComponent((req.url || '').split('?')[0])))
        if (!p.startsWith(root + '/') || !existsSync(p) || !statSync(p).isFile()) return next()
        res.setHeader('Cache-Control', 'no-store')
        const type = ({ pdf: 'application/pdf', json: 'application/json', webp: 'image/webp', png: 'image/png', txt: 'text/plain; charset=utf-8' } as Record<string, string>)[p.split('.').pop() || '']
        if (type) res.setHeader('Content-Type', type)
        createReadStream(p).pipe(res)
      })
    },
  }
}

export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [preact(), privateFiles()],
  optimizeDeps: { include: ['ifvms'] },
  build: { target: 'es2022', commonjsOptions: { include: [/node_modules/] } },
  // No hot reloading: an edit must not swap code under a game someone is playing. Reload to pick up changes.
  server: { port: 5180, strictPort: true, hmr: false },
})
