import { useEffect, useState } from "react";
import { io } from "socket.io-client";

const resolveSocketUrl = () => {
  const rawUrl =
    import.meta.env.VITE_API_URL ||
    "https://teleprompter-redeglobo-mvp-backend.onrender.com";
  if (typeof window === "undefined") return rawUrl;
  const hostname = window.location.hostname;
  if (hostname && hostname !== "localhost" && hostname !== "127.0.0.1") {
    return rawUrl.replace(/localhost|127\.0\.0\.1/, hostname);
  }
  return rawUrl;
};

export const socket = io(resolveSocketUrl(), {
  autoConnect: false,
});

export function useSocket() {
  const [isConnected, setIsConnected] = useState(socket.connected);

  useEffect(() => {
    function onConnect() {
      setIsConnected(true);
    }
    function onDisconnect() {
      setIsConnected(false);
    }

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    if (!socket.connected) {
      socket.connect();
    }

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, []);

  return { socket, isConnected };
}
