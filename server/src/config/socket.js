// server/src/config/socket.js
import { Server } from 'socket.io';
import { env } from './env.js';

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_ORIGIN,
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log(`Socket.IO kết nối: ${socket.id}`);
    socket.on('disconnect', () => {
      console.log(`Socket.IO ngắt kết nối: ${socket.id}`);
    });
  });

  return io;
}

export function getIO() {
  return io;
}

export function emitSeatsUpdated(payload = {}) {
  if (!io) return;
  io.emit('seats:updated', {
    ...payload,
    timestamp: new Date().toISOString(),
  });
}
