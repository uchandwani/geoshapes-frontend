import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,   // listen on all addresses so emulator/phone can connect
    port: 5173,   // optional, defaults to 5173
  },
})
