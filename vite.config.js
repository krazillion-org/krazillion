import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const page = (name) => fileURLToPath(new URL(name, import.meta.url))

export default defineConfig({
  build: {
    rolldownOptions: {
      input: { main: page('index.html'), room: page('room.html') },
    },
  },
  server: {
    // During `npm run dev`, forward the room socket to `npm start` on port 3000.
    // The pattern is exact so /room.html is still served by Vite.
    proxy: { '^/room$': { target: 'ws://localhost:3000', ws: true } },
  },
})
