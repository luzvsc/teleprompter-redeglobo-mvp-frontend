import os from 'node:os'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

function getLocalNetworkIp() {
  const interfaces = os.networkInterfaces()
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address
      }
    }
  }
  return ''
}

function oratoCrossDeviceSyncPlugin() {
  let latestSyncState = null
  const lanIp = getLocalNetworkIp()

  return {
    name: 'orato-cross-device-sync',
    configureServer(server) {
      server.middlewares.use('/__orato_sync', (req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')

        if (req.method === 'POST') {
          let body = ''
          req.on('data', (chunk) => {
            body += chunk
          })
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body)
              latestSyncState = {
                ...(latestSyncState || {}),
                ...parsed,
                updatedAt: Date.now(),
              }
              res.end(JSON.stringify({ ok: true, lanIp }))
            } catch {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false }))
            }
          })
          return
        }

        res.end(
          JSON.stringify({
            ok: true,
            lanIp,
            state: latestSyncState,
          }),
        )
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), oratoCrossDeviceSyncPlugin()],
  server: {
    host: true,
  },
})
