import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import path from 'path'
import express from 'express'

// Simple Vite plugin to serve the profiles directory from the parent folder during dev
const serveProfilesPlugin = () => ({
  name: 'serve-profiles',
  configureServer(server) {
    server.middlewares.use('/profiles', express.static(path.resolve(__dirname, '../profiles')))
  }
})

// https://vitejs.dev/config/
export default defineConfig({
  base: './', // Use relative paths for built assets
  plugins: [react(), serveProfilesPlugin()],
  server: {
    fs: {
      // Allow serving files from one level up to the project root
      allow: ['..']
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  publicDir: 'public',
})
