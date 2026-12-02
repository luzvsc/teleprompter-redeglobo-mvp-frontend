import os from "node:os";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const LOCAL_BACKEND_URL = "http://localhost:3000";

function getLocalNetworkIp() {
  const interfaces = os.networkInterfaces();
  const virtualPattern =
    /virtual|vbox|vmware|wsl|hyper-v|vethernet|docker|vpn|radmin|hamachi|tailscale|zerotier|loopback|bluetooth/i;
  const preferredPattern = /wi-fi|wifi|wlan|wireless|ethernet|en0|eth0/i;

  const candidates = [];

  for (const name of Object.keys(interfaces)) {
    if (virtualPattern.test(name)) continue;
    for (const net of interfaces[name] || []) {
      if (net.family !== "IPv4" || net.internal) continue;
      if (net.address.startsWith("169.254.")) continue;
      if (net.address.startsWith("192.168.56.")) continue;
      candidates.push({
        name,
        address: net.address,
        preferred: preferredPattern.test(name),
      });
    }
  }

  candidates.sort((a, b) => Number(b.preferred) - Number(a.preferred));
  return candidates[0]?.address || "";
}

function oratoCrossDeviceSyncPlugin() {
  let latestSyncState = null;
  const lanIp = getLocalNetworkIp();

  return {
    name: "orato-cross-device-sync",
    configureServer(server) {
      server.printUrls = () => {
        const address = server.httpServer?.address();
        const port =
          typeof address === "object" && address?.port
            ? address.port
            : server.config.server.port || 5173;
        const protocol = server.config.server.https ? "https" : "http";

        console.log(`  ➜  Computador:        ${protocol}://localhost:${port}/`);
        if (lanIp) {
          console.log(
            `  ➜  Celular (2ª Tela): ${protocol}://${lanIp}:${port}/#segunda-tela`,
          );
        }
      };

      server.middlewares.use("/__orato_sync", (req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");

        if (req.method === "POST") {
          let body = "";
          req.on("data", (chunk) => {
            body += chunk;
          });
          req.on("end", () => {
            try {
              const parsed = JSON.parse(body);
              latestSyncState = {
                ...(latestSyncState || {}),
                ...parsed,
                updatedAt: Date.now(),
              };
              res.end(JSON.stringify({ ok: true, lanIp }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false }));
            }
          });
          return;
        }

        res.end(
          JSON.stringify({
            ok: true,
            lanIp,
            state: latestSyncState,
          }),
        );
      });
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), oratoCrossDeviceSyncPlugin()],
  server: {
    host: true,
    proxy: {
      "/api": {
        target: LOCAL_BACKEND_URL,
        changeOrigin: true,
      },
      "/socket.io": {
        target: LOCAL_BACKEND_URL,
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
