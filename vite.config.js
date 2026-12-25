import { defineConfig } from 'vite'
export default defineConfig({
  build: {
    // One offline bundle served from disk; Three.js is most of it.
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      onLog(level, log, forward) {
        if (
          log.code === 'MODULE_LEVEL_DIRECTIVE' &&
          log.message.includes('use client') &&
          log.message.includes('lucide-react')
        )
          return
        forward(level, log)
      }
    }
  }
})
