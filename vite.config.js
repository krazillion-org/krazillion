import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const page = (name) => fileURLToPath(new URL(name, import.meta.url))

export default defineConfig({
  build: {
    // The host-only `three` chunk is about 550 kB (136 kB gzipped); phones never load it.
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      input: { main: page('index.html'), room: page('room.html'), submit: page('submit.html') },
      // `three` gets a chunk of its own, loaded only by the host's 3D race.
      output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } },
    },
  },
  server: {
    // During `npm run dev`, forward the room socket to `npm start` on port 3000.
    // The pattern is exact so /room.html is still served by Vite.
    proxy: {
      '^/room$': { target: 'ws://localhost:3000', ws: true },
      '/api/submissions': 'http://localhost:3000',
    },
  },
})
