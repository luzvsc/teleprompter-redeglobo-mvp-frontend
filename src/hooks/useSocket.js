import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { API_BASE_URL } from "../services/apiBaseUrl";

const resolveSocketUrl = () => {
  if (!API_BASE_URL) return undefined;
  if (typeof window === "undefined") return API_BASE_URL;
  const hostname = window.location.hostname;
  if (hostname && hostname !== "localhost" && hostname !== "127.0.0.1") {
    return API_BASE_URL.replace(/localhost|127\.0\.0\.1/, hostname);
  }
  return API_BASE_URL;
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
