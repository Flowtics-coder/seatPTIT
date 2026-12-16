// client/src/api/socket.js
import { io } from 'socket.io-client';

function resolveSocketUrl() {
  const socketUrl = import.meta.env.VITE_SOCKET_URL;
  if (socketUrl && socketUrl.trim()) {
    return socketUrl.trim().replace(/\/+$/, '');
  }
  const apiUrl = import.meta.env.VITE_API_URL;
  if (apiUrl && /^https?:\/\//i.test(apiUrl)) {
    return apiUrl.replace(/\/api\/?$/, '');
  }
  return undefined; // Dùng cùng origin (Vite dev proxy /socket.io -> localhost:5000 hoặc production cùng host)
}

let socketInstance = null;

export function getSocket() {
  if (!socketInstance) {
    socketInstance = io(resolveSocketUrl(), {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }
  return socketInstance;
}
