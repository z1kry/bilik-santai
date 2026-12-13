import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import {
  EMOJI_REACTIONS,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@bilik-santai/shared';
import { RoomManager } from './roomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);
const app = express();
app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  pingInterval: 10000,
  pingTimeout: 10000,
});

const roomManager = new RoomManager({
  onRoomUpdated: (room) => {
    io.to(`room:${room.code}`).emit('room:state', roomManager.serialize(room));
  },
  onRoomClosed: (code, reason) => {
    io.to(`room:${code}`).emit('room:closed', { reason });
    io.in(`room:${code}`).socketsLeave(`room:${code}`);
  },
  onPlayerKicked: (socketId, reason) => {
    io.to(socketId).emit('player:kicked', { reason });
  },
});

function detectLanIp(): string | null {
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'BilikSantai',
    rooms: roomManager.getRoomCount(),
    uptime: Math.round(process.uptime()),
  });
});

app.get('/api/network', (_req, res) => {
  res.json({
    lanIp: detectLanIp(),
  });
});

io.on('connection', (socket) => {
  socket.on('host:create-room', (ack) => {
    const { room, hostToken } = roomManager.createRoom(socket.id);
    socket.join(`room:${room.code}`);
    ack({
      ok: true,
      code: room.code,
      hostToken,
      room: roomManager.serialize(room),
    });
  });

  socket.on('host:rejoin-room', ({ code, hostToken }, ack) => {
    const res = roomManager.rejoinHost(socket.id, code, hostToken);
    if (!res.ok) {
      ack(res);
      return;
    }
    socket.join(`room:${res.room.code}`);
    ack({ ok: true, room: roomManager.serialize(res.room) });
  });

  socket.on('host:select-game', ({ gameId }) => {
    roomManager.selectGame(socket.id, gameId);
  });

  socket.on('host:add-bot', () => {
    roomManager.addBot(socket.id);
  });

  socket.on('host:remove-player', ({ playerId }) => {
    roomManager.removePlayer(socket.id, playerId);
  });

  socket.on('host:start-voting', () => {
    roomManager.startVoting(socket.id);
  });

  socket.on('host:cancel-voting', () => {
    roomManager.cancelVoting(socket.id);
  });

  socket.on('host:start-game', () => {
    roomManager.startGame(socket.id);
  });

  socket.on('host:finish-round', (payload) => {
    roomManager.finishRound(socket.id, payload);
  });

  socket.on('host:return-lobby', () => {
    roomManager.returnToLobby(socket.id);
  });

  socket.on('host:set-paused', ({ paused, reason }) => {
    roomManager.setPaused(socket.id, paused, reason);
  });

  socket.on('host:phone-state', ({ targetPlayerId, state }) => {
    const room = roomManager.getHostRoom(socket.id);
    if (!room) return;
    if (targetPlayerId) {
      const target = room.players.find((p) => p.id === targetPlayerId);
      if (target?.socketId) {
        io.to(target.socketId).emit('player:game-state', state);
      }
      return;
    }
    for (const player of room.players) {
      if (player.socketId) {
        io.to(player.socketId).emit('player:game-state', state);
      }
    }
  });

  socket.on('host:close-room', () => {
    roomManager.closeRoomByHost(socket.id);
  });

  socket.on('player:join-room', ({ code, name, playerToken }, ack) => {
    const res = roomManager.joinPlayer(socket.id, code, name, playerToken);
    if (!res.ok) {
      ack(res);
      return;
    }
    socket.join(`room:${res.room.code}`);
    ack({
      ok: true,
      playerId: res.player.id,
      playerToken: res.player.token,
      room: roomManager.serialize(res.room),
    });
  });

  socket.on('player:update-profile', (patch) => {
    roomManager.updatePlayerProfile(socket.id, patch);
  });

  socket.on('player:react', ({ emoji }) => {
    if (!EMOJI_REACTIONS.includes(emoji)) return;
    const binding = roomManager.getSocketBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) return;
    const room = roomManager.getRoom(binding.code);
    if (!room) return;
    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player) return;

    io.to(`room:${room.code}`).emit('room:reaction', {
      id: crypto.randomUUID(),
      playerId: player.id,
      playerName: player.name,
      color: player.color,
      emoji,
    });
  });

  socket.on('player:vote-game', ({ gameId }) => {
    roomManager.castVote(socket.id, gameId);
  });

  socket.on('player:input', (input) => {
    const binding = roomManager.getSocketBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) return;
    const room = roomManager.getRoom(binding.code);
    if (!room || !room.hostSocketId || room.phase !== 'playing' || room.paused) {
      return;
    }
    io.to(room.hostSocketId).emit('host:player-input', {
      playerId: binding.playerId,
      input,
      serverTs: Date.now(),
    });
  });

  socket.on('player:leave-room', () => {
    const binding = roomManager.getSocketBinding(socket.id);
    if (binding) {
      socket.leave(`room:${binding.code}`);
    }
    roomManager.leavePlayerExplicit(socket.id);
  });

  socket.on('disconnect', () => {
    roomManager.handleDisconnect(socket.id);
  });
});

// Serve built web frontend in production (single-origin deploy for Railway)
const webDistDir = path.resolve(__dirname, '../../web/dist');
if (fs.existsSync(webDistDir)) {
  // Serve pre-compressed Godot WebAssembly (.wasm.gz) with gunzip fallback for any Godot game
  app.get('/games/:game/:file', (req, res, next) => {
    const gameName = path.basename(req.params.game);
    const fileName = path.basename(req.params.file);
    if (fileName.endsWith('.wasm')) {
      const gzPath = path.join(webDistDir, 'games', gameName, `${fileName}.gz`);
      if (fs.existsSync(gzPath)) {
        res.setHeader('Content-Type', 'application/wasm');
        res.setHeader('Cache-Control', 'public, max-age=604800');
        if (req.headers['accept-encoding']?.includes('gzip')) {
          res.setHeader('Content-Encoding', 'gzip');
          res.sendFile(gzPath);
        } else {
          fs.createReadStream(gzPath).pipe(zlib.createGunzip()).pipe(res);
        }
        return;
      }
    }
    next();
  });

  app.use(
    express.static(webDistDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.wasm')) {
          res.setHeader('Cache-Control', 'public, max-age=604800');
        } else if (
          filePath.endsWith('.pck') ||
          filePath.includes('/games/') && filePath.endsWith('index.html') ||
          filePath.includes('\\games\\') && filePath.endsWith('index.html')
        ) {
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        }
      },
    }),
  );
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(webDistDir, 'index.html'));
  });
}

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[BilikSantai] Server listening on http://0.0.0.0:${PORT}`);
});
