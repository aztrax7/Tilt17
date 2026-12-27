import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), mode === 'offline' && viteSingleFile()],
  build:
    mode === 'offline'
      ? { outDir: 'offline' }
      : {
          // Keep the cached 3D renderer separate from app edits.
          rollupOptions: {
            output: {
              manualChunks(id) {
                if (id.endsWith('/three/build/three.core.js')) return 'three-core'
                if (id.includes('/node_modules/three/')) return 'three-renderer'
              },
            },
          },
        },
}))
