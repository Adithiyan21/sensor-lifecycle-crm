import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const PORTAL_PROXY = {
  target: 'https://your-org.sandbox.my.site.com',
  changeOrigin: true,
  rewrite: (path) => `/website${path}`,
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // 3D models are imported with ?inline (bundled into JS) so they work on hosts that don't serve .glb
  assetsInclude: ['**/*.glb'],
  // Customer login API: local dev/preview proxy to the sandbox site (on the live site the path is same-origin)
  server: { port: 5173, proxy: { '/sf/api': PORTAL_PROXY } },
  // `vite preview` behind a temporary Cloudflare quick tunnel (client review link)
  preview: { port: 4173, strictPort: true, allowedHosts: ['.trycloudflare.com'], proxy: { '/sf/api': PORTAL_PROXY } },
})
