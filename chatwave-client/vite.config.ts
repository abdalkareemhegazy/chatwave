import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { phoneAddress } from './scripts/phone.ts'

/**
 * With these, browsers let the speech engine use several processor cores at once, which
 * makes it a few times faster. Serve the built app with them too (see README.md); without
 * them everything still works, on one core. "credentialless" keeps images and API calls
 * from other addresses working.
 */
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
}

export default defineConfig({
  // Always this address: the API only answers the ones it knows (CORS_ALLOWED_ORIGINS).
  server: { port: 5173, strictPort: true, headers: isolation },
  preview: { headers: isolation },
  plugins: [
    react(),
    tailwindcss(),
    // `composer phone`: the app on a phone too.
    process.env.VITE_PHONE ? phoneAddress() : null,
  ],
  // The speech engine (src/lib/speech) runs in a module worker.
  worker: {
    format: 'es',
  },
})
