import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: ['reply.co.id', 'www.reply.co.id', 'localhost'],
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://backend:3000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://backend:3000',
        changeOrigin: true,
      }
    }
  }
})
