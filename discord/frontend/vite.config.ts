import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Onde o backend roda em desenvolvimento. */
const BACKEND_URL = process.env.BACKEND_URL ?? 'https://typecord-h907.onrender.com'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), tailwindcss()],
  server: {
    // O navegador só fala com o Vite; ele repassa API e Socket.IO para o backend.
    // Assim um único endereço (inclusive um túnel) serve o site e o backend.
    proxy: {
      '/api': {
        target: BACKEND_URL,
        changeOrigin: true,
      },
      '/socket.io': { target: BACKEND_URL, changeOrigin: true, ws: true },
    },
    // Permite abrir o dev server por um túnel do Cloudflare (*.trycloudflare.com).
    allowedHosts: ['.trycloudflare.com'],
  },
})
