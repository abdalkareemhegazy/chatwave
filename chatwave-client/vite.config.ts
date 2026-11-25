import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  // The speech engine (src/lib/speech) runs in a module worker.
  worker: {
    format: 'es',
  },
})