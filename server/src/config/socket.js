// server/src/config/socket.js
import { Server } from 'socket.io';
import { corsOrigin } from './env.js';

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      methods: ['GET', 'POST', 'PATCH'],
      credentials: true,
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

export function emitLockersUpdated(payload = {}) {
  if (!io) return;
  io.emit('lockers:updated', {
    ...payload,
    timestamp: new Date().toISOString(),
  });
}

export function emitReportCreated(report) {
  if (!io) return;
  io.emit('report:created', {
    report,
    timestamp: new Date().toISOString(),
  });
}

export function emitReportUpdated(report) {
  if (!io) return;
  io.emit('report:updated', {
    report,
    timestamp: new Date().toISOString(),
  });
}

export function emitWaitlistAvailable(payload = {}) {
  if (!io) return;
  io.emit('waitlist:available', {
    ...payload,
    timestamp: new Date().toISOString(),
  });
}
