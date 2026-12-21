import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    // Don't let Vite pre-bundle the stellar SDK into its own CJS transform — use the ESM source directly
    exclude: ['@stellar/stellar-sdk'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // Force Vite to use the CJS/ESM lib entry instead of the browser UMD bundle.
      // The UMD bundle wraps exports differently, breaking named imports like Address.
      '@stellar/stellar-sdk': path.resolve(__dirname, './node_modules/@stellar/stellar-sdk/lib/index.js'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'stellar-sdk': ['@stellar/stellar-sdk'],
          'stellar-kit': ['@creit.tech/stellar-wallets-kit'],
          'charts': ['recharts'],
          'forms': ['react-hook-form', '@hookform/resolvers', 'zod'],
          'radix': [
            '@radix-ui/react-dialog',
            '@radix-ui/react-dropdown-menu',
            '@radix-ui/react-select',
            '@radix-ui/react-tabs',
            '@radix-ui/react-tooltip',
            '@radix-ui/react-accordion',
          ],
        },
      },
    },
  },
})
